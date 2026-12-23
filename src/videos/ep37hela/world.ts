// Dunia Ep.37 Hela Rotan Aboru, Pulau Haruku, Maluku Tengah: jalan
// utama negeri pesisir (tali rotan 300 m memanjang perspektif menyempit
// ke belakang, kayu penanda di tengah), CU anyaman urat, negeri
// pesisir rumah+pantai+gunung, Gunung Hatuasa hutan rotan, teras
// anyam, penonton bertingkat, perempatan empat petuanan, masjid+
// gereja Salam-Sarane, meja patita daun kelapa, pantai/laut.
// Background 3D terkunci Ep.36: kamera 3/4, 3 bidang kedalaman,
// pohon bukan lollipop, bangunan muka+sisi+atap. Nol label/tulisan.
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
const leafTex = () => rep(ctex("ep37leaf", 512, 512, (g, r) => {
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
const rotanTex = (key: string, repY: number) => rep(ctex(key, 512, 512, (g, r) => {
  g.fillStyle = "#8a6a44"; g.fillRect(0, 0, 512, 512);
  // urat memanjang (sumbu v tekstur = sepanjang tali)
  for (let x = 0; x < 512; x += 14) {
    g.strokeStyle = `rgba(${120 + r() * 70 | 0},${88 + r() * 46 | 0},${44 + r() * 26 | 0},0.9)`;
    g.lineWidth = 7 + r() * 5; g.beginPath();
    g.moveTo(x + r() * 6, -10); g.bezierCurveTo(x + 14, 170, x - 14, 340, x + r() * 6, 522); g.stroke();
  }
  // anyaman diagonal dua arah menyilang di atas urat (over-under)
  for (let i = -8; i < 24; i++) {
    g.strokeStyle = i % 2 ? "rgba(109,82,50,0.85)" : "rgba(176,138,88,0.85)"; g.lineWidth = 13;
    g.beginPath(); g.moveTo(i * 36, -16); g.lineTo(i * 36 + 190, 528); g.stroke();
    g.strokeStyle = i % 2 ? "rgba(160,124,78,0.7)" : "rgba(96,72,44,0.7)"; g.lineWidth = 10;
    g.beginPath(); g.moveTo(i * 36 + 190, -16); g.lineTo(i * 36, 528); g.stroke();
  }
  // serat halus memanjang
  for (let i = 0; i < 700; i++) { const x = r() * 512, y = r() * 512;
    g.strokeStyle = `rgba(70,50,30,${0.1 + r() * 0.18})`; g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 10, y + 22 + r() * 30); g.stroke(); }
}), 3, repY);
const sandTex = () => rep(ctex("ep37sand", 512, 512, (g, r) => {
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
    for (const n of ["jalan","jalancu","negeri","gunung","teras","interior","penonton","empat","salam","patita","patitasiap","pantai","pantaibersih"]) {
      this.sets[n] = new THREE.Group(); R.add(this.sets[n]);
    }
    this.buildJalanTali(false); this.buildJalanTali(true);
    this.buildNegeri(); this.buildGunung(); this.buildTeras();
    this.buildInteriorSet(); this.buildPenonton(); this.buildEmpat();
    this.buildSalam(); this.buildPatita(true); this.buildPatita(false); this.buildPantai(false); this.buildPantai(true);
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
    // Pohon berdimensi (v2): batang miring berakar + cabang terlihat
    // menjalar ke klaster tajuk pipih asimetris berlapis beda tinggi/z,
    // BUKAN gumpalan bola segaris gaya Ep.36.
    const trunk = M("ep37trunk", "#6e4f36");
    const j = Math.sin(x * 12.9898 + z * 78.233) * 0.5;
    const lean = j * 0.16, topX = x + lean * 2.1 * s, topY = y + 2.35 * s;
    this.limb(b, trunk, x, y - 0.05, z, x + lean * 0.8 * s, y + 1.25 * s, z, 0.2 * s);
    this.limb(b, trunk, x + lean * 0.8 * s, y + 1.25 * s, z, topX, topY, z + j * 0.2 * s, 0.13 * s);
    for (const [rx, rz] of [[-0.34, 0.1], [0.3, -0.14], [0.05, 0.36]] as const)
      this.limb(b, trunk, x, y + 0.22 * s, z, x + rx * s, y - 0.02, z + rz * s, 0.07 * s);
    const leaf = lam("ep37leafM", () => ({ map: leafTex(), color: "#b9c99e" }));
    const leaf2 = M("ep37leaf2", "#4e7440");
    const leaf3 = M("ep37leaf3", "#638a4c");
    const dark = M("ep37leafDark", "#38582f");
    // klaster: [ox,oy,oz,r,sy] pipih, menyebar tidak simetris
    const blobs: [number, number, number, number, number][] = [
      [j * 0.6, 3.35 + j * 0.5, -0.15, 0.95, 0.58], [1.15 + j * 0.3, 2.85, 0.35, 0.72, 0.55],
      [-1.05, 3.0 - j * 0.4, -0.3, 0.8, 0.6], [0.45, 3.95 + j * 0.4, -0.35, 0.62, 0.55],
      [-0.55 - j * 0.3, 2.55, 0.5, 0.58, 0.52], [0.85, 3.55, -0.55, 0.55, 0.5],
      [1.45, 3.3, -0.2, 0.46, 0.5], [-1.4, 3.5, 0.2, 0.5, 0.52], [0.1, 2.7, 0.7, 0.52, 0.5],
      [-0.2, 4.25, 0.05, 0.44, 0.5],
    ];
    blobs.forEach(([ox, oy, oz, orr, sy], i) => {
      const cx = x + ox * s, cy = y + oy * s, cz = z + oz * s;
      if (i % 2 === 0) this.limb(b, trunk, topX, topY - 0.25 * s, z, cx, cy - orr * sy * s * 0.7, cz, 0.05 * s);
      const g = new THREE.SphereGeometry(orr * s, 11, 8);
      b.add(g, i % 4 === 3 ? dark : i % 3 === 0 ? leaf : i % 3 === 1 ? leaf2 : leaf3,
        new THREE.Matrix4().compose(V(cx, cy, cz),
          new THREE.Quaternion().setFromEuler(new THREE.Euler(j * 0.4, j * 2 + i * 1.3, j * 0.3)), V(1.25, sy, 1.05)));
    });
    // lapisan bawah tajuk gelap menggantung tidak rata
    for (const [ox, oz, orr] of [[-0.7, 0.35, 0.5], [0.65, 0.45, 0.46], [0, -0.5, 0.55]] as const) {
      const g = new THREE.SphereGeometry(orr * s, 10, 7);
      b.add(g, dark, new THREE.Matrix4().compose(V(x + ox * s, y + (2.35 + j * 0.2) * s, z + oz * s),
        new THREE.Quaternion(), V(1.3, 0.48, 1.0)));
    }
    this.shadowBlob(b, x + 0.4 * s, y + 0.03, z + 0.2 * s, 1.45 * s, 0.9 * s);
  }
  private bush(b: Batch, x: number, y: number, z: number, s: number) {
    const leaf = lam("ep37bush", () => ({ map: leafTex(), color: "#a4b28e" }));
    const dark = M("ep37leafDark", "#3f6638");
    for (const sx of [-0.22, 0, 0.22]) // batang semak terlihat di bawah daun
      this.limb(b, M("ep37trunk", "#6e4f36"), x + sx * s, y, z, x + sx * 1.7 * s, y + 0.34 * s, z + sx * 0.4 * s, 0.035 * s);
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
    b.add(g, lam("ep37contact", () => ({ color: "#22301e", transparent: true, opacity: 0.14, depthWrite: false })),
      new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)), V(rx, rz, 1)));
  }
  /** rumpun rumput: bilah miring berlapis, bukan bola hijau */
  private tuft(b: Batch, x: number, y: number, z: number, s: number) {
    const m1 = lam("ep37tuft", () => ({ color: "#4c7a3c", side: THREE.DoubleSide }));
    const m2 = lam("ep37tuft2", () => ({ color: "#63924c", side: THREE.DoubleSide }));
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + x, lean = 0.22 * s;
      const tx = x + Math.cos(a) * lean, tz = z + Math.sin(a) * lean * 0.7;
      b.add(tri(V(x - 0.045 * s, y, z), V(x + 0.045 * s, y, z), V(tx, y + (0.34 + (i % 3) * 0.1) * s, tz)), i % 2 ? m1 : m2);
    }
  }
  /** pagar kayu/bambu sepanjang garis (foreground/diagonal = kedalaman) */
  private fenceRun(b: Batch, x0: number, z0: number, x1: number, z1: number, y = 0, h = 0.95) {
    const wood = M("ep37wood", "#6e4f36");
    const n = Math.max(2, Math.round(Math.hypot(x1 - x0, z1 - z0) / 1.15));
    for (let i = 0; i <= n; i++) {
      const px = x0 + ((x1 - x0) * i) / n, pz = z0 + ((z1 - z0) * i) / n;
      box(b, wood, px - 0.055, y, pz - 0.055, px + 0.055, y + h, pz + 0.055);
    }
    for (const fy of [0.88, 0.52])
      this.limb(b, M("ep37bamboo", "#c9b86a"), x0, y + h * fy, z0, x1, y + h * fy, z1, 0.04);
  }
  /** punggungan bukit berlapis: gumpalan tumpang-tindih, BUKAN kerucut segitiga */
  private ridge(b: Batch, cx: number, cz: number, wdt: number, hgt: number, col: string) {
    const mat = M("ep37ridge" + col, col);
    for (const [ox, oz, ow, oh] of [[-0.32, 0, 0.62, 0.72], [0.05, -0.1, 0.72, 1], [0.38, 0.05, 0.55, 0.8], [-0.05, 0.22, 0.5, 0.55]] as const) {
      const g = new THREE.SphereGeometry(1, 18, 12);
      b.add(g, mat, new THREE.Matrix4().compose(
        V(cx + ox * wdt, oh * hgt - hgt * 0.55, cz + oz * wdt * 0.3),
        new THREE.Quaternion(), V(ow * wdt, oh * hgt, wdt * 0.34)));
    }
  }
  private rock(b: Batch, x: number, y: number, z: number, s: number) {
    const g = new THREE.SphereGeometry(s, 11, 8);
    b.add(g, M("ep37rock", "#8d8474"),
      new THREE.Matrix4().compose(V(x, y + s * 0.4, z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, x * 1.7 + z, 0.12)), V(1.25, 0.68, 0.95)));
    const g2 = new THREE.SphereGeometry(s * 0.55, 10, 8);
    b.add(g2, M("ep37rock2", "#7a7264"),
      new THREE.Matrix4().compose(V(x + s * 0.8, y + s * 0.22, z + s * 0.3), new THREE.Quaternion(), V(1.15, 0.62, 0.9)));
  }
  private atapLimas(b: Batch, x: number, y: number, z: number, w: number, d: number, h: number, col = "#7a4a3a") {
    const mat = lam("ep37atap" + col, () => ({ map: fabricTex("ep37atapF" + col, col), side: THREE.DoubleSide }));
    b.add(quad(V(x - w / 2, y, z + d / 2), V(x + w / 2, y, z + d / 2), V(x + w * 0.18, y + h, z), V(x - w * 0.18, y + h, z), 4, 1.4), mat);
    b.add(quad(V(x + w / 2, y, z - d / 2), V(x - w / 2, y, z - d / 2), V(x - w * 0.18, y + h, z), V(x + w * 0.18, y + h, z), 4, 1.4), mat);
    b.add(tri(V(x - w / 2, y, z - d / 2), V(x - w / 2, y, z + d / 2), V(x - w * 0.18, y + h, z)), mat);
    b.add(tri(V(x + w / 2, y, z + d / 2), V(x + w / 2, y, z - d / 2), V(x + w * 0.18, y + h, z)), mat);
    box(b, M("ep37ridge", "#4e3428"), x - w * 0.2, y + h - 0.06, z - 0.14, x + w * 0.2, y + h + 0.14, z + 0.14);
    // lisplang: slab tepi atap berketebalan, terbaca dari sudut miring
    box(b, M("ep37eave", "#4e3a2c"), x - w / 2 - 0.05, y - 0.13, z - d / 2 - 0.05, x + w / 2 + 0.05, y - 0.01, z + d / 2 + 0.05);
  }

  private groundKampung(b: Batch, pave = false) {
    b.add(quad(V(-40, -0.06, 15), V(40, -0.06, 15), V(40, -0.06, -30), V(-40, -0.06, -30), 13, 7),
      lam("ep37kampungGrass", () => ({ map: leafTex(), color: "#7fa055" })));
    if (pave) b.add(quad(V(-13, 0.0, 6.2), V(13, 0.0, 6.2), V(13, 0.0, -6.5), V(-13, 0.0, -6.5), 7, 4),
      MT("ep37halaman", sandTex()));
    this.ridge(b, -26, -46, 34, 8.5, "#5d7a58");
    this.ridge(b, 14, -50, 40, 10, "#64805e");
    this.ridge(b, -4, -38, 26, 5.2, "#6d8a60");
    if (pave) {
      // jalur setapak diagonal membelah halaman + petak rumput pemecah karpet pasir
      b.add(quad(V(-5.6, 0.02, 8.8), V(-4.2, 0.02, 9.3), V(0.6, 0.02, 1.2), V(1.7, 0.02, 0.8), 1.6, 5),
        lam("ep37pathK", () => ({ map: sandTex(), color: "#bfae8e" })));
      b.add(quad(V(6.2, 0.02, 8.6), V(4.9, 0.02, 9.1), V(-0.4, 0.02, 1.6), V(-1.4, 0.02, 1.2), 1.6, 5),
        lam("ep37pathK2", () => ({ map: sandTex(), color: "#c8b898" })));
      for (const [gx, gz, gw] of [[-6.5, 4.6, 2.6], [6.8, 4.2, 2.4], [-5.4, 0.6, 2.0], [5.8, 0.2, 2.2]] as const)
        b.add(quad(V(gx - gw, 0.015, gz + 1.1), V(gx + gw, 0.015, gz + 1.1), V(gx + gw * 0.8, 0.015, gz - 1.1), V(gx - gw * 0.8, 0.015, gz - 1.1), 2, 1),
          lam("ep37kampungGrass", () => ({ map: leafTex(), color: "#7fa055" })));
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
      MT("ep37floor" + floorCol, plankTex("ep37floorT" + floorCol, floorCol)));
    const seam = M("ep37floorSeam", "#5d4630");
    for (let i = -4; i <= 4; i++) box(b, seam, i * 0.92 - 0.025, -0.02, -0.4, i * 0.92 + 0.025, 0.005, 9.5);
    // dinding belakang + lis vertikal + skirting
    box(b, MT("ep37wall" + wallCol, plankTex("ep37wallT" + wallCol, wallCol)), -4.1, 0, -0.6, 4.1, 5.6, 0.1);
    for (let i = -3; i <= 3; i++)
      box(b, M("ep37frame", "#6a5a44"), i * 1.18 - 0.05, 0, 0.1, i * 1.18 + 0.05, 5.6, 0.17);
    box(b, M("ep37frame", "#4a4238"), -4.1, 0, 0.1, 4.1, 0.28, 0.19);
    // dinding samping kiri+kanan MENUJU kamera (x +-3,95: masuk frame
    // miring, ruangan terbaca bervolume bukan satu dinding datar)
    for (const s of [-1, 1]) {
      box(b, MT("ep37wallSide" + wallCol, plankTex("ep37wallSideT" + wallCol, wallCol)),
        s < 0 ? -4.13 : 3.95, 0, -0.4, s < 0 ? -3.95 : 4.13, 5.6, 9.0);
      // jendela berbingkai menonjol di dinding samping
      box(b, M("ep37frame", "#4a4238"), s * 3.95 - 0.09, 2.05, 1.7, s * 3.95 + 0.09, 4.05, 3.7);
      box(b, MT("ep37winSide" + winCol[0], glassTex("ep37winSideT" + winCol[0], winCol[0], winCol[1])),
        s * 3.93 - 0.07, 2.2, 1.88, s * 3.93 + 0.07, 3.9, 3.52);
      box(b, M("ep37frame", "#4a4238"), s * 3.92 - 0.06, 2.95, 1.82, s * 3.92 + 0.06, 3.08, 3.58);
      box(b, M("ep37frame", "#4a4238"), s * 3.92 - 0.06, 2.12, 2.64, s * 3.92 + 0.06, 3.98, 2.76);
      // wainscot + skirting dinding samping
      box(b, M("ep37wains" + wallCol, "#8a7350"), s * 3.94 - 0.05, 0, -0.4, s * 3.94 + 0.05, 1.05, 9.0);
    }
    // jendela dinding belakang (satu terbaca tiap sisi kamera)
    for (const wx of [-2.95, 2.95]) {
      box(b, M("ep37frame", "#4a4238"), wx - 0.82, 2.0, 0.08, wx + 0.82, 4.1, 0.24);
      box(b, MT("ep37win" + winCol[0], glassTex("ep37winT" + winCol[0], winCol[0], winCol[1])), wx - 0.7, 2.12, 0.16, wx + 0.7, 3.98, 0.26);
      box(b, M("ep37frame", "#4a4238"), wx - 0.05, 2.05, 0.2, wx + 0.05, 4.05, 0.28);
      box(b, M("ep37frame", "#4a4238"), wx - 0.78, 2.98, 0.2, wx + 0.78, 3.08, 0.28);
      // tirai samping jendela
      box(b, lam("ep37tirai", () => ({ map: fabricTex("ep37tiraiF", "#a8574a") })), wx - 0.98, 1.95, 0.18, wx - 0.72, 4.2, 0.3);
      box(b, lam("ep37tirai", () => ({ map: fabricTex("ep37tiraiF", "#a8574a") })), wx + 0.72, 1.95, 0.18, wx + 0.98, 4.2, 0.3);
    }
    // plafon + balok membujur ke latar + balok melintang
    const wood = M("ep37wood", "#6e4f36");
    b.add(quad(V(-4.1, 5.6, 9.0), V(4.1, 5.6, 9.0), V(4.1, 5.6, -0.6), V(-4.1, 5.6, -0.6), 5, 6),
      lam("ep37plafon", () => ({ map: plankTex("ep37plafonT", "#cbb590") })));
    for (const bx of [-2.6, 0, 2.6]) box(b, wood, bx - 0.11, 5.18, -0.4, bx + 0.11, 5.6, 9.0);
    for (const bz of [1.2, 3.6, 6.0]) box(b, wood, -4.0, 5.28, bz - 0.1, 4.0, 5.6, bz + 0.1);
    // lampu gantung dari balok tengah
    box(b, wood, -0.04, 4.35, 2.6, 0.04, 5.2, 2.68);
    const bulb = new THREE.SphereGeometry(0.19, 12, 10);
    b.add(bulb, lam("ep37lampuM", () => ({ color: "#ffd98a", emissive: "#ffbe4a", emissiveIntensity: 1.6 })),
      new THREE.Matrix4().makeTranslation(0, 4.22, 2.64));
    const shade = new THREE.ConeGeometry(0.42, 0.34, 16, 1, true);
    b.add(shade, lam("ep37kapLampu", () => ({ color: "#2e6a52", side: THREE.DoubleSide })),
      new THREE.Matrix4().makeTranslation(0, 4.48, 2.64));
  }

  /** rumah negeri pesisir Maluku: dinding papan/plester, atap seng
   *  pelana dua bidang + lisplang, serambi tiang, jendela muka+samping */
  private rumahNegeri(b: Batch, x: number, z: number, s: number, wallCol: string, roofCol: string, flip = 1) {
    const wood = M("ep37wood", "#6e4f36");
    box(b, MT("ep37dinding" + wallCol, plankTex("ep37dindingT" + wallCol, wallCol)),
      x - 2.3 * s, 0.35 * s, z - 1.7 * s, x + 2.3 * s, 3.1 * s, z + 1.55 * s);
    box(b, M("ep37pondasi", "#8d8474"), x - 2.45 * s, 0, z - 1.85 * s, x + 2.45 * s, 0.38 * s, z + 1.7 * s);
    // pintu + jendela depan berbingkai menonjol
    box(b, M("ep37door", "#4e3428"), x - 0.42 * s, 0.35 * s, z + 1.53 * s, x + 0.42 * s, 2.35 * s, z + 1.66 * s);
    for (const wx of [-1.55, 1.55]) {
      box(b, wood, x + (wx - 0.5) * s, 1.45 * s, z + 1.53 * s, x + (wx + 0.5) * s, 2.55 * s, z + 1.66 * s);
      box(b, MT("ep37glass", glassTex("ep37glassT", "#ffe9b8", "#8ab0c2")),
        x + (wx - 0.4) * s, 1.55 * s, z + 1.6 * s, x + (wx + 0.4) * s, 2.45 * s, z + 1.69 * s);
      box(b, wood, x + (wx - 0.05) * s, 1.5 * s, z + 1.62 * s, x + (wx + 0.05) * s, 2.5 * s, z + 1.7 * s);
    }
    // jendela dinding samping (sisi terbaca kamera 3/4)
    for (const sd of [-1, 1]) {
      box(b, wood, x + sd * 2.3 * s - 0.07, 1.45 * s, z - 0.6 * s, x + sd * 2.3 * s + 0.07, 2.55 * s, z + 0.6 * s);
      box(b, MT("ep37glass", glassTex("ep37glassT", "#ffe9b8", "#8ab0c2")),
        x + sd * 2.34 * s - 0.05, 1.55 * s, z - 0.48 * s, x + sd * 2.34 * s + 0.05, 2.45 * s, z + 0.48 * s);
    }
    // serambi depan: lantai + tiang + pagar rendah + tangga
    box(b, MT("ep37lantai" + wallCol, plankTex("ep37lantaiT" + wallCol, "#a8845a")),
      x - 2.3 * s, 0.32 * s, z + 1.55 * s, x + 2.3 * s, 0.48 * s, z + 2.6 * s);
    for (const px of [-2.15, -0.72, 0.72, 2.15])
      box(b, wood, x + (px - 0.08) * s, 0.48 * s, z + 2.42 * s, x + (px + 0.08) * s, 2.85 * s, z + 2.58 * s);
    box(b, wood, x - 2.3 * s, 1.05 * s, z + 2.46 * s, x - 0.55 * s, 1.17 * s, z + 2.56 * s);
    box(b, wood, x + 0.55 * s, 1.05 * s, z + 2.46 * s, x + 2.3 * s, 1.17 * s, z + 2.56 * s);
    for (let i = 0; i < 3; i++)
      box(b, wood, x - 0.5 * s, (0.08 + i * 0.13) * s, z + (3.15 - i * 0.2) * s, x + 0.5 * s, (0.2 + i * 0.13) * s, z + (3.38 - i * 0.2) * s);
    // atap pelana seng: dua bidang + segitiga ujung + bubungan + lisplang
    const roof = lam("ep37atap" + roofCol, () => ({ map: fabricTex("ep37atapF" + roofCol, roofCol), side: THREE.DoubleSide }));
    const ry = 3.1 * s, rh = 1.55 * s;
    b.add(quad(V(x - 2.75 * s, ry, z + 2.95 * s), V(x + 2.75 * s, ry, z + 2.95 * s), V(x + 2.75 * s, ry + rh, z + 0.15 * s), V(x - 2.75 * s, ry + rh, z + 0.15 * s), 5, 1.6), roof);
    b.add(quad(V(x + 2.75 * s, ry, z - 2.1 * s), V(x - 2.75 * s, ry, z - 2.1 * s), V(x - 2.75 * s, ry + rh, z + 0.15 * s), V(x + 2.75 * s, ry + rh, z + 0.15 * s), 5, 1.6), roof);
    for (const sd of [-1, 1])
      b.add(tri(V(x + sd * 2.3 * s, ry, z - 1.7 * s), V(x + sd * 2.3 * s, ry, z + 1.55 * s), V(x + sd * 2.3 * s, ry + rh, z + 0.15 * s)),
        MT("ep37dinding" + wallCol, plankTex("ep37dindingT" + wallCol, wallCol)));
    box(b, M("ep37ridge", "#4e3428"), x - 2.8 * s, ry + rh - 0.07 * s, z + 0.02 * s, x + 2.8 * s, ry + rh + 0.09 * s, z + 0.28 * s);
    box(b, M("ep37eave", "#4e3a2c"), x - 2.8 * s, ry - 0.12 * s, z + 2.9 * s, x + 2.8 * s, ry - 0.01 * s, z + 3.02 * s);
    this.shadowBlob(b, x + flip * 0.4 * s, 0.03, z + 0.8 * s, 3.0 * s, 2.4 * s);
  }
  /** pohon kelapa pesisir: batang melengkung bersegmen + pelepah */
  private kelapa(b: Batch, x: number, z: number, s: number, lean = 0.35) {
    const trunk = M("ep37kelapaTrunk", "#8a7358");
    let px = x, py = 0;
    for (let i = 0; i < 6; i++) {
      const nx = x + lean * s * (i + 1) * (i + 1) * 0.09, ny = (i + 1) * 0.85 * s;
      this.limb(b, trunk, px, py, z, nx, ny, z, (0.17 - i * 0.014) * s);
      px = nx; py = ny;
    }
    const leaf = M("ep37kelapaLeaf", "#4d8a44");
    const leaf2 = M("ep37kelapaLeaf2", "#639a50");
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + x;
      const ex = px + Math.cos(a) * 1.9 * s, ez = z + Math.sin(a) * 1.9 * s;
      const mx = px + Math.cos(a) * 1.05 * s, mz = z + Math.sin(a) * 1.05 * s;
      this.limb(b, i % 2 ? leaf : leaf2, px, py, z, mx, py + 0.55 * s, mz, 0.09 * s);
      this.limb(b, i % 2 ? leaf2 : leaf, mx, py + 0.55 * s, mz, ex, py - 0.35 * s, ez, 0.06 * s);
      for (const tt of [0.35, 0.62, 0.88]) {
        const lx = px + (ex - px) * tt, lz = z + (ez - z) * tt;
        const ly = py + (tt < 0.55 ? tt * 1.0 : 0.55 - (tt - 0.55) * 2.0) * s;
        const g = new THREE.SphereGeometry(0.42 * s, 10, 7);
        b.add(g, i % 2 ? leaf2 : leaf, new THREE.Matrix4().compose(V(lx, ly, lz),
          new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -a, 0.35)), V(1.5, 0.32, 0.62)));
      }
    }
    for (let i = 0; i < 4; i++) {
      const g = new THREE.SphereGeometry(0.17 * s, 9, 7);
      b.add(g, M("ep37buahKelapa", "#7a9a3a"),
        new THREE.Matrix4().makeTranslation(px + Math.sin(i * 2.4) * 0.3 * s, py - 0.28 * s, z + Math.cos(i * 2.4) * 0.3 * s));
    }
    this.shadowBlob(b, x + 0.5 * s, 0.03, z + 0.3 * s, 1.3 * s, 0.9 * s);
  }
  /** tali rotan raksasa memanjang sumbu z: silinder beranyam (cincin
   *  urat + lilitan diagonal) dari foreground ke titik hilang. */
  private taliRotan(b: Batch, x: number, y: number, z0: number, z1: number, r = 0.17) {
    const len = Math.abs(z1 - z0), dir = Math.sign(z1 - z0) || 1;
    const core = MT("ep37rotanAnyam" + Math.round(len), rotanTex("ep37rotanAnyamT" + Math.round(len), Math.max(2, Math.round(len / 1.1))));
    const g = new THREE.CylinderGeometry(r, r, len, 14);
    b.add(g, core, new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(x, y, (z0 + z1) / 2));
    // tiga urat besar melilit heliks sepanjang bagian dekat kamera:
    // terbaca anyaman 500 urat, bukan pipa bersegmen ruas bambu
    const strandCols = ["#7d5a34", "#a8845a", "#8a6a44"];
    const nearLen = Math.min(len, 22), pitch = 0.62, step = 0.16;
    for (let k = 0; k < 3; k++) {
      const mat = M("ep37uratHeliks" + k, strandCols[k]);
      let prev: [number, number, number] | null = null;
      for (let d = 0; d <= nearLen; d += step) {
        const a = (d / pitch) * Math.PI * 2 + (k * Math.PI * 2) / 3;
        const px = x + Math.cos(a) * r * 0.94, py = y + Math.sin(a) * r * 0.94, pz = z0 + dir * d;
        if (prev) this.limb(b, mat, prev[0], prev[1], prev[2], px, py, pz, r * 0.21);
        prev = [px, py, pz];
      }
    }
    this.shadowBlob(b, x + 0.22, 0.035, (z0 + z1) / 2, r * 1.5, len / 2);
  }
  /** jalan utama negeri: aspal/tanah memanjang ke belakang, rumah
   *  dua sisi berderet menyempit perspektif, kelapa, lampu jalan,
   *  tali rotan di tengah + kayu penanda. cu=true: tali diagonal
   *  besar foreground untuk CU tangan/anyaman. */
  private buildJalanTali(cu: boolean) {
    const b = new Batch();
    this.groundKampung(b);
    // badan jalan memanjang ke titik hilang + garis tepi + bahu tanah
    b.add(quad(V(-2.6, 0.02, 13), V(2.6, 0.02, 13), V(2.6, 0.02, -72), V(-2.6, 0.02, -72), 3, 16),
      lam("ep37aspal", () => ({ map: sandTex(), color: "#8f8a80" })));
    for (const s of [-1, 1]) {
      b.add(quad(V(s * 2.6, 0.03, 13), V(s * 3.3, 0.03, 13), V(s * 3.3, 0.03, -72), V(s * 2.6, 0.03, -72), 1, 16),
        MT("ep37bahu", sandTex()));
      box(b, M("ep37garisTepi", "#e8e2cc"), s * 2.42 - 0.06, 0.03, -70, s * 2.42 + 0.06, 0.055, 12);
    }
    // rumah berderet dua sisi, makin jauh makin kecil (perspektif)
    const walls = ["#e2d4ae", "#b8c4a8", "#d8b88a", "#c9a8a0", "#a8bcc9"];
    const roofs = ["#8a4a3a", "#5d6a72", "#7a4a3a", "#6b543a", "#93503c"];
    for (let i = 0; i < 6; i++) {
      const z = 1.5 - i * 8.5, sc = 0.92 - i * 0.045;
      this.rumahNegeri(b, -6.4 - (i % 2) * 0.8, z, sc, walls[i % 5], roofs[i % 5], -1);
      this.rumahNegeri(b, 6.6 + ((i + 1) % 2) * 0.8, z - 4.2, sc, walls[(i + 2) % 5], roofs[(i + 1) % 5], 1);
      this.kelapa(b, -3.9, z + 3.4, 0.95 - i * 0.04, 0.5);
      this.kelapa(b, 4.0, z - 1.2, 0.9 - i * 0.04, -0.45);
      this.bush(b, -3.55, 0, z - 2.2, 0.85);
      this.bush(b, 3.6, 0, z + 1.6, 0.8);
    }
    // tiang lampu jalan dua sisi (beat malam menyala)
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) {
      const lx = s * 3.15, lz = 5.5 - i * 11;
      box(b, M("ep37tiangLampu", "#4a4238"), lx - 0.06, 0, lz - 0.06, lx + 0.06, 3.4, lz + 0.06);
      this.limb(b, M("ep37tiangLampu", "#4a4238"), lx, 3.4, lz, lx - s * 0.85, 3.62, lz, 0.045);
      const bulb = new THREE.SphereGeometry(0.17, 12, 10);
      b.add(bulb, lam("ep37lampuM", () => ({ color: "#ffd98a", emissive: "#ffbe4a", emissiveIntensity: 1.7 })),
        new THREE.Matrix4().makeTranslation(lx - s * 0.9, 3.52, lz));
    }
    // foreground framing sudut: kelapa + semak + batu tepi frame
    this.kelapa(b, -4.6, 7.6, 1.15, 0.65);
    this.kelapa(b, 4.8, 7.9, 1.05, -0.6);
    this.bush(b, -3.4, 0, 6.6, 1.0);
    this.bush(b, 3.5, 0, 6.8, 0.95);
    this.rock(b, -2.9, 0, 5.9, 0.36);
    this.rock(b, 3.0, 0, 6.1, 0.32);
    if (cu) {
      // tali diagonal besar melintasi foreground (anyaman terbaca)
      this.taliRotan(b, 0, 0.8, 4.9, -30, 0.11);
      // bundel urat rotan belum dianyam di tepi jalan
      for (let i = 0; i < 6; i++)
        this.limb(b, M("ep37urat", i % 2 ? "#8a6a44" : "#b08a58"),
          -1.7 + i * 0.13, 0.16 + (i % 3) * 0.1, 5.6, -1.15 + i * 0.13, 0.2 + (i % 3) * 0.1, 2.4, 0.045);
      for (let i = 0; i < 5; i++)
        this.limb(b, M("ep37urat", i % 2 ? "#b08a58" : "#8a6a44"),
          1.85 - i * 0.12, 0.15 + (i % 2) * 0.11, 5.4, 1.35 - i * 0.12, 0.18 + (i % 2) * 0.11, 2.6, 0.045);
    } else {
      this.taliRotan(b, 0, 0.8, 5.2, -68, 0.11);
    }
    // kayu besar penanda tengah: balok tegak + palang + lilitan rotan
    const wood = M("ep37kayuPenanda", "#5d4630");
    const kz = cu ? 1.79 : -4.2;
    box(b, wood, -0.17, 0, kz - 0.17, 0.17, cu ? 2.0 : 2.15, kz + 0.17);
    box(b, wood, -0.55, cu ? 1.72 : 1.88, kz - 0.1, 0.55, cu ? 1.92 : 2.08, kz + 0.1);
    box(b, M("ep37kayuPenanda2", "#6e543a"), -0.48, 0, kz - 0.4, 0.48, 0.38, kz + 0.4);
    for (let i = 0; i < 4; i++) {
      const t = new THREE.TorusGeometry(0.32, 0.06, 7, 14);
      b.add(t, M("ep37rotanRing", "#7d5a34"),
        new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, 0.62 + i * 0.15, kz));
    }
    this.shadowBlob(b, 0.32, 0.04, kz + 0.2, 0.85, 0.68);
    b.build(cu ? this.sets.jalancu : this.sets.jalan);
    this.clouds(cu ? this.sets.jalancu : this.sets.jalan);
  }
  /** negeri pesisir: rumah + pantai/laut di sisi + gunung latar */
  private buildNegeri() {
    const b = new Batch();
    this.groundKampung(b, true);
    this.rumahNegeri(b, -3.4, -3.2, 1.0, "#e2d4ae", "#8a4a3a", -1);
    this.rumahNegeri(b, 3.8, -5.2, 0.88, "#b8c4a8", "#5d6a72", 1);
    this.rumahNegeri(b, -8.6, -8.5, 0.85, "#d8b88a", "#7a4a3a", -1);
    this.rumahNegeri(b, 9.2, -10.5, 0.8, "#c9a8a0", "#6b543a", 1);
    // jalan tanah diagonal ke pantai (garis pandu kedalaman)
    b.add(quad(V(-1.7, 0.025, 10), V(1.7, 0.025, 10), V(0.9, 0.025, -18), V(-0.9, 0.025, -18), 2, 9),
      MT("ep37jalanTanah", sandTex()));
    // pantai + laut di latar kanan: pasir miring, air diagonal, perahu
    b.add(quad(V(3.1, 0.06, 9), V(34, 0.06, 9), V(34, 0.06, -26), V(3.1, 0.06, -26), 6, 6),
      MT("ep37pasir", sandTex()));
    b.add(quad(V(5.4, 0.1, 9), V(60, 0.1, 9), V(60, 0.1, -40), V(5.4, 0.1, -40), 8, 6),
      M("ep37lautPolos", "#3d9184"));
    const hull = M("ep37perahu", "#7a5a3a");
    box(b, hull, 6.2, 0.12, -3.4, 9.4, 0.55, -2.4);
    b.add(tri(V(9.4, 0.12, -3.4), V(9.4, 0.12, -2.4), V(10.4, 0.5, -2.9)), hull);
    this.limb(b, M("ep37wood", "#6e4f36"), 7.7, 0.5, -2.9, 7.7, 2.6, -2.9, 0.06);
    this.kelapa(b, -5.6, 2.6, 1.15, 0.55);
    this.kelapa(b, 5.9, 1.8, 1.05, -0.5);
    this.kelapa(b, -7.8, -1.5, 1.0, 0.4);
    this.tree(b, 7.6, -2.5, 1.3);
    for (const [fx, fz] of [[-4.4, 5.9], [4.6, 6.1], [-6.2, 0.4]] as const) this.bush(b, fx, 0, fz, 1.0);
    this.fenceRun(b, -3.4, 6.8, -2.2, 4.9, 0, 0.9);
    this.fenceRun(b, 3.6, 6.9, 2.4, 5.0, 0, 0.9);
    b.build(this.sets.negeri); this.clouds(this.sets.negeri);
  }
  /** Gunung Hatuasa: lereng diagonal bertingkat, hutan 3 lapis,
   *  rotan menjalar melengkung dari pohon, jalur naik diagonal */
  private buildGunung() {
    const b = new Batch();
    // lereng: undakan tanah naik ke latar-kiri
    const tanah = lam("ep37lereng", () => ({ map: leafTex(), color: "#7d9c62" }));
    const tanah2 = lam("ep37lereng2", () => ({ map: leafTex(), color: "#6d8a58" }));
    b.add(quad(V(-34, -0.05, 14), V(34, -0.05, 14), V(34, -0.05, 2.5), V(-34, -0.05, 2.5), 10, 4), tanah);
    box(b, tanah2, -34, -0.1, -3.5, 34, 0.75, 2.5);
    box(b, tanah, -34, -0.1, -10, 34, 1.6, -3.5);
    box(b, tanah2, -34, -0.1, -19, 34, 2.7, -10);
    this.ridge(b, -18, -44, 42, 13, "#557252");
    this.ridge(b, 20, -50, 46, 15, "#5d7a58");
    this.ridge(b, 0, -34, 34, 8.5, "#64805e");
    // jalur tanah diagonal naik lereng
    b.add(quad(V(-4.8, 0.04, 9.5), V(-3.4, 0.04, 9.9), V(1.8, 1.72, -4.2), V(3.0, 1.72, -3.8), 1.6, 7),
      MT("ep37jalurGunung", sandTex()));
    // hutan 3 lapis di undakan
    const rows: [number, number, number, number][] = [
      [0.75, 1.7, 1.15, 9], [1.6, -5.6, 1.45, 8], [2.7, -13.5, 1.85, 7],
    ];
    rows.forEach(([ry, rz, sc, n], r) => {
      for (let i = 0; i < n; i++) {
        const x = -((n - 1) * 4.9) / 2 + i * 4.9 + Math.sin(i * 6.7 + r * 3.1) * 1.3 + r * 1.6;
        this.tree(b, x, rz - Math.abs(Math.sin(i * 2.9 + r)) * 1.8, sc * (0.82 + ((i * 31 + r * 7) % 6) * 0.11), ry);
      }
      // lapis selingan di antara baris: hutan tidak segaris
      for (let i = 0; i < n - 1; i++) {
        const x = -((n - 1) * 4.9) / 2 + (i + 0.5) * 4.9 + Math.cos(i * 5.1 + r) * 1.1;
        this.tree(b, x, rz - 2.6 - (i % 2) * 1.4, sc * (0.7 + ((i * 17 + r) % 4) * 0.1), ry + 0.35);
      }
    });
    this.tree(b, -5.6, 5.2, 1.5);
    this.tree(b, 6.4, 4.8, 1.42);
    this.tree(b, -7.6, 1.8, 1.25);
    this.tree(b, 8.2, 1.2, 1.2);
    // rotan menjalar: sulur melengkung turun dari tajuk + lilitan batang
    const sulur = M("ep37sulur", "#8a6a44");
    const sulur2 = M("ep37sulur2", "#a8845a");
    for (const [sx, sz, sh] of [[-3.2, 2.2, 3.6], [2.8, 1.6, 3.9], [-6.8, -1.5, 4.4], [6.6, -2.2, 4.2], [0.4, -4.5, 4.8]] as [number, number, number][]) {
      let px = sx, py = sh;
      for (let i = 1; i <= 5; i++) {
        const nx = sx + Math.sin(i * 1.25 + sx) * 0.55, ny = sh - i * (sh / 5.4);
        this.limb(b, i % 2 ? sulur : sulur2, px, py, sz, nx, ny, sz + i * 0.12, 0.055);
        px = nx; py = ny;
      }
    }
    for (const [rx, rz, rs] of [[-2.8, 5.4, 0.5], [3.1, 5.7, 0.44], [-4.9, 3.4, 0.62], [5.4, 3.1, 0.55]] as const)
      this.rock(b, rx, 0, rz, rs);
    for (const [fx, fz] of [[-3.7, 6.4], [3.9, 6.6], [-1.9, 3.2], [2.2, 3.0]] as const) this.bush(b, fx, 0, fz, 0.95);
    for (const [tx, tz] of [[-2.2, 5.2], [2.4, 5.3], [0.2, 6.6]] as const) this.tuft(b, tx, 0, tz, 1.05);
    b.build(this.sets.gunung); this.clouds(this.sets.gunung);
  }
  /** teras rumah anyam/kapata: rumah muka+sisi, tikar, bundel urat,
   *  tifa besar, bangku panjang */
  private buildTeras() {
    const b = new Batch();
    this.groundKampung(b, true);
    this.rumahNegeri(b, -0.5, -3.6, 1.08, "#e2d4ae", "#8a4a3a", -1);
    this.rumahNegeri(b, 8.8, -6.8, 0.85, "#b8c4a8", "#5d6a72", 1);
    // tikar anyaman di halaman + bundel urat rotan
    b.add(quad(V(-3.4, 0.03, 5.9), V(3.4, 0.03, 5.9), V(3.4, 0.03, 2.0), V(-3.4, 0.03, 2.0), 5, 2.4),
      lam("ep37tikar", () => ({ map: fabricTex("ep37tikarF", "#c9b078"), side: THREE.DoubleSide })));
    for (let i = 0; i < 7; i++)
      this.limb(b, M("ep37urat", i % 2 ? "#8a6a44" : "#b08a58"),
        -2.6 + i * 0.14, 0.14 + (i % 3) * 0.09, 5.2, -2.0 + i * 0.14, 0.16 + (i % 3) * 0.09, 2.7, 0.05);
    // gulungan tali rotan jadi di kanan tikar
    for (let i = 0; i < 3; i++) {
      const t = new THREE.TorusGeometry(0.62 - i * 0.13, 0.13, 8, 20);
      b.add(t, M("ep37rotanCore", "#a87c4a"),
        new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(2.45, 0.16 + i * 0.2, 4.3));
    }
    // bangku panjang + tifa besar berdiri
    const wood = M("ep37wood", "#6e4f36");
    box(b, MT("ep37bangku", plankTex("ep37bangkuT", "#a8845a")), -2.9, 0.42, 1.15, 2.9, 0.58, 1.75);
    for (const px of [-2.6, 2.6]) box(b, wood, px - 0.09, 0, 1.32, px + 0.09, 0.42, 1.58);
    const tifa = new THREE.CylinderGeometry(0.42, 0.3, 1.25, 14);
    b.add(tifa, M("ep37tifa", "#8c5a34"), new THREE.Matrix4().makeTranslation(-3.15, 0.63, 3.6));
    const kulit = new THREE.CylinderGeometry(0.44, 0.44, 0.09, 14);
    b.add(kulit, M("ep37kulitTifa", "#e8d8b4"), new THREE.Matrix4().makeTranslation(-3.15, 1.3, 3.6));
    this.kelapa(b, -6.4, 1.6, 1.15, 0.55);
    this.tree(b, 7.2, 1.2, 1.3);
    for (const [fx, fz] of [[-4.6, 6.0], [4.8, 6.1]] as const) this.bush(b, fx, 0, fz, 1.0);
    b.build(this.sets.teras); this.clouds(this.sets.teras);
  }
  private buildInteriorSet() {
    const b = new Batch();
    this.interior(b, "#d8c9a2", "#a8845a", ["#2c3f63", "#16264e"]);
    b.add(quad(V(-3.7, 0.02, 6.0), V(3.7, 0.02, 6.0), V(3.7, 0.02, 2.0), V(-3.7, 0.02, 2.0), 6, 2.6),
      lam("ep37tikar", () => ({ map: fabricTex("ep37tikarF", "#c9b078"), side: THREE.DoubleSide })));
    const wood = M("ep37wood", "#6e4f36");
    box(b, MT("ep37mejaTop", plankTex("ep37mejaTopT", "#b89a6a")), -1.5, 0.34, 4.0, 1.5, 0.46, 4.9);
    for (const px of [-1.3, 1.3]) box(b, wood, px - 0.09, 0, 4.35, px + 0.09, 0.34, 4.55);
    box(b, wood, 2.85, 0, 0.3, 3.86, 2.9, 1.0);
    b.build(this.sets.interior);
  }
  /** penonton ~10 ribu: jalan tali + undakan penonton dua sisi +
   *  kerumunan latar berlapis (kepala-kepala di cast) */
  private buildPenonton() {
    const b = new Batch();
    this.groundKampung(b);
    b.add(quad(V(-2.6, 0.02, 13), V(2.6, 0.02, 13), V(2.6, 0.02, -72), V(-2.6, 0.02, -72), 3, 16),
      lam("ep37aspal", () => ({ map: sandTex(), color: "#8f8a80" })));
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++)
        box(b, MT("ep37undakan", plankTex("ep37undakanT", i % 2 ? "#a8845a" : "#b89a6a")),
          s < 0 ? -3.1 - (i + 1) * 1.05 : 3.1 + i * 1.05, 0, -26,
          s < 0 ? -3.1 - i * 1.05 : 3.1 + (i + 1) * 1.05, 0.55 + i * 0.55, 8.5);
      this.rumahNegeri(b, s * 10.5, -9, 0.9, s < 0 ? "#e2d4ae" : "#b8c4a8", "#8a4a3a", s);
      this.kelapa(b, s * 8.6, 2.5, 1.1, -s * 0.5);
      this.tree(b, s * 9.4, -18, 1.45);
    }
    this.taliRotan(b, 0, 0.8, 9.5, -68, 0.135);
    const wood = M("ep37kayuPenanda", "#5d4630");
    box(b, wood, -0.24, 0, 1.55, 0.24, 2.5, 2.03);
    box(b, wood, -0.85, 2.18, 1.68, 0.85, 2.42, 1.9);
    b.build(this.sets.penonton); this.clouds(this.sets.penonton);
  }
  /** perempatan empat petuanan: empat jalan tanah bertemu tengah,
   *  rumah + kelapa di tiap sudut, batu tengah */
  private buildEmpat() {
    const b = new Batch();
    this.groundKampung(b, true);
    b.add(quad(V(-1.9, 0.025, 11), V(1.9, 0.025, 11), V(1.3, 0.025, -22), V(-1.3, 0.025, -22), 2, 10),
      MT("ep37jalanTanah", sandTex()));
    b.add(quad(V(-16, 0.02, 5.6), V(16, 0.02, 5.6), V(16, 0.02, 2.2), V(-16, 0.02, 2.2), 10, 1.6),
      MT("ep37jalanTanah2", sandTex()));
    this.rumahNegeri(b, -6.2, -3.4, 0.95, "#e2d4ae", "#8a4a3a", -1);
    this.rumahNegeri(b, 6.4, -3.8, 0.92, "#b8c4a8", "#5d6a72", 1);
    this.rumahNegeri(b, -7.4, -11, 0.85, "#d8b88a", "#7a4a3a", -1);
    this.rumahNegeri(b, 7.8, -11.5, 0.82, "#c9a8a0", "#6b543a", 1);
    this.kelapa(b, -4.4, 0.6, 1.1, 0.55);
    this.kelapa(b, 4.6, 0.4, 1.05, -0.5);
    this.tree(b, -5.2, -7.5, 1.35);
    this.tree(b, 5.6, -7.8, 1.3);
    this.rock(b, 0, 0, 0.6, 0.55);
    for (const [fx, fz] of [[-3.8, 7.2], [4.0, 7.3], [-4.8, -1.2], [5.0, -1.4]] as const) this.bush(b, fx, 0, fz, 0.95);
    b.build(this.sets.empat); this.clouds(this.sets.empat);
  }
  /** Salam-Sarane: masjid (kubah+menara) kiri, gereja (menara
   *  lonceng+salib) kanan, jalan tengah, keduanya utuh bervolume */
  private buildSalam() {
    const b = new Batch();
    this.groundKampung(b, true);
    b.add(quad(V(-1.9, 0.025, 11), V(1.9, 0.025, 11), V(1.3, 0.025, -20), V(-1.3, 0.025, -20), 2, 9),
      MT("ep37jalanTanah", sandTex()));
    const z = -5.2;
    // masjid kiri
    const mx = -3.1;
    box(b, MT("ep37masjidWall", plasterTex("ep37masjidP", "#e8e2cc")), mx - 2.2, 0, z - 1.7, mx + 2.2, 2.8, z + 1.7);
    box(b, M("ep37masjidTrim", "#2e7a5a"), mx - 2.34, 2.66, z - 1.84, mx + 2.34, 2.94, z + 1.84);
    box(b, M("ep37door", "#4e3428"), mx - 0.52, 0, z + 1.68, mx + 0.52, 2.1, z + 1.82);
    for (const wx of [-1.5, 1.5]) {
      box(b, M("ep37masjidTrim", "#2e7a5a"), mx + wx - 0.46, 1.0, z + 1.68, mx + wx + 0.46, 2.3, z + 1.82);
      box(b, MT("ep37glass", glassTex("ep37glassT", "#ffe9b8", "#8ab0c2")), mx + wx - 0.36, 1.1, z + 1.76, mx + wx + 0.36, 2.2, z + 1.84);
    }
    for (const sd of [-1, 1])
      box(b, MT("ep37glass", glassTex("ep37glassT", "#ffe9b8", "#8ab0c2")),
        mx + sd * 2.2 - 0.06, 1.1, z - 0.5, mx + sd * 2.2 + 0.06, 2.2, z + 0.5);
    this.atapLimas(b, mx, 2.94, z, 5.6, 4.4, 1.25, "#2e6a52");
    this.atapLimas(b, mx, 3.98, z, 3.9, 3.1, 1.0, "#35785c");
    const dome = new THREE.SphereGeometry(0.55, 16, 12);
    b.add(dome, M("ep37gold", "#e8c45a"), new THREE.Matrix4().compose(V(mx, 5.1, z), new THREE.Quaternion(), V(1, 0.82, 1)));
    const cres = new THREE.TorusGeometry(0.27, 0.065, 8, 20, Math.PI * 1.45);
    b.add(cres, M("ep37gold", "#e8c45a"), new THREE.Matrix4().makeRotationZ(Math.PI * 0.78).setPosition(mx, 5.88, z));
    const tx = mx - 2.75;
    box(b, MT("ep37masjidWall", plasterTex("ep37masjidP", "#e8e2cc")), tx - 0.45, 0, z - 0.45, tx + 0.45, 5.3, z + 0.45);
    box(b, M("ep37masjidTrim", "#2e7a5a"), tx - 0.62, 5.3, z - 0.62, tx + 0.62, 5.56, z + 0.62);
    this.atapLimas(b, tx, 5.56, z, 1.7, 1.7, 0.95, "#2e6a52");
    this.shadowBlob(b, mx + 0.4, 0.025, z + 0.7, 3.0, 2.3);
    // gereja kanan
    const gx = 3.1;
    box(b, MT("ep37gerejaWall", plasterTex("ep37gerejaP", "#f0e8d8")), gx - 2.0, 0, z - 1.9, gx + 2.0, 3.0, z + 1.7);
    box(b, M("ep37door", "#5d4630"), gx - 0.5, 0, z + 1.68, gx + 0.5, 2.15, z + 1.82);
    for (const wx of [-1.35, 1.35]) {
      box(b, M("ep37frame", "#6a5a44"), gx + wx - 0.42, 1.15, z + 1.68, gx + wx + 0.42, 2.55, z + 1.82);
      box(b, MT("ep37glassGereja", glassTex("ep37glassGerejaT", "#f2c94c", "#7ab0d8")), gx + wx - 0.32, 1.25, z + 1.76, gx + wx + 0.32, 2.45, z + 1.84);
      const arch = new THREE.CylinderGeometry(0.42, 0.42, 0.14, 14, 1, false, 0, Math.PI);
      b.add(arch, M("ep37frame", "#6a5a44"), new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(gx + wx, 2.55, z + 1.75));
    }
    for (const sd of [-1, 1])
      box(b, MT("ep37glassGereja", glassTex("ep37glassGerejaT", "#f2c94c", "#7ab0d8")),
        gx + sd * 2.0 - 0.06, 1.25, z - 0.5, gx + sd * 2.0 + 0.06, 2.45, z + 0.5);
    const roofG = lam("ep37atapGereja", () => ({ map: fabricTex("ep37atapGerejaF", "#7a4a3a"), side: THREE.DoubleSide }));
    b.add(quad(V(gx - 2.45, 3.0, z + 2.05), V(gx + 2.45, 3.0, z + 2.05), V(gx + 2.45, 4.65, z - 0.1), V(gx - 2.45, 4.65, z - 0.1), 5, 1.8), roofG);
    b.add(quad(V(gx + 2.45, 3.0, z - 2.25), V(gx - 2.45, 3.0, z - 2.25), V(gx - 2.45, 4.65, z - 0.1), V(gx + 2.45, 4.65, z - 0.1), 5, 1.8), roofG);
    for (const sd of [-1, 1])
      b.add(tri(V(gx + sd * 2.0, 3.0, z - 1.9), V(gx + sd * 2.0, 3.0, z + 1.7), V(gx + sd * 2.0, 4.65, z - 0.1)),
        MT("ep37gerejaWall", plasterTex("ep37gerejaP", "#f0e8d8")));
    // menara lonceng + salib di muka gereja
    box(b, MT("ep37gerejaWall", plasterTex("ep37gerejaP", "#f0e8d8")), gx - 0.55, 0, z + 1.55, gx + 0.55, 5.6, z + 2.45);
    box(b, M("ep37frame", "#6a5a44"), gx - 0.34, 4.35, z + 2.42, gx + 0.34, 5.25, z + 2.52);
    const bell = new THREE.ConeGeometry(0.3, 0.5, 12);
    b.add(bell, M("ep37gold", "#e8c45a"), new THREE.Matrix4().makeTranslation(gx, 4.85, z + 2.47));
    this.atapLimas(b, gx, 5.6, z + 2.0, 1.7, 1.7, 1.05, "#7a4a3a");
    box(b, M("ep37salib", "#f7f2e4"), gx - 0.07, 6.55, z + 1.93, gx + 0.07, 7.45, z + 2.07);
    box(b, M("ep37salib", "#f7f2e4"), gx - 0.34, 7.05, z + 1.93, gx + 0.34, 7.19, z + 2.07);
    this.shadowBlob(b, gx + 0.4, 0.025, z + 0.7, 2.8, 2.3);
    this.kelapa(b, -6.8, 1.8, 1.1, 0.55);
    this.kelapa(b, 7.0, 1.6, 1.05, -0.5);
    for (const [fx, fz] of [[-4.2, 6.2], [4.4, 6.3]] as const) this.bush(b, fx, 0, fz, 1.0);
    b.build(this.sets.salam); this.clouds(this.sets.salam);
  }
  /** meja patita panjang beralas daun kelapa di jalan negeri */
  private buildPatita(withFood: boolean) {
    const b = new Batch();
    this.groundKampung(b, true);
    this.rumahNegeri(b, -5.6, -4.4, 0.95, "#e2d4ae", "#8a4a3a", -1);
    this.rumahNegeri(b, 6.0, -5.4, 0.9, "#b8c4a8", "#5d6a72", 1);
    this.rumahNegeri(b, 0.4, -11.5, 0.85, "#d8b88a", "#7a4a3a", 1);
    const wood = M("ep37wood", "#6e4f36");
    // MEJA PATITA v2: ujung depan UTUH di frame (z=3,7), lebar 1,3 m,
    // alas daun kelapa di tengah, piring sejajar tempat duduk dua sisi,
    // bangku x=+-1,02 sejajar aktor duduk (bukan meja raksasa kepotong).
    box(b, MT("ep37mejaPatita", plankTex("ep37mejaPatitaT", "#a8845a")), -0.65, 0.6, -7.8, 0.65, 0.76, 4.9);
    box(b, wood, -0.65, 0.52, 4.75, 0.65, 0.62, 4.92); // apron ujung depan
    b.add(quad(V(-0.72, 0.78, 4.92), V(0.72, 0.78, 4.92), V(0.72, 0.78, -7.8), V(-0.72, 0.78, -7.8), 1.4, 10),
      lam("ep37daunKelapa", () => ({ map: leafTex(), color: "#9db877", side: THREE.DoubleSide })));
    for (let i = 0; i < 6; i++) {
      const lz = 4.3 - i * 2.05;
      for (const sd of [-1, 1]) box(b, wood, sd * 0.52 - 0.07, 0, lz - 0.07, sd * 0.52 + 0.07, 0.6, lz + 0.07);
      if (withFood) for (const sd of [-1, 1]) {
        const plate = new THREE.CylinderGeometry(0.26, 0.19, 0.06, 14);
        b.add(plate, M("ep37piring", "#f4f1ea"), new THREE.Matrix4().makeTranslation(sd * 0.4, 0.83, lz - 0.35));
        const food = new THREE.SphereGeometry(0.17, 10, 8);
        b.add(food, M("ep37hidangan", i % 2 ? "#e8d8b4" : "#c97a4a"),
          new THREE.Matrix4().compose(V(sd * 0.4, 0.9, lz - 0.35), new THREE.Quaternion(), V(1, 0.55, 1)));
        const bowl = new THREE.CylinderGeometry(0.13, 0.09, 0.09, 12);
        b.add(bowl, M("ep37mangkuk", "#7a9a8a"), new THREE.Matrix4().makeTranslation(sd * 0.16, 0.84, lz - 0.75));
      }
    }
    for (const sd of [-1, 1]) {
      box(b, MT("ep37bangku", plankTex("ep37bangkuT", "#a8845a")), sd * 1.02 - 0.22, 0.42, -7.4, sd * 1.02 + 0.22, 0.54, 4.7);
      for (let i = 0; i < 5; i++) box(b, wood, sd * 1.02 - 0.16, 0, 4.2 - i * 2.8, sd * 1.02 + 0.16, 0.42, 4.5 - i * 2.8);
    }
    this.kelapa(b, -4.8, 3.4, 1.15, 0.55);
    this.kelapa(b, 5.0, 3.0, 1.05, -0.5);
    this.tree(b, -6.6, -1.5, 1.3);
    this.tree(b, 7.0, -2.0, 1.25);
    for (const [fx, fz] of [[-3.6, 6.4], [3.8, 6.5]] as const) this.bush(b, fx, 0, fz, 0.95);
    b.build(withFood ? this.sets.patita : this.sets.patitasiap);
    this.clouds(withFood ? this.sets.patita : this.sets.patitasiap);
  }
  /** pantai Aboru: pasir lereng, laut diagonal bervolume, perahu,
   *  kelapa, tali rotan masuk air, batu besar */
  private buildPantai(bersih: boolean) {
    const b = new Batch();
    // pasir foreground + lereng turun ke air (garis pantai melengkung)
    const sand = MT("ep37pasir", sandTex());
    const SEG = 14;
    const shore = (x: number) => 1.9 + 0.5 * Math.sin(x * 0.14 + 0.8) + x * 0.05;
    for (let i = 0; i < SEG; i++) {
      const x0 = -34 + (68 * i) / SEG, x1 = -34 + (68 * (i + 1)) / SEG;
      const s0 = shore(x0), s1 = shore(x1);
      b.add(quad(V(x0, 0.04, 15), V(x1, 0.04, 15), V(x1, 0.04, s1 + 1.15), V(x0, 0.04, s0 + 1.15), 1.6, 4), sand);
      b.add(quad(V(x0, 0.04, s0 + 1.15), V(x1, 0.04, s1 + 1.15), V(x1, -0.22, s1 - 1.1), V(x0, -0.22, s0 - 1.1), 1.6, 1), sand);
      b.add(quad(V(x0, -0.1, s0 - 0.7), V(x1, -0.1, s1 - 0.7), V(x1, -0.1, -46), V(x0, -0.1, -46), 1.6, 5),
        M("ep37lautPolos", "#3d9184"));
    }
    // buih garis pantai + riak diagonal
    const buih = lam("ep37buih", () => ({ color: "#ffffff", transparent: true, opacity: 0.75 }));
    for (let i = 0; i < 22; i++) {
      const bx = -16 + i * 1.5, bz = shore(bx) - 0.55;
      const g = new THREE.BoxGeometry(1.25, 0.03, 0.24);
      b.add(g, buih, new THREE.Matrix4().makeRotationY(0.12 * Math.sin(i * 2.3)).setPosition(bx, -0.04, bz));
    }
    const arus = lam("ep37arus", () => ({ color: "#d8f2e6", transparent: true, opacity: 0.28 }));
    for (let i = 0; i < 24; i++) {
      const ax = -15 + ((i * 4.1) % 30), az = -1.5 - ((i * 2.3) % 17);
      const g = new THREE.BoxGeometry(0.07, 0.015, 1.3 + (i % 4) * 0.5);
      b.add(g, arus, new THREE.Matrix4().makeRotationY(0.2 * Math.sin(i * 2.7)).setPosition(ax, -0.06, az));
    }
    // pulau/gunung seberang + hutan tepi pantai 3 lapis
    this.ridge(b, -26, -58, 40, 7, "#4d7a62");
    this.ridge(b, 24, -62, 44, 8, "#557f66");
    this.rumahNegeri(b, -8.8, 5.2, 0.9, "#e2d4ae", "#8a4a3a", -1);
    this.rumahNegeri(b, 9.6, 6.0, 0.85, "#b8c4a8", "#5d6a72", 1);
    this.kelapa(b, -4.9, 5.6, 1.2, 0.6);
    this.kelapa(b, 5.2, 5.9, 1.1, -0.55);
    this.kelapa(b, -7.2, 3.2, 1.0, 0.45);
    this.tree(b, 7.8, 3.4, 1.3);
    // perahu nelayan di pasir + di air
    const hull = M("ep37perahu", "#7a5a3a");
    box(b, hull, -6.4, 0.1, 2.6, -3.4, 0.52, 3.5);
    b.add(tri(V(-3.4, 0.1, 2.6), V(-3.4, 0.1, 3.5), V(-2.4, 0.46, 3.05)), hull);
    this.limb(b, M("ep37wood", "#6e4f36"), -5.2, 0.5, 3.55, -4.1, 1.0, 4.0, 0.045);
    box(b, hull, 6.8, -0.02, -3.2, 10.2, 0.4, -2.3);
    b.add(tri(V(10.2, -0.02, -3.2), V(10.2, -0.02, -2.3), V(11.3, 0.34, -2.75)), hull);
    this.limb(b, M("ep37wood", "#6e4f36"), 8.4, 0.38, -2.75, 8.4, 2.4, -2.75, 0.055);
    // tali rotan dari pasir masuk ke laut + batu besar pengikat
    // (bersih=true: rotan sudah tenggelam, tak sepotong pun tertinggal)
    if (!bersih) {
      this.taliRotan(b, 0.3, 0.42, 5.9, -20, 0.15);
      this.rock(b, 0.95, 0.02, 3.55, 0.85);
    }
    this.rock(b, -2.9, 0, 4.4, 0.42);
    this.rock(b, 3.2, 0, 4.7, 0.38);
    for (const [fx, fz] of [[-3.8, 6.8], [4.0, 7.0]] as const) this.bush(b, fx, 0, fz, 0.95);
    for (const [tx, tz] of [[-2.0, 5.8], [2.3, 6.0], [0.1, 7.2]] as const) this.tuft(b, tx, 0.04, tz, 0.9);
    b.build(bersih ? this.sets.pantaibersih : this.sets.pantai);
    this.clouds(bersih ? this.sets.pantaibersih : this.sets.pantai);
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
    const setName = id === 31 && (f - 3365) / 83 > 0.45 ? "pantaibersih" : s.set;
    for (const n of Object.keys(this.sets)) this.sets[n].visible = n === setName;
    this.sky.visible = s.set !== "interior";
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
