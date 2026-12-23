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
import { LIGHTS, LOOK, LightPreset, WorldLook } from "./lights";
import { TONE, CHAR, untone } from "./shade";
import { NOINK } from "./ink";
import { Pool, Actor, Fx, stage } from "./cast";
import { FPS, SHOTS, camAt, lightPhaseAt, beatLocal } from "./story";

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
const betonTex = (key = "ep37beton", base = "#8d8d88") => rep(ctex(key, 512, 512, (g, r) => {
  // beton/aspal abu-abu jalan negeri (ref1/ref4): nat/joint halus
  // membentuk pelat, bercak + kerikil halus, BUKAN pasir krem/tanah.
  g.fillStyle = base; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 26; i++) { const x = r() * 512, y = r() * 512, rad = 30 + r() * 110;
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    const dark = r() > 0.45;
    gr.addColorStop(0, dark ? `rgba(52,54,52,${0.06 + r() * 0.1})` : `rgba(205,205,195,${0.05 + r() * 0.08})`);
    gr.addColorStop(1, "rgba(60,60,58,0)"); g.fillStyle = gr;
    g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill(); }
  for (let i = 0; i < 5200; i++) { const v = 96 + r() * 92 | 0;
    g.fillStyle = `rgba(${v},${v},${v - 6},${0.14 + r() * 0.22})`; g.fillRect(r() * 512, r() * 512, 3.4, 2.6); }
  g.strokeStyle = "rgba(48,50,48,0.62)"; g.lineWidth = 4;
  for (const p of [0, 256, 512]) {
    g.beginPath(); g.moveTo(p, 0); g.lineTo(p, 512); g.stroke();
    g.beginPath(); g.moveTo(0, p); g.lineTo(512, p); g.stroke(); }
  g.strokeStyle = "rgba(225,225,215,0.28)"; g.lineWidth = 1.6;
  for (const p of [4, 260]) {
    g.beginPath(); g.moveTo(p, 0); g.lineTo(p, 512); g.stroke();
    g.beginPath(); g.moveTo(0, p); g.lineTo(512, p); g.stroke(); }
}), 3, 3);
const sengTex = (key: string, base: string) => rep(ctex(key, 512, 512, (g, r) => {
  // atap seng gelombang merah/biru: alur vertikal terang-gelap rapat
  g.fillStyle = base; g.fillRect(0, 0, 512, 512);
  for (let x = 0; x < 512; x += 32) {
    const gr = g.createLinearGradient(x, 0, x + 32, 0);
    gr.addColorStop(0, "rgba(0,0,0,0.34)"); gr.addColorStop(0.38, "rgba(255,255,255,0.20)");
    gr.addColorStop(0.62, "rgba(255,255,255,0.02)"); gr.addColorStop(1, "rgba(0,0,0,0.30)");
    g.fillStyle = gr; g.fillRect(x, 0, 32, 512); }
  for (let y = 128; y < 512; y += 128) { g.fillStyle = "rgba(0,0,0,0.28)"; g.fillRect(0, y, 512, 4); }
  for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(255,255,255,${0.03 + r() * 0.07})`;
    g.fillRect(r() * 512, r() * 512, 5, 3); }
}), 3, 1);
const rotanTex = (key: string, repY: number) => rep(ctex(key, 512, 512, (g, r) => {
  // urat rotan COKLAT longitudinal (hijau terbaca bambu — koreksi
  // 23 Des sore). Anyaman diagonal dibuang: terbaca pipa bersegmen.
  g.fillStyle = "#3a2818"; g.fillRect(0, 0, 512, 512);
  for (let x = 0; x < 512; x += 11) {
    const tone = 0.68 + r() * 0.72, wob = 3 + r() * 7;
    g.strokeStyle = `rgba(${168 * tone | 0},${122 * tone | 0},${72 * tone | 0},0.97)`;
    g.lineWidth = 6.5 + r() * 3.5; g.lineCap = "round"; g.beginPath();
    g.moveTo(x + r() * 4, -12); g.bezierCurveTo(x + wob, 150 + r() * 60, x - wob, 330 + r() * 60, x + r() * 4, 524); g.stroke();
    g.strokeStyle = "rgba(52,36,20,0.85)"; g.lineWidth = 1.8; g.beginPath();
    g.moveTo(x + 5.5, -12); g.bezierCurveTo(x + 5.5 + wob, 170, x + 5.5 - wob, 340, x + 5.5, 524); g.stroke();
    g.strokeStyle = "rgba(232,205,160,0.42)"; g.lineWidth = 1.8; g.beginPath();
    g.moveTo(x - 1.5, -12); g.bezierCurveTo(x - 1.5 + wob, 170, x - 1.5 - wob, 340, x - 1.5, 524); g.stroke();
  }
  for (let i = 0; i < 900; i++) { const x = r() * 512, y = r() * 512;
    g.strokeStyle = `rgba(70,50,30,${0.1 + r() * 0.18})`; g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 8, y + 26 + r() * 36); g.stroke(); }
}), 2, repY);
const sandTex = () => rep(ctex("ep37sand", 512, 512, (g, r) => {
  g.fillStyle = "#d8c49c"; g.fillRect(0, 0, 512, 512); // pasir putih Aboru, bukan kuning
  for (let i = 0; i < 5200; i++) { const v = 150 + r() * 80 | 0; g.fillStyle = `rgba(${v},${v - 22},${v - 62},${0.16 + r() * 0.2})`; g.fillRect(r() * 512, r() * 512, 4, 3); }
  for (let i = 0; i < 130; i++) { g.fillStyle = `rgba(120,104,80,${0.3 + r() * 0.3})`; g.beginPath(); g.ellipse(r() * 512, r() * 512, 3 + r() * 6, 2 + r() * 4, r() * 3, 0, 7); g.fill(); }
}), 6, 2);


// interpolasi preset cahaya (lightPhaseAt story: L08 night->golden,
// L15 day->golden->night, L19 flashback) — semua field numerik,
// vektor C3, dan warna hex diblend; tanpa ini cahaya statis per beat.
const mixN = (a: number, b: number, k: number) => a + (b - a) * k;
const mixC3 = (a: [number, number, number], b: [number, number, number], k: number): [number, number, number] =>
  [mixN(a[0], b[0], k), mixN(a[1], b[1], k), mixN(a[2], b[2], k)];
const mixHex = (a: string, b: string, k: number) =>
  "#" + new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString();
const blendLight = (a: LightPreset, b: LightPreset, k: number): LightPreset => ({
  az: mixN(a.az, b.az, k), el: mixN(a.el, b.el, k),
  lit: mixC3(a.lit, b.lit, k), shade: mixC3(a.shade, b.shade, k), lift: mixC3(a.lift, b.lift, k),
  lambert: mixN(a.lambert, b.lambert, k), sideK: mixN(a.sideK, b.sideK, k), term: mixN(a.term, b.term, k),
  charTint: mixC3(a.charTint, b.charTint, k), charShade: mixN(a.charShade, b.charShade, k),
  charGrad: mixN(a.charGrad, b.charGrad, k), bodyGrad: mixN(a.bodyGrad, b.bodyGrad, k),
  sideTint: mixC3(a.sideTint, b.sideTint, k), blob: mixC3(a.blob, b.blob, k),
  actorShadow: k < 0.5 ? a.actorShadow : b.actorShadow,
  top: mixHex(a.top, b.top, k), hor: mixHex(a.hor, b.hor, k), skyCurve: mixC3(a.skyCurve, b.skyCurve, k),
  fog: mixHex(a.fog, b.fog, k), fogNear: mixN(a.fogNear, b.fogNear, k), fogFar: mixN(a.fogFar, b.fogFar, k),
  sunDisc: mixHex(a.sunDisc, b.sunDisc, k), sunCol: mixHex(a.sunCol, b.sunCol, k),
  sunI: mixN(a.sunI, b.sunI, k), sky: mixHex(a.sky, b.sky, k), ground: mixHex(a.ground, b.ground, k),
  hemiI: mixN(a.hemiI, b.hemiI, k), bias: mixN(a.bias, b.bias, k), normalBias: mixN(a.normalBias, b.normalBias, k),
});
const blendLook = (a: WorldLook, b: WorldLook, k: number): WorldLook => ({
  sky: { c: a.sky.c.map((h, i) => mixHex(h, b.sky.c[i], k)), e: a.sky.e.map((v, i) => mixN(v, b.sky.e[i], k)) },
  water: {
    near: mixHex(a.water.near, b.water.near, k), mid: mixHex(a.water.mid, b.water.mid, k),
    far: mixHex(a.water.far, b.water.far, k), crest: mixHex(a.water.crest, b.water.crest, k),
    trough: mixHex(a.water.trough, b.water.trough, k), glint: mixHex(a.water.glint, b.water.glint, k),
    shade: mixC3(a.water.shade, b.water.shade, k),
  },
  bounce: mixC3(a.bounce, b.bounce, k), sat: mixN(a.sat, b.sat, k),
  cloud: { lit: mixHex(a.cloud.lit, b.cloud.lit, k), mid: mixHex(a.cloud.mid, b.cloud.mid, k), shade: mixHex(a.cloud.shade, b.cloud.shade, k) },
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
    for (const n of ["jalan","jalancu","negeri","gunung","teras","interior","penonton","empat","salam","patita","patitasiap","pantai","pantaibersih","tarik"]) {
      this.sets[n] = new THREE.Group(); R.add(this.sets[n]);
    }
    this.buildJalanTali(false); this.buildJalanTali(true);
    this.buildNegeri(); this.buildGunung(); this.buildTeras();
    this.buildInteriorSet(); this.buildPenonton(); this.buildEmpat();
    this.buildSalam(); this.buildTarik(); this.buildPatita(true); this.buildPatita(false); this.buildPantai(false); this.buildPantai(true);
  }

  private actor(i: number): Actor {
    if (!this.actors[i]) this.actors[i] = new Actor(this.root);
    return this.actors[i];
  }
  private fx(i: number): Fx {
    if (!this.fxs[i]) this.fxs[i] = new Fx(this.root);
    return this.fxs[i];
  }
  private shotSun(id: number, camPos: THREE.Vector3, focus: THREE.Vector3, azEl?: [number, number]): THREE.Vector3 {
    if (!azEl) {
      const hit = this.sunCache.get(id);
      if (hit) return hit;
    }
    const L = azEl ? { az: azEl[0], el: azEl[1] } : LIGHTS[SHOTS[id - 1].light];
    const fwd = focus.clone().sub(camPos); fwd.y = 0; fwd.normalize();
    const right = new THREE.Vector3(-fwd.z, 0, fwd.x);
    const az = THREE.MathUtils.degToRad(L.az), el = THREE.MathUtils.degToRad(L.el);
    const dir = fwd.multiplyScalar(Math.cos(az)).addScaledVector(right, Math.sin(az));
    dir.y = Math.tan(el); dir.normalize();
    if (!azEl) this.sunCache.set(id, dir);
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
    // v3: gumpalan bervolume (sy 0,78-0,95, bukan pancake 0,5) beda
    // tinggi/z/ukuran asimetris — tajuk terbaca massa 3D, bukan lollipop.
    const blobs: [number, number, number, number, number][] = [
      [j * 0.6, 3.3 + j * 0.5, -0.15, 0.92, 0.9], [1.1 + j * 0.3, 2.8, 0.35, 0.7, 0.85],
      [-1.0, 2.95 - j * 0.4, -0.3, 0.78, 0.92], [0.45, 3.9 + j * 0.4, -0.35, 0.6, 0.88],
      [-0.55 - j * 0.3, 2.5, 0.5, 0.56, 0.82], [0.85, 3.5, -0.55, 0.54, 0.8],
      [1.42, 3.25, -0.2, 0.45, 0.8], [-1.38, 3.45, 0.2, 0.49, 0.84], [0.1, 2.65, 0.68, 0.5, 0.8],
      [-0.2, 4.2, 0.05, 0.43, 0.82], [0.62, 2.35, 0.55, 0.42, 0.78], [-0.85, 3.85, -0.5, 0.4, 0.8],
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
  /** punggungan bukit berlapis: gumpalan tumpang-tindih beda z/warna
   *  + siluet pohon di punggungan (bukan bidang datar/kerucut) */
  private ridge(b: Batch, cx: number, cz: number, wdt: number, hgt: number, col: string) {
    const mat = M("ep37ridge" + col, col);
    const matB = M("ep37ridgeB" + col, col);
    const humps: [number, number, number, number][] = [
      [-0.42, -0.16, 0.5, 0.62], [-0.14, -0.05, 0.62, 0.88], [0.16, -0.18, 0.58, 1],
      [0.44, -0.02, 0.48, 0.74], [-0.28, 0.2, 0.46, 0.5], [0.02, 0.26, 0.52, 0.58],
      [0.34, 0.18, 0.42, 0.46], [-0.52, 0.08, 0.36, 0.44],
    ];
    humps.forEach(([ox, oz, ow, oh], i) => {
      const g = new THREE.SphereGeometry(1, 18, 12);
      b.add(g, i % 2 ? mat : matB, new THREE.Matrix4().compose(
        V(cx + ox * wdt, oh * hgt - hgt * 0.58, cz + oz * wdt * 0.3),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, i * 0.7, 0)), V(ow * wdt, oh * hgt, wdt * 0.36)));
    });
    // pohon siluet tidak segaris di lereng depan punggungan
    const dark = M("ep37ridgeTree", "#3d5c3a");
    for (let i = 0; i < 14; i++) {
      const fx = cx + (Math.sin(i * 12.3 + cx) * 0.5 + (i / 13 - 0.5)) * wdt * 0.92;
      const fy = hgt * (0.16 + ((i * 37) % 5) * 0.075);
      const s = hgt * (0.1 + ((i * 23) % 4) * 0.025);
      const g = new THREE.SphereGeometry(s, 9, 7);
      b.add(g, dark, new THREE.Matrix4().compose(
        V(fx, fy, cz + wdt * 0.13 + Math.cos(i * 5.1) * wdt * 0.03),
        new THREE.Quaternion(), V(1.15, 0.95, 0.9)));
    }
  }
  /** laut berombak berperspektif: pita warna gradasi ke horizon +
   *  baris puncak ombak terputus-putus, jarak antar baris menyempit
   *  ke belakang (bukan dinding hijau datar / garis horizontal rata).
   *  Garis pantai miring dari (x0,z0) ke (x1,z1); laut di sisi -z/x+. */
  private sea(b: Batch, shore: (t: number) => [number, number], depth: number, dir: [number, number] = [0, -1], diag = false) {
    // BIRU ref6 (bukan hijau dinding): toska terang di garis air ->
    // biru dalam ke horizon, gradasi kedalaman terbaca dari kamera
    const bands = ["#63bcd2", "#3f97c0", "#2c7cae", "#22679c", "#1b568a", "#164a7c"];
    const N = bands.length;
    for (let i = 0; i < N; i++) {
      const t0 = i / N, t1 = (i + 1) / N;
      // pita mengikuti garis pantai, digeser menjauhi pantai sejauh depth
      const pts: [number, number][] = [];
      for (let k = 0; k <= 8; k++) { const [sx, sz] = shore(k / 8); pts.push([sx, sz]); }
      for (let k = 0; k < 8; k++) {
        const [ax, az] = pts[k], [bx, bz] = pts[k + 1];
        b.add(quad(
          V(ax + dir[0] * depth * t0, -0.08 - i * 0.012, az + dir[1] * depth * t0),
          V(bx + dir[0] * depth * t0, -0.08 - i * 0.012, bz + dir[1] * depth * t0),
          V(bx + dir[0] * depth * t1, -0.09 - i * 0.012, bz + dir[1] * depth * t1),
          V(ax + dir[0] * depth * t1, -0.09 - i * 0.012, az + dir[1] * depth * t1), 2, 1),
          M("ep37sea" + i, bands[i]));
      }
    }
    // puncak ombak: segmen pendek terputus, makin rapat+kecil ke horizon
    const crest = lam("ep37crest", () => ({ color: "#eafaf2", transparent: true, opacity: 0.55 }));
    const crest2 = lam("ep37crest2", () => ({ color: "#cdeee0", transparent: true, opacity: 0.38 }));
    for (let row = 0; row < 11; row++) {
      const t = Math.pow(row / 10, 1.55); // rapat di jauh, renggang di dekat
      const off = 0.7 + t * depth * 0.92;
      const segLen = 1.5 - t * 0.95;
      for (let k = 0; k < 9; k++) {
        const u = (k + ((row * 37) % 5) * 0.16) / 9;
        if (u > 1) continue;
        const [sx, sz] = shore(u);
        const g = new THREE.BoxGeometry(segLen * (0.7 + ((k * 29 + row) % 4) * 0.22), 0.025, 0.1 + (1 - t) * 0.08);
        b.add(g, row % 2 ? crest : crest2,
          new THREE.Matrix4().makeRotationY(0.16 * Math.sin(k * 2.1 + row * 1.7))
            .setPosition(sx + dir[0] * off + Math.sin(k * 7.7 + row) * 0.5, -0.045 - t * 0.05, sz + dir[1] * off));
      }
    }
    if (diag) {
      // garis arus/riak DIAGONAL memanjang menuju kamera (sumbu x
      // kotak diarahkan miring ke +z): permukaan terbaca bidang air
      // berperspektif, bukan dinding. Terang + palung gelap selang-
      // seling, makin pendek/rapat ke horizon.
      const arus = lam("ep37arus", () => ({ color: "#bfe6f2", transparent: true, opacity: 0.5 }));
      const palung = lam("ep37palung", () => ({ color: "#123f68", transparent: true, opacity: 0.35 }));
      for (let row = 0; row < 13; row++) {
        const t = Math.pow(row / 12, 1.5);
        const off = 0.9 + t * depth * 0.8;
        for (let k = 0; k < 8; k++) {
          const u = (k + ((row * 29) % 5) * 0.18) / 8;
          if (u > 1) continue;
          const [sx, sz] = shore(u);
          const len = (2.3 - t * 1.45) * (0.75 + ((k * 31 + row * 7) % 4) * 0.18);
          const yaw = 1.12 + Math.sin(k * 2.9 + row * 1.9) * 0.17; // miring konsisten ke kamera
          const g = new THREE.BoxGeometry(len, 0.022, 0.085 - t * 0.04);
          b.add(g, (k + row) % 3 === 2 ? palung : arus,
            new THREE.Matrix4().makeRotationY(yaw)
              .setPosition(sx + dir[0] * off + Math.cos(k * 6.1 + row * 2.3) * 0.7,
                -0.04 - t * 0.055, sz + dir[1] * off + Math.sin(k * 4.7 + row) * 0.35));
        }
      }
    }
  }
  /** bukit HUTAN rapat menjulang (ref6): massa lereng hijau tua +
   *  klaster tajuk asimetris rapat menutupi lereng depan (bukan
   *  bukit abu polos / gumpalan mulus), 3 lapis warna kedalaman. */
  private forestHill(b: Batch, cx: number, cz: number, wdt: number, hgt: number, base: string, seed: number) {
    const mat = M("ep37hill" + base, base);
    const humps: [number, number, number, number][] = [
      [-0.4, -0.1, 0.52, 0.66], [-0.13, -0.04, 0.64, 0.92], [0.17, -0.14, 0.6, 1],
      [0.45, 0, 0.5, 0.76], [-0.27, 0.16, 0.48, 0.54], [0.05, 0.2, 0.54, 0.62], [0.36, 0.14, 0.44, 0.5],
    ];
    humps.forEach(([ox, oz, ow, oh], i) => {
      const g = new THREE.SphereGeometry(1, 18, 12);
      b.add(g, mat, new THREE.Matrix4().compose(
        V(cx + ox * wdt, oh * hgt * 0.4 - hgt * 0.24, cz + oz * wdt * 0.3),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, i * 0.7 + seed, 0)), V(ow * wdt, oh * hgt * 0.62, wdt * 0.34)));
    });
    const greens = ["#2c5a30", "#386c36", "#46803e", "#578f46", "#234c2a", "#639a4e"];
    const rnd = (i: number, s: number) => { const v = Math.sin(i * 127.1 + s * 311.7 + seed * 74.7) * 43758.5453; return v - Math.floor(v); };
    for (let i = 0; i < 110; i++) {
      const fx = (rnd(i, 1) - 0.5) * 1.86; // -0,93..0,93 relatif setengah lebar
      const profile = Math.max(0.06, 1 - fx * fx * 0.92);
      const fy = hgt * 0.74 * profile * (0.12 + rnd(i, 2) * 0.92);
      const r = (0.5 + rnd(i, 3) * 0.75) * (0.55 + hgt * 0.045);
      const g = new THREE.SphereGeometry(r, 9, 7);
      b.add(g, M("ep37canopy" + (i % 6), greens[i % 6]),
        new THREE.Matrix4().compose(
          V(cx + fx * wdt * 0.5, fy, cz + wdt * 0.16 - fy * 0.32 + (rnd(i, 4) - 0.5) * 1.6),
          new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rnd(i, 5) * 3, 0.15 * (rnd(i, 6) - 0.5))),
          V(1.3, 0.88, 0.95)));
    }
    // siluet tajuk di punggungan atas: garis langit tidak mulus
    for (let i = 0; i < 16; i++) {
      const fx = -0.88 + (i / 15) * 1.76 + (rnd(i, 7) - 0.5) * 0.08;
      const profile = Math.max(0.08, 1 - fx * fx * 0.92);
      const r = 0.55 + rnd(i, 8) * 0.6;
      const g = new THREE.SphereGeometry(r, 9, 7);
      b.add(g, M("ep37canopy" + (i % 6), greens[(i + 2) % 6]),
        new THREE.Matrix4().compose(
          V(cx + fx * wdt * 0.5, hgt * 0.76 * profile + r * 0.3, cz + wdt * 0.05 - hgt * 0.16 * profile),
          new THREE.Quaternion(), V(1.35, 0.9, 0.95)));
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

  /** pagar tembok rendah putih (ref1: pagar tembok, bukan pagar kayu) */
  private pagarTembok(b: Batch, x0: number, z0: number, x1: number, z1: number, h = 0.55) {
    const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(len / 0.55));
    const wall = MT("ep37pagarTembok", plasterTex("ep37pagarP", "#f0ece0"));
    const cap = M("ep37pagarCap", "#9a9a92");
    for (let i = 0; i < n; i++) {
      const ax = x0 + ((x1 - x0) * i) / n, az = z0 + ((z1 - z0) * i) / n;
      const bx = x0 + ((x1 - x0) * (i + 1)) / n, bz = z0 + ((z1 - z0) * (i + 1)) / n;
      const mx = (ax + bx) / 2, mz = (az + bz) / 2, seg = Math.hypot(bx - ax, bz - az);
      const yaw = Math.atan2(bx - ax, bz - az);
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0));
      b.add(new THREE.BoxGeometry(0.16, h, seg + 0.04), wall,
        new THREE.Matrix4().compose(V(mx, h / 2, mz), q, V(1, 1, 1)));
      b.add(new THREE.BoxGeometry(0.24, 0.09, seg + 0.06), cap,
        new THREE.Matrix4().compose(V(mx, h + 0.045, mz), q, V(1, 1, 1)));
    }
    for (const t of [0, 0.5, 1]) {
      const px = x0 + (x1 - x0) * t, pz = z0 + (z1 - z0) * t;
      box(b, wall, px - 0.13, 0, pz - 0.13, px + 0.13, h + 0.22, pz + 0.13);
      box(b, cap, px - 0.17, h + 0.22, pz - 0.17, px + 0.17, h + 0.31, pz + 0.17);
    }
  }
  /** pohon pisang (ref1 di sela rumah): batang hijau + daun lebar menjuntai */
  private pisang(b: Batch, x: number, z: number, s = 1) {
    const trunk = M("ep37pisangBatang", "#6d9a4e");
    this.limb(b, trunk, x, -0.05, z, x + 0.12 * s, 1.7 * s, z, 0.13 * s);
    this.limb(b, trunk, x + 0.3 * s, -0.05, z + 0.22 * s, x + 0.42 * s, 1.15 * s, z + 0.22 * s, 0.09 * s);
    const cols = ["#4f9a3e", "#63b04a", "#3f8a38"];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + x * 1.3, top = i % 2 ? 1.7 : 1.85;
      const tx = x + 0.12 * s, tz = z;
      const ex = tx + Math.cos(a) * 1.45 * s, ez = tz + Math.sin(a) * 1.1 * s;
      const ey = (top - 0.55 - (i % 3) * 0.14) * s;
      const m = lam("ep37pisangDaun" + (i % 3), () => ({ color: cols[i % 3], side: THREE.DoubleSide }));
      const pxv = -Math.sin(a) * 0.3 * s, pzv = Math.cos(a) * 0.3 * s;
      b.add(tri(V(tx, top * s, tz), V(tx + Math.cos(a) * 0.7 * s + pxv, (top + 0.34) * s, tz + Math.sin(a) * 0.55 * s + pzv),
        V(ex, ey, ez)), m);
      b.add(tri(V(tx, top * s, tz), V(ex, ey, ez),
        V(tx + Math.cos(a) * 0.7 * s - pxv, (top + 0.3) * s, tz + Math.sin(a) * 0.55 * s - pzv)), m);
      this.limb(b, M("ep37pisangRib", "#7ab85c"), tx, top * s, tz, ex, ey + 0.03, ez, 0.025 * s);
    }
    this.shadowBlob(b, x + 0.3 * s, 0.03, z + 0.2 * s, 0.95 * s, 0.7 * s);
  }
  private groundKampung(b: Batch, pave = false, fg = true) {
    // tanah dasar kampung: hijau kusam rapat (bukan karpet krem);
    // halaman/jalan di atasnya beton abu-abu bernat (ref1)
    b.add(quad(V(-40, -0.06, 15), V(40, -0.06, 15), V(40, -0.06, -30), V(-40, -0.06, -30), 13, 7),
      lam("ep37kampungGrass", () => ({ map: leafTex(), color: "#5f7a4c" })));
    if (pave) b.add(quad(V(-13, 0.0, 6.2), V(13, 0.0, 6.2), V(13, 0.0, -6.5), V(-13, 0.0, -6.5), 7, 4),
      MT("ep37halamanBeton", betonTex()));
    // bukit 3 lapis kedalaman: jauh pucat-tinggi, tengah, dekat gelap-
    // rendah bergeser — bukan satu bidang datar di horizon
    this.ridge(b, 6, -58, 52, 12, "#7d9a86");
    this.ridge(b, -14, -47, 40, 9, "#64805e");
    this.ridge(b, 12, -39, 32, 6.2, "#557252");
    this.ridge(b, -18, -33, 26, 4.6, "#4d6c4a");
    if (pave) {
      // petak rumput kecil di tepi halaman beton (bukan karpet pasir)
      for (const [gx, gz, gw] of [[-6.5, 4.6, 2.2], [6.8, 4.2, 2.0], [-5.6, 0.4, 1.7], [6.0, 0.0, 1.8]] as const)
        b.add(quad(V(gx - gw, 0.015, gz + 0.9), V(gx + gw, 0.015, gz + 0.9), V(gx + gw * 0.8, 0.015, gz - 0.9), V(gx - gw * 0.8, 0.015, gz - 0.9), 2, 1),
          lam("ep37kampungGrass", () => ({ map: leafTex(), color: "#5f7a4c" })));
      if (fg) {
      // foreground tipis di tepi frame saja: pagar TEMBOK rendah
      // diagonal + pisang/semak sudut; tengah foreground = beton
      this.pagarTembok(b, -3.2, 7.4, -2.45, 5.6, 0.5);
      this.pagarTembok(b, 3.3, 7.5, 2.55, 5.7, 0.5);
      this.pisang(b, -3.15, 6.4, 0.95);
      this.pisang(b, 3.35, 6.2, 0.88);
      this.bush(b, -3.35, 0, 4.6, 0.8);
      this.bush(b, 3.45, 0, 4.4, 0.76);
      }
    }
    // hutan belakang kampung 3 lapis: posisi/skala/z TIDAK segaris
    // sama tinggi (jitter deterministik + selang-seling ukuran)
    const rows: [number, number, number][] = [[-11.5, 1.25, 11], [-16.5, 1.6, 9], [-23, 2.05, 8]];
    rows.forEach(([rz, base, n], r) => {
      for (let i = 0; i < n; i++) {
        const x = -((n - 1) * 4.3) / 2 + i * 4.3 + Math.sin(i * 7.9 + r * 3.7) * 1.7;
        const z = rz + Math.cos(i * 5.3 + r * 2.1) * 2.1;
        const sc = base * (0.74 + ((i * 41 + r * 13) % 7) * 0.11);
        this.tree(b, x, z, sc);
      }
    });
    // pohon tengah-samping pengisi celah antara aksi dan hutan jauh
    this.tree(b, -6.9, -6.5, 1.18); this.tree(b, 7.4, -7.8, 1.3);
    this.tree(b, -8.6, -2.5, 1.02); this.tree(b, 9.0, -3.4, 1.1);
  }
  private interior(b: Batch, wallCol: string, floorCol: string, winCol: [string, string]) {
    // lantai papan + garis papan membujur ke latar (perspektif lantai)
    b.add(quad(V(-8, -0.04, 12), V(8, -0.04, 12), V(8, -0.04, -0.6), V(-8, -0.04, -0.6), 6, 5),
      MT("ep37floor" + floorCol, plankTex("ep37floorT" + floorCol, floorCol)));
    const seam = M("ep37floorSeam", "#5d4630");
    for (let i = -4; i <= 4; i++) box(b, seam, i * 0.92 - 0.025, -0.02, -0.4, i * 0.92 + 0.025, 0.005, 9.5);
    // dinding belakang + lis vertikal + skirting
    box(b, MT("ep37wallPlaster", plasterTex("ep37wallP", "#f2ecdc")), -4.1, 0, -0.6, 4.1, 5.6, 0.1);
    for (let i = -3; i <= 3; i++)
      box(b, M("ep37frame", "#6a5a44"), i * 1.18 - 0.05, 0, 0.1, i * 1.18 + 0.05, 5.6, 0.17);
    box(b, M("ep37frame", "#4a4238"), -4.1, 0, 0.1, 4.1, 0.28, 0.19);
    // dinding samping kiri+kanan MENUJU kamera (x +-3,95: masuk frame
    // miring, ruangan terbaca bervolume bukan satu dinding datar)
    for (const s of [-1, 1]) {
      box(b, MT("ep37wallPlaster", plasterTex("ep37wallP", "#f2ecdc")),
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
  private rumahNegeri(b: Batch, x: number, z: number, s: number, wallCol: string, _roofCol: string, flip = 1) {
    const wood = M("ep37wood", "#6e4f36");
    // ref1/ref4: tembok PUTIH/pucat plaster (plank kayu coklat DIHAPUS),
    // atap seng MERAH atau BIRU — dipilih deterministik dari posisi,
    // warna lama pemanggil hanya jadi benih variasi.
    const seed = Math.abs(Math.round(x * 7 + z * 13 + wallCol.length));
    const pale = ["#f4f0e4", "#eef0e6", "#e6edf2", "#f2e9d8", "#e9f0e2"][seed % 5];
    const seng = seed % 2 ? "#2e5f9e" : "#a83a2c";
    const wallM = MT("ep37dindingPlaster" + pale, plasterTex("ep37dindingP" + pale, pale));
    box(b, wallM, x - 2.3 * s, 0.35 * s, z - 1.7 * s, x + 2.3 * s, 3.1 * s, z + 1.55 * s);
    box(b, M("ep37pondasi", "#8d8d86"), x - 2.45 * s, 0, z - 1.85 * s, x + 2.45 * s, 0.38 * s, z + 1.7 * s);
    // lis aksen warna seng di bawah atap + sudut tembok
    box(b, M("ep37lisSeng" + seng, seng), x - 2.34 * s, 2.86 * s, z + 1.5 * s, x + 2.34 * s, 3.02 * s, z + 1.62 * s);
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
    // serambi depan BETON: lantai + tiang tembok putih + balustrade
    // tembok rendah + tangga beton (bukan papan kayu panggung)
    box(b, MT("ep37lantaiBeton", betonTex("ep37betonSerambi", "#9a9a92")),
      x - 2.3 * s, 0.32 * s, z + 1.55 * s, x + 2.3 * s, 0.48 * s, z + 2.6 * s);
    for (const px of [-2.15, -0.72, 0.72, 2.15])
      box(b, wallM, x + (px - 0.1) * s, 0.48 * s, z + 2.4 * s, x + (px + 0.1) * s, 2.85 * s, z + 2.6 * s);
    box(b, wallM, x - 2.3 * s, 0.48 * s, z + 2.44 * s, x - 0.55 * s, 1.02 * s, z + 2.58 * s);
    box(b, wallM, x + 0.55 * s, 0.48 * s, z + 2.44 * s, x + 2.3 * s, 1.02 * s, z + 2.58 * s);
    for (let i = 0; i < 3; i++)
      box(b, M("ep37tanggaBeton", "#9a9a92"), x - 0.5 * s, (0.08 + i * 0.13) * s, z + (3.15 - i * 0.2) * s, x + 0.5 * s, (0.2 + i * 0.13) * s, z + (3.38 - i * 0.2) * s);
    // atap pelana SENG gelombang merah/biru + segitiga ujung plaster
    const roof = lam("ep37atapSeng" + seng, () => ({ map: sengTex("ep37sengT" + seng, seng), side: THREE.DoubleSide }));
    const ry = 3.1 * s, rh = 1.55 * s;
    b.add(quad(V(x - 2.75 * s, ry, z + 2.95 * s), V(x + 2.75 * s, ry, z + 2.95 * s), V(x + 2.75 * s, ry + rh, z + 0.15 * s), V(x - 2.75 * s, ry + rh, z + 0.15 * s), 5, 1.6), roof);
    b.add(quad(V(x + 2.75 * s, ry, z - 2.1 * s), V(x - 2.75 * s, ry, z - 2.1 * s), V(x - 2.75 * s, ry + rh, z + 0.15 * s), V(x + 2.75 * s, ry + rh, z + 0.15 * s), 5, 1.6), roof);
    for (const sd of [-1, 1])
      b.add(tri(V(x + sd * 2.3 * s, ry, z - 1.7 * s), V(x + sd * 2.3 * s, ry, z + 1.55 * s), V(x + sd * 2.3 * s, ry + rh, z + 0.15 * s)), wallM);
    box(b, M("ep37bubunganSeng" + seng, seng), x - 2.8 * s, ry + rh - 0.07 * s, z + 0.02 * s, x + 2.8 * s, ry + rh + 0.09 * s, z + 0.28 * s);
    box(b, M("ep37lisplangPutih", "#e8e4d8"), x - 2.8 * s, ry - 0.12 * s, z + 2.9 * s, x + 2.8 * s, ry - 0.01 * s, z + 3.02 * s);
    // pagar tembok rendah halaman depan (celah gerbang di tengah)
    // + pisang di sudut halaman — penanda ref1
    this.pagarTembok(b, x - 2.55 * s, z + 3.55 * s, x - 0.62 * s, z + 3.55 * s, 0.52 * s);
    this.pagarTembok(b, x + 0.62 * s, z + 3.55 * s, x + 2.55 * s, z + 3.55 * s, 0.52 * s);
    this.pisang(b, x + flip * 2.85 * s, z + 2.5 * s, 0.92 * s);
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
  /** TALI ROTAN v3 (Rangga 23 Des: "rotan ngawur", bukan pipa):
   *  anyaman 500 urat asli = bundel BANYAK utas tipis longitudinal
   *  (30 urat geometri mengelilingi inti bertekstur ~46 urat),
   *  diameter total 2r r 0,07-0,09. Pengikat = PELATING heliks
   *  diagonal melilit bundel di titik jarang tak beraturan —
   *  DILARANG cincin torus tegak lurus berkala (terbaca ruas bambu)
   *  dan pola silang X teratur (terbaca tikar/pipa bersegmen).
   *  Path = polyline titik [x,y,z] dari dekat kamera ke jauh. */
  private taliRotanPath(b: Batch, pts: [number, number, number][], r = 0.085, shadow = true, tail = false, green = false) {
    // batang rotan COKLAT di jalan; green=true khusus garis bundel
    // masuk laut (ref6: urat segar kehijauan terbaca garis hijau
    // panjang di air biru — bukan ruas bambu, tanpa segmen)
    const strandCols = green
      ? ["#5d8a3c", "#6f9a44", "#4c7834", "#82a84e"]
      : ["#8a623c", "#a67c4a", "#75522f", "#b98f56"];
    // panjang kumulatif + sampler titik di jarak d
    const cum = [0];
    for (let i = 1; i < pts.length; i++)
      cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]));
    const total = cum[cum.length - 1];
    const at = (d: number): [number, number, number] => {
      let i = 1; while (i < cum.length - 1 && cum[i] < d) i++;
      const t = (d - cum[i - 1]) / Math.max(0.001, cum[i] - cum[i - 1]);
      return [0, 1, 2].map((k) => pts[i - 1][k] + (pts[i][k] - pts[i - 1][k]) * t) as [number, number, number];
    };
    // basis tegak lurus arah tali: urat mengelilingi sumbu tali apa pun
    // arahnya (z = jalan memanjang, x = tarik tambang melintang)
    const ring = (d: number, a: number, rr: number): [number, number, number] => {
      const c = at(Math.min(d, total)), c2 = at(Math.min(total, d + 0.05));
      let tx = c2[0] - c[0], ty = c2[1] - c[1], tz = c2[2] - c[2];
      const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
      let ux = -tz, uz = tx; const ul = Math.hypot(ux, uz);
      if (ul < 0.01) { ux = 1; uz = 0; } else { ux /= ul; uz /= ul; }
      const vx = -ty * uz, vy = tz * ux - tx * uz, vz = ty * ux;
      return [c[0] + (ux * Math.cos(a) + vx * Math.sin(a)) * rr,
              c[1] + vy * Math.sin(a) * rr,
              c[2] + (uz * Math.cos(a) + vz * Math.sin(a)) * rr];
    };
    // inti bertekstur urat longitudinal (jarak jauh tetap terbaca serat)
    const core = green
      ? M("ep37rotanHijauInti", "#44682e")
      : MT("ep37rotanUrat" + Math.round(total), rotanTex("ep37rotanUratT" + Math.round(total), Math.max(2, Math.round(total / 1.4))));
    for (let i = 1; i < pts.length; i++)
      this.limb(b, core, pts[i - 1][0], pts[i - 1][1], pts[i - 1][2], pts[i][0], pts[i][1], pts[i][2], r * 0.72);
    // 30 urat longitudinal tipis mengelilingi inti, gelombang radial
    // + putaran pelan tak seragam (utas saling menyelip, bukan pipa
    // lurus kaku); detail penuh 26 m pertama, sesudahnya tekstur inti
    const detail = Math.min(total, 24), step = 1.5, NU = 20;
    for (let k = 0; k < NU; k++) {
      const mat = M((green ? "ep37uratHijau" : "ep37uratLong") + (k % 4), strandCols[k % 4]);
      const a0 = (k / NU) * Math.PI * 2 + (k % 3) * 0.05;
      const twist = 0.05 + (k % 5) * 0.012; // tiap urat berpilin beda laju
      let prev: [number, number, number] | null = null;
      for (let d = 0; d <= detail + 0.001; d += step) {
        const a = a0 + d * twist + Math.sin(d * 0.55 + k * 1.7) * 0.1;
        const rr = r * (0.88 + Math.sin(d * 0.9 + k * 2.3) * 0.08);
        const p = ring(d, a, rr);
        if (prev) this.limb(b, mat, prev[0], prev[1], prev[2], p[0], p[1], p[2], r * (0.13 + (k % 3) * 0.02));
        prev = p;
      }
    }
    // PELATING: utas pengikat melilit HELIKS diagonal mengelilingi
    // bundel (2-3 putaran miring per titik, arah+jarak tak beraturan).
    // Bukan cincin tegak lurus — cincin = ruas bambu di mata penonton.
    // ikatan SERAT TERANG tiap 1-2 m (ref1), heliks miring bukan cincin
    const lash = M("ep37ikatSerat", "#e4d9ae"), lash2 = M("ep37ikatSerat2", "#cfc294");
    let d = 0.9, n = 0;
    while (d < total - 0.4) {
      const turns = 2 + (n % 2), span = 0.3 + (n % 3) * 0.08, ph = n * 2.39;
      let prev: [number, number, number] | null = null;
      for (let sIdx = 0; sIdx <= 14; sIdx++) {
        const dd = d + (sIdx / 14) * span;
        const a = ph + (sIdx / 14) * turns * Math.PI * 2;
        const p = ring(dd, a, r * 1.04);
        if (prev) this.limb(b, n % 2 ? lash : lash2, prev[0], prev[1], prev[2], p[0], p[1], p[2], r * 0.2);
        prev = p;
      }
      d += 1.45 + ((n * 53) % 5) * 0.13; n++;
    }
    // ujung dekat: tutup ujung bertekstur urat (tutup silinder polos =
    // lingkaran hitam pipa berongga) + ekor urat tipis menyebar
    // menjuntai. DILARANG bola simpul abu + kaki splay (terbaca laba2).
    const [ex, ey, ez] = pts[0];
    const [fx, fy, fz] = at(Math.min(total, 0.5));
    const dirE = V(ex - fx, ey - fy, ez - fz).normalize();
    const cap = new THREE.SphereGeometry(r * 0.82, 12, 9);
    b.add(cap, core, new THREE.Matrix4().compose(
      V(ex + dirE.x * r * 0.3, ey + dirE.y * r * 0.3, ez + dirE.z * r * 0.3),
      new THREE.Quaternion(), V(1, 1, 1)));
    for (let k = 0; tail && k < 14; k++) { // ekor splay hanya bila diminta (CU anyam)
      const a = (k / 18) * Math.PI * 2 + (k % 3) * 0.11;
      const sx = ex + Math.cos(a) * r * 0.72, sy = ey + Math.sin(a) * r * 0.72;
      const len = r * (2.6 + (k % 4) * 0.9);
      this.limb(b, M((green ? "ep37uratHijau" : "ep37uratLong") + (k % 4), strandCols[k % 4]), sx, sy, ez,
        sx + dirE.x * len + Math.cos(a) * r * 0.9,
        Math.max(0.04, sy + dirE.y * len - len * 0.38),
        ez + dirE.z * len + Math.sin(a) * r * 0.4, r * 0.1);
    }
    if (shadow) this.shadowBlob(b, (pts[0][0] + pts[pts.length - 1][0]) / 2 + 0.15, 0.035,
      (pts[0][2] + pts[pts.length - 1][2]) / 2,
      Math.max(r * 1.7, Math.abs(pts[pts.length - 1][0] - pts[0][0]) / 2),
      Math.max(r * 1.7, Math.abs(pts[pts.length - 1][2] - pts[0][2]) / 2));
  }
  /** 4-5 BUNDEL sejajar berkelok (ref1) mengikuti garis tengah center,
   *  digeser lateral lat=[dx,dz]; ujung awal menyatu (converge),
   *  tiap bundel bergelombang fase beda, diameter setebal betis-paha. */
  private bundelSet(b: Batch, center: [number, number, number][], lat: [number, number],
    spread: number, n = 5, r = 0.08, converge = true, green = false) {
    for (let k = 0; k < n; k++) {
      const off = n === 1 ? 0 : -spread + (2 * spread * k) / (n - 1);
      const phase = k * 1.93;
      const pts = center.map(([cx, cy, cz], i): [number, number, number] => {
        const env = converge ? (i === 0 ? 0.16 : i === 1 ? 0.68 : 1) : 1;
        const wave = Math.sin(i * 1.55 + phase) * 0.085 * env;
        return [cx + lat[0] * (off * env + wave), cy + Math.abs(Math.sin(i * 1.3 + phase)) * 0.018,
          cz + lat[1] * (off * env + wave)];
      });
      this.taliRotanPath(b, pts, r * (0.92 + (k % 3) * 0.07), false, false, green);
    }
    if (converge) { // lengkung penyatu melingkar di ujung foreground
      const [cx, cy, cz] = center[0];
      const arc: [number, number, number][] = [];
      for (let i = 0; i <= 6; i++) {
        const a = (i / 6 - 0.5) * Math.PI;
        arc.push([cx + lat[0] * Math.sin(a) * spread * 0.55 - lat[1] * (1 - Math.cos(a)) * 0.42,
          cy + 0.01, cz + lat[1] * Math.sin(a) * spread * 0.55 + lat[0] * (1 - Math.cos(a)) * 0.42]);
      }
      this.taliRotanPath(b, arc, r * 0.95, false, false, green);
    }
  }
  /** bundel di permukaan jalan menuju titik hilang (z0 dekat -> z1 jauh) */
  private bundelJalan(b: Batch, z0: number, z1: number, y = 0.11, spread = 1.05, n = 5, r = 0.08) {
    const center: [number, number, number][] = [];
    const N = 16;
    for (let i = 0; i <= N; i++) {
      const t = Math.pow(i / N, 1.35);
      center.push([Math.sin(t * 9.0) * 0.14, y, z0 + (z1 - z0) * t]);
    }
    this.bundelSet(b, center, [1, 0], spread, n, r);
    this.shadowBlob(b, 0.18, 0.035, (z0 + Math.max(z1, z0 - 18)) / 2, spread + 0.35, Math.min(9, Math.abs(z1 - z0) / 2));
  }
  /** bundel menegang melintang saat tarik (ketinggian genggaman) */
  private bundelTarik(b: Batch, x0: number, x1: number, y: number, zc: number, spread = 0.62, n = 5, r = 0.078) {
    const center: [number, number, number][] = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      center.push([x0 + (x1 - x0) * t, y - Math.sin(t * Math.PI) * 0.035, zc + Math.sin(t * 7.0) * 0.05]);
    }
    this.bundelSet(b, center, [0, 1], spread, n, r, false);
  }
  /** jalan utama negeri: aspal/tanah memanjang ke belakang, rumah
   *  dua sisi berderet menyempit perspektif, kelapa, lampu jalan,
   *  tali rotan di tengah + kayu penanda. cu=true: tali diagonal
   *  besar foreground untuk CU tangan/anyaman. */
  private buildJalanTali(cu: boolean) {
    const b = new Batch();
    this.groundKampung(b);
    // jalan BETON/aspal abu-abu sempit ke titik hilang (ref1/ref4)
    b.add(quad(V(-2.6, 0.02, 13), V(2.6, 0.02, 13), V(2.6, 0.02, -72), V(-2.6, 0.02, -72), 3, 16),
      MT("ep37jalanBeton", betonTex("ep37betonJalan", "#7e7e7a")));
    for (const s of [-1, 1]) {
      // trotoar/bahu beton sempit (bukan bahu pasir krem)
      b.add(quad(V(s * 2.6, 0.045, 13), V(s * 3.15, 0.045, 13), V(s * 3.15, 0.045, -72), V(s * 2.6, 0.045, -72), 1, 16),
        MT("ep37trotoar", betonTex("ep37betonTrotoar", "#9c9c94")));
      box(b, M("ep37garisTepi", "#d8d8cc"), s * 2.42 - 0.05, 0.03, -70, s * 2.42 + 0.05, 0.05, 12);
    }
    // rumah berderet dua sisi MASUK frame vertikal (x +-4, bukan
    // +-6,5 yang tak pernah terlihat): dekat besar di tepi, jauh
    // menyempit perspektif; posisi/skala tidak simetris segaris
    const walls = ["#e2d4ae", "#b8c4a8", "#d8b88a", "#c9a8a0", "#a8bcc9"];
    const roofs = ["#8a4a3a", "#5d6a72", "#7a4a3a", "#6b543a", "#93503c"];
    const houseAt: [number, number, number][] = [
      [-4.35, 0.6, 0.88], [4.55, -2.9, 0.84], [-4.7, -6.8, 0.8], [4.9, -10.4, 0.76],
      [-5.1, -14.6, 0.72], [5.3, -18.4, 0.68], [-5.5, -22.8, 0.64], [5.7, -27, 0.6],
    ];
    houseAt.forEach(([hx, hz, sc], i) => this.rumahNegeri(b, hx, hz, sc, walls[i % 5], roofs[(i * 2) % 5], hx < 0 ? -1 : 1));
    // kelapa tepi jalan bervariasi (selang-seling sisi/jarak/lean,
    // bukan pasangan segaris sama tinggi)
    const kelapaAt: [number, number, number, number][] = [
      [-3.15, 4.6, 1.02, 0.55], [3.3, 2.2, 0.9, -0.42], [-3.45, -1.8, 1.12, 0.38],
      [3.55, -5.6, 0.98, -0.58], [-3.7, -9.4, 0.88, 0.5], [3.8, -13.2, 1.05, -0.36],
      [-3.95, -17.5, 0.94, 0.44], [4.05, -21.5, 0.86, -0.5],
    ];
    kelapaAt.forEach(([kx, kz, ks, kl]) => this.kelapa(b, kx, kz, ks, kl));
    // pisang di sela rumah tepi jalan (ref1), selang-seling sisi
    for (const [px, pz, ps] of [[-3.25, 1.6, 1.0], [3.35, -1.4, 0.92], [-3.5, -5.2, 1.05], [3.6, -8.6, 0.95], [-3.75, -12.4, 0.9], [3.85, -16.2, 1.0]] as const)
      this.pisang(b, px, pz, ps);
    // tiang lampu jalan dua sisi masuk frame (beat malam menyala)
    for (let i = 0; i < 4; i++) for (const sd of [-1, 1]) {
      const lx = sd * (2.82 + i * 0.12), lz = 5.2 - i * 9.5 + (sd > 0 ? -3.4 : 0);
      box(b, M("ep37tiangLampu", "#4a4238"), lx - 0.055, 0, lz - 0.055, lx + 0.055, 3.3, lz + 0.055);
      this.limb(b, M("ep37tiangLampu", "#4a4238"), lx, 3.3, lz, lx - sd * 0.8, 3.52, lz, 0.042);
      const bulb = new THREE.SphereGeometry(0.16, 12, 10);
      b.add(bulb, lam("ep37lampuM", () => ({ color: "#ffd98a", emissive: "#ffbe4a", emissiveIntensity: 1.7 })),
        new THREE.Matrix4().makeTranslation(lx - sd * 0.85, 3.42, lz));
    }
    // foreground hanya tepi frame: pisang + pagar tembok sudut;
    // tengah foreground = beton + bundel menyatu (tanpa stik/batu lepas)
    this.pisang(b, -4.35, 6.6, 0.8);
    this.pisang(b, 4.45, 6.9, 0.76);
    this.pagarTembok(b, -3.05, 7.1, -2.8, 5.4, 0.5);
    this.pagarTembok(b, 3.15, 7.2, 2.9, 5.6, 0.5);
    // 4-5 BUNDEL coklat berkelok sejajar DI PERMUKAAN jalan beton
    // menuju titik hilang, menyatu melingkar di foreground (ref1)
    if (cu) this.bundelJalan(b, 4.5, -34, 0.11, 0.82, 5, 0.082);
    else this.bundelJalan(b, 5.6, -68, 0.11, 1.08, 5, 0.082);
    // kayu besar penanda tengah: balok kayu utuh meruncing + palang
    // pendek + pangkal batu; tali MELILIT kayu di y tali (ikatan
    // terlihat menyambung tali-kayu, bukan tiang T lepas)
    const wood = M("ep37kayuPenanda", "#5d4630");
    const kz = cu ? 1.79 : -4.2;
    const post = new THREE.CylinderGeometry(0.19, 0.27, cu ? 1.95 : 2.1, 10);
    b.add(post, wood, new THREE.Matrix4().makeTranslation(0, (cu ? 1.95 : 2.1) / 2, kz));
    box(b, M("ep37kayuPenanda2", "#6e543a"), -0.42, cu ? 1.58 : 1.72, kz - 0.09, 0.42, cu ? 1.74 : 1.88, kz + 0.09);
    this.rock(b, -0.42, 0, kz + 0.3, 0.34);
    this.rock(b, 0.45, 0, kz - 0.25, 0.3);
    for (let i = 0; i < 5; i++) {
      const t = new THREE.TorusGeometry(0.27 - i * 0.012, 0.042, 7, 16);
      b.add(t, M("ep37lilitan", "#4e3820"),
        new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, 0.6 + i * 0.11, kz));
    }
    // ikatan serat terang bundel<->kayu di permukaan jalan (y=0,11)
    for (const dz of [-0.4, 0.4]) for (const dx of [-0.55, 0, 0.55]) {
      const t = new THREE.TorusGeometry(0.105, 0.032, 6, 14);
      b.add(t, M("ep37ikatSerat", "#e4d9ae"), new THREE.Matrix4().setPosition(dx, 0.12, kz + dz));
      this.limb(b, M("ep37ikatSerat", "#e4d9ae"), dx, 0.12, kz + dz, 0, 0.3, kz, 0.03);
    }
    this.shadowBlob(b, 0.32, 0.04, kz + 0.2, 0.8, 0.62);
    b.build(cu ? this.sets.jalancu : this.sets.jalan);
    this.clouds(cu ? this.sets.jalancu : this.sets.jalan);
  }
  /** TARIK TAMBANG model asli (Rangga 23 Des: "modelny kyk tarik
   *  tambang knp jd aneh"): kamera menyamping ke jalan utama, tali
   *  rotan MELINTANG frame sumbu-x, kubu kiri vs kanan di dua ujung
   *  kayu penanda tengah, rumah negeri berderet di belakang, garis
   *  tengah di jalan. Bukan kubu di sisi tali yang memanjang. */
  private buildTarik() {
    const b = new Batch();
    this.groundKampung(b);
    // badan jalan melintang + garis tepi dua sisi + garis tengah kubu
    b.add(quad(V(-18, 0.02, 12.5), V(18, 0.02, 12.5), V(18, 0.02, 1.4), V(-18, 0.02, 1.4), 14, 3),
      MT("ep37jalanBeton", betonTex("ep37betonJalan", "#7e7e7a")));
    for (const zz of [1.62, 11.8])
      box(b, M("ep37garisTepi", "#e8e2cc"), -18, 0.03, zz - 0.06, 18, 0.055, zz + 0.06);
    box(b, M("ep37garisTengah", "#d8d0b8"), -0.04, 0.035, 1.5, 0.04, 0.055, 11.9);
    // rumah negeri berderet belakang jalan (muka+sisi+atap, skala beda)
    const walls = ["#e2d4ae", "#b8c4a8", "#d8b88a", "#c9a8a0", "#a8bcc9"];
    const roofs = ["#8a4a3a", "#5d6a72", "#7a4a3a", "#6b543a", "#93503c"];
    const houseAt: [number, number, number][] = [
      [-6.4, -3.4, 0.9], [-3.6, -4.4, 0.84], [-0.7, -3.8, 0.88],
      [2.2, -4.6, 0.82], [5.1, -3.6, 0.9], [7.9, -4.8, 0.8],
    ];
    houseAt.forEach(([hx, hz, sc], i) => this.rumahNegeri(b, hx, hz, sc, walls[i % 5], roofs[(i * 2) % 5], hx < 0 ? -1 : 1));
    for (const [kx, kz, ks, kl] of [[-6.6, -2.2, 0.95, 0.5], [6.4, -2.4, 0.9, -0.45], [-8.6, -3.4, 1.0, 0.38], [8.4, -3.8, 0.98, -0.52]] as const)
      this.kelapa(b, kx, kz, ks, kl);
    this.tree(b, -2.6, -3.2, 0.95); this.tree(b, 3.8, -3.5, 0.9);
    for (const [px, pz] of [[-3.4, 0.6], [3.5, 0.5], [-6.0, 0.4], [6.2, 0.3]] as const)
      this.pisang(b, px, pz, 0.95);
    // pagar tembok foreground sudut (framing, bukan menutup kubu)
    this.pagarTembok(b, -3.5, 7.5, -2.6, 6.7, 0.5);
    this.pagarTembok(b, 3.5, 7.5, 2.6, 6.7, 0.5);
    // 5 BUNDEL hijau menegang melintang setinggi genggaman
    // pinggang-lutut penarik (ref4), sejajar berkelok ringan
    this.bundelTarik(b, -10, 10, 0.66, 3.6, 0.62, 5, 0.078);
    // kayu besar penanda tengah: tiang di belakang tali + palang +
    // lilitan rotan menyambung tali<->kayu persis di titik tengah
    const wood = M("ep37kayuPenanda", "#5d4630");
    const post = new THREE.CylinderGeometry(0.11, 0.17, 1.55, 10);
    b.add(post, wood, new THREE.Matrix4().makeTranslation(0, 0.775, 3.95));
    this.rock(b, -0.34, 0, 4.28, 0.2); this.rock(b, 0.36, 0, 4.22, 0.18);
    for (let i = 0; i < 4; i++) {
      const t = new THREE.TorusGeometry(0.17 - i * 0.01, 0.032, 7, 16);
      b.add(t, M("ep37lilitan", "#4e3820"),
        new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, 0.5 + i * 0.1, 3.95));
    }
    for (const dx of [-0.32, 0.32]) for (const dz of [3.05, 3.6, 4.15]) {
      const t = new THREE.TorusGeometry(0.105, 0.032, 6, 14);
      b.add(t, M("ep37ikatSerat", "#e4d9ae"),
        new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(dx, 0.66, dz));
      this.limb(b, M("ep37ikatSerat", "#e4d9ae"), dx, 0.66, dz, 0, 0.64, 3.93, 0.03);
    }
    this.shadowBlob(b, 0.3, 0.04, 3.9, 0.75, 0.6);
    b.build(this.sets.tarik); this.clouds(this.sets.tarik);
  }
  /** negeri pesisir: rumah + pantai/laut di sisi + gunung latar */
  private buildNegeri() {
    const b = new Batch();
    this.groundKampung(b, true);
    this.rumahNegeri(b, -3.5, -2.8, 0.92, "#e2d4ae", "#8a4a3a", -1);
    this.rumahNegeri(b, -4.3, -8.6, 0.84, "#d8b88a", "#7a4a3a", -1);
    this.rumahNegeri(b, -1.2, -13.5, 0.78, "#b8c4a8", "#5d6a72", 1);
    this.rumahNegeri(b, 2.6, -16.5, 0.72, "#c9a8a0", "#6b543a", 1);
    // jalan beton diagonal ke pantai (garis pandu kedalaman)
    b.add(quad(V(-1.7, 0.025, 10), V(1.7, 0.025, 10), V(0.9, 0.025, -18), V(-0.9, 0.025, -18), 2, 9),
      MT("ep37jalanBeton", betonTex("ep37betonJalan", "#7e7e7a")));
    // pantai+laut diagonal sisi kanan MASUK frame: garis pantai dari
    // (4,6,7) menyempit ke (0,4,-20), pasir basah + laut berombak
    // berperspektif (sea()) di sisi +x, bukan dinding hijau x=5,4
    const shoreN = (t: number): [number, number] => [4.6 - t * 4.2 + Math.sin(t * 5.2) * 0.35, 7 - t * 27];
    for (let k = 0; k < 10; k++) {
      const [ax, az] = shoreN(k / 10), [bx, bz] = shoreN((k + 1) / 10);
      b.add(quad(V(ax - 1.5, 0.045, az), V(ax + 0.25, 0.02, az), V(bx + 0.25, 0.02, bz), V(bx - 1.5, 0.045, bz), 1, 2),
        MT("ep37pasir", sandTex()));
      b.add(quad(V(ax + 0.25, 0.015, az), V(ax + 0.95, -0.03, az), V(bx + 0.95, -0.03, bz), V(bx + 0.25, 0.015, bz), 1, 2),
        lam("ep37pasirBasah", () => ({ map: sandTex(), color: "#a8906c" })));
    }
    this.sea(b, (t) => { const [sx, sz] = shoreN(t); return [sx + 0.95, sz]; }, 34, [1, -0.12]);
    // buih di garis air mengikuti pantai diagonal
    const buih = lam("ep37buih", () => ({ color: "#ffffff", transparent: true, opacity: 0.7 }));
    for (let i = 0; i < 16; i++) {
      const [sx, sz] = shoreN(i / 15);
      const g = new THREE.BoxGeometry(0.16, 0.025, 1.15);
      b.add(g, buih, new THREE.Matrix4().makeRotationY(0.32 + Math.sin(i * 2.3) * 0.1).setPosition(sx + 1.05, -0.02, sz));
    }
    // perahu nelayan utuh di air dekat pantai + di pasir
    const hull = M("ep37perahu", "#7a5a3a");
    box(b, hull, 3.15, -0.02, -5.6, 3.95, 0.38, -2.7);
    b.add(tri(V(3.15, -0.02, -5.6), V(3.95, -0.02, -5.6), V(3.55, 0.3, -6.6)), hull);
    box(b, M("ep37perahuTrim", "#c2453a"), 3.1, 0.36, -5.65, 4.0, 0.46, -2.65);
    this.limb(b, M("ep37wood", "#6e4f36"), 3.55, 0.4, -4.1, 3.55, 2.3, -4.1, 0.05);
    this.limb(b, M("ep37wood", "#6e4f36"), 3.55, 2.25, -4.1, 3.55, 0.55, -5.3, 0.035);
    box(b, hull, 2.35, 0.06, 1.6, 3.05, 0.44, 4.3);
    b.add(tri(V(2.35, 0.06, 4.3), V(3.05, 0.06, 4.3), V(2.7, 0.4, 5.15)), hull);
    this.kelapa(b, -3.3, 3.2, 1.12, 0.55);
    this.kelapa(b, 3.35, 5.6, 1.0, -0.62);
    this.kelapa(b, -4.5, -0.6, 0.95, 0.42);
    this.tree(b, -5.4, -5.2, 1.28);
    this.tree(b, 1.8, -9.5, 1.15);
    for (const [fx, fz] of [[-2.6, 6.2], [-3.4, 0.8]] as const) this.bush(b, fx, 0, fz, 0.95);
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
    // hutan 3 lapis di undakan, rapat di band frame vertikal,
    // x/z/skala jitter + selingan: tidak segaris sama tinggi
    const rows: [number, number, number, number][] = [
      [0.75, 1.4, 1.05, 7], [1.6, -5.2, 1.35, 7], [2.7, -12.8, 1.7, 6],
    ];
    rows.forEach(([ry, rz, sc, n], r) => {
      for (let i = 0; i < n; i++) {
        const x = -((n - 1) * 3.4) / 2 + i * 3.4 + Math.sin(i * 8.3 + r * 4.1) * 1.25;
        const z = rz + Math.cos(i * 6.1 + r * 2.7) * 1.7;
        this.tree(b, x, z, sc * (0.72 + ((i * 43 + r * 17) % 7) * 0.12), ry);
      }
      for (let i = 0; i < n - 1; i++) {
        const x = -((n - 1) * 3.4) / 2 + (i + 0.5) * 3.4 + Math.cos(i * 5.7 + r) * 1.0;
        this.tree(b, x, rz - 2.4 - (i % 3) * 1.1, sc * (0.62 + ((i * 29 + r) % 5) * 0.11), ry + 0.4);
      }
    });
    // pohon foreground tepi frame (framing, bukan menutup aksi)
    this.tree(b, -3.55, 5.9, 1.32);
    this.tree(b, 3.75, 5.4, 1.22);
    this.tree(b, -4.6, 2.2, 1.08);
    this.tree(b, 4.9, 1.6, 1.14);
    // rotan menjalar: sulur melengkung turun dari tajuk + lilitan batang
    const sulur = M("ep37sulur", "#8a6a44");
    const sulur2 = M("ep37sulur2", "#a8845a");
    for (const [sx, sz, sh] of [[-3.2, 2.2, 3.6], [2.8, 1.6, 3.9], [-6.8, -1.5, 4.4], [6.6, -2.2, 4.2], [0.4, -4.5, 4.8]] as [number, number, number][]) {
      let px = sx, py = sh;
      for (let i = 1; i <= 5; i++) {
        const nx = sx + Math.sin(i * 1.25 + sx) * 0.55, ny = sh - i * (sh / 5.4);
        this.limb(b, i % 2 ? sulur : sulur2, px, py, sz, nx, ny, sz + i * 0.12, 0.045);
        if (i % 2 === 0) {
          const lg = new THREE.SphereGeometry(0.21, 9, 7);
          b.add(lg, M("ep37leaf2", "#4e7440"), new THREE.Matrix4().compose(
            V(nx + 0.16, ny + 0.08, sz + i * 0.12), new THREE.Quaternion(), V(1.3, 0.62, 0.9)));
        }
        px = nx; py = ny;
      }
    }
    for (const [rx, rz, rs] of [[-2.35, 5.6, 0.42], [2.55, 5.9, 0.38], [-3.3, 3.6, 0.52], [3.6, 3.3, 0.47]] as const)
      this.rock(b, rx, 0, rz, rs);
    for (const [fx, fz] of [[-2.5, 6.6], [2.65, 6.8], [-2.1, 3.4], [2.35, 3.2]] as const) this.bush(b, fx, 0, fz, 0.92);
    for (const [tx, tz] of [[-1.8, 5.9], [1.95, 6.1], [-0.4, 7.0], [0.9, 6.7]] as const) this.tuft(b, tx, 0, tz, 1.05);
    b.build(this.sets.gunung); this.clouds(this.sets.gunung);
  }
  /** teras rumah anyam/kapata: rumah muka+sisi, tikar,
   *  tifa besar, bangku panjang */
  private buildTeras() {
    const b = new Batch();
    this.groundKampung(b, true);
    this.rumahNegeri(b, -0.6, -3.8, 1.02, "#e2d4ae", "#8a4a3a", -1);
    this.rumahNegeri(b, 4.6, -7.4, 0.84, "#b8c4a8", "#5d6a72", 1);
    this.rumahNegeri(b, -5.2, -9.2, 0.8, "#d8b88a", "#7a4a3a", -1);
    // tikar anyaman di halaman
    b.add(quad(V(-3.4, 0.03, 5.9), V(3.4, 0.03, 5.9), V(3.4, 0.03, 2.0), V(-3.4, 0.03, 2.0), 5, 2.4),
      lam("ep37tikar", () => ({ map: fabricTex("ep37tikarF", "#c9b078"), side: THREE.DoubleSide })));
    // v3: bundel urat + gulungan donat lama DIHAPUS (terbaca stik
    // foreground tanpa pemilik). Pengganti fisik: tepi tikar berbingkai
    // + nampan anyaman + kendi di atas tikar.
    for (const [x0, z0, x1, z1] of [[-3.4, 5.82, 3.4, 5.9], [-3.4, 2.0, 3.4, 2.08]] as const)
      box(b, M("ep37tikarTepi", "#8a6a3e"), x0, 0.03, z0, x1, 0.075, z1);
    const nampan = new THREE.CylinderGeometry(0.52, 0.42, 0.1, 16);
    b.add(nampan, lam("ep37nampan", () => ({ map: fabricTex("ep37nampanF", "#c9a86a") })),
      new THREE.Matrix4().makeTranslation(1.85, 0.1, 4.9));
    for (let i = 0; i < 5; i++) {
      const buah = new THREE.SphereGeometry(0.13, 10, 8);
      b.add(buah, M("ep37buah" + (i % 3), ["#e8843a", "#c2453a", "#f2c94c"][i % 3]),
        new THREE.Matrix4().makeTranslation(1.85 + Math.sin(i * 2.5) * 0.24, 0.24, 4.9 + Math.cos(i * 2.5) * 0.24));
    }
    const kendi = new THREE.SphereGeometry(0.3, 12, 10);
    b.add(kendi, M("ep37kendi", "#9a5a3a"),
      new THREE.Matrix4().compose(V(-2.15, 0.3, 5.1), new THREE.Quaternion(), V(1, 1.12, 1)));
    const leher = new THREE.CylinderGeometry(0.11, 0.16, 0.3, 10);
    b.add(leher, M("ep37kendi", "#9a5a3a"), new THREE.Matrix4().makeTranslation(-2.15, 0.68, 5.1));
    // bangku panjang + tifa besar berdiri
    const wood = M("ep37wood", "#6e4f36");
    box(b, MT("ep37bangku", plankTex("ep37bangkuT", "#a8845a")), -2.9, 0.42, 1.15, 2.9, 0.58, 1.75);
    for (const px of [-2.6, 2.6]) box(b, wood, px - 0.09, 0, 1.32, px + 0.09, 0.42, 1.58);
    const tifa = new THREE.CylinderGeometry(0.42, 0.3, 1.25, 14);
    b.add(tifa, M("ep37tifa", "#8c5a34"), new THREE.Matrix4().makeTranslation(-3.15, 0.63, 3.6));
    const kulit = new THREE.CylinderGeometry(0.44, 0.44, 0.09, 14);
    b.add(kulit, M("ep37kulitTifa", "#e8d8b4"), new THREE.Matrix4().makeTranslation(-3.15, 1.3, 3.6));
    // bundel rotan hijau digelar di tepi tikar halaman beton
    this.bundelSet(b, [[2.85, 0.12, 5.9], [2.9, 0.12, 4.6], [2.82, 0.12, 3.3], [2.88, 0.12, 2.1]],
      [1, 0], 0.26, 4, 0.072);
    this.kelapa(b, -3.9, 2.4, 1.12, 0.55);
    this.pisang(b, 4.3, 1.8, 1.05);
    this.tree(b, -4.8, -2.2, 1.05);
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
      MT("ep37jalanBeton", betonTex("ep37betonJalan", "#7e7e7a")));
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++)
        box(b, MT("ep37undakanBeton", betonTex("ep37betonUndakan", i % 2 ? "#8e8e88" : "#9c9c94")),
          s < 0 ? -2.55 - (i + 1) * 0.88 : 2.55 + i * 0.88, 0, -26,
          s < 0 ? -2.55 - i * 0.88 : 2.55 + (i + 1) * 0.88, 0.5 + i * 0.5, 7.6);
      this.rumahNegeri(b, s * 7.6, -12, 0.86, s < 0 ? "#e2d4ae" : "#b8c4a8", "#8a4a3a", s);
      this.kelapa(b, s * 4.9, 0.8, 1.06, -s * 0.5);
      this.tree(b, s * 6.2, -16, 1.4);
    }
    this.bundelJalan(b, 5.6, -68, 0.11, 1.08, 5, 0.082);
    const wood = M("ep37kayuPenanda", "#5d4630");
    const postP = new THREE.CylinderGeometry(0.2, 0.28, 2.25, 10);
    b.add(postP, wood, new THREE.Matrix4().makeTranslation(0, 1.125, 1.79));
    box(b, M("ep37kayuPenanda2", "#6e543a"), -0.44, 1.86, 1.7, 0.44, 2.02, 1.88);
    for (let i = 0; i < 5; i++) {
      const t = new THREE.TorusGeometry(0.28 - i * 0.012, 0.042, 7, 16);
      b.add(t, M("ep37lilitan", "#4e3820"),
        new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, 0.6 + i * 0.11, 1.79));
    }
    b.build(this.sets.penonton); this.clouds(this.sets.penonton);
  }
  /** perempatan empat petuanan: empat jalan tanah bertemu tengah,
   *  rumah + kelapa di tiap sudut, batu tengah */
  private buildEmpat() {
    const b = new Batch();
    this.groundKampung(b, true);
    b.add(quad(V(-1.9, 0.025, 11), V(1.9, 0.025, 11), V(1.3, 0.025, -22), V(-1.3, 0.025, -22), 2, 10),
      MT("ep37jalanBeton", betonTex("ep37betonJalan", "#7e7e7a")));
    b.add(quad(V(-16, 0.02, 5.6), V(16, 0.02, 5.6), V(16, 0.02, 2.2), V(-16, 0.02, 2.2), 10, 1.6),
      MT("ep37jalanBeton", betonTex("ep37betonJalan", "#7e7e7a")));
    this.rumahNegeri(b, -4.1, -3.2, 0.9, "#e2d4ae", "#8a4a3a", -1);
    this.rumahNegeri(b, 4.3, -3.9, 0.87, "#b8c4a8", "#5d6a72", 1);
    this.rumahNegeri(b, -4.9, -10.4, 0.82, "#d8b88a", "#7a4a3a", -1);
    this.rumahNegeri(b, 5.2, -11, 0.79, "#c9a8a0", "#6b543a", 1);
    this.kelapa(b, -3.35, 1.1, 1.08, 0.55);
    this.kelapa(b, 3.55, 0.7, 1.0, -0.5);
    this.tree(b, -4.2, -7.2, 1.3);
    this.tree(b, 4.5, -7.6, 1.24);
    this.rock(b, 0, 0, 0.6, 0.55);
    for (const [fx, fz] of [[-2.6, 7.0], [2.75, 7.1], [-3.2, -0.9], [3.35, -1.1]] as const) this.bush(b, fx, 0, fz, 0.92);
    b.build(this.sets.empat); this.clouds(this.sets.empat);
  }
  /** Salam-Sarane: masjid (kubah+menara) kiri, gereja (menara
   *  lonceng+salib) kanan, jalan tengah, keduanya utuh bervolume */
  private buildSalam() {
    const b = new Batch();
    this.groundKampung(b, true);
    b.add(quad(V(-1.9, 0.025, 11), V(1.9, 0.025, 11), V(1.3, 0.025, -20), V(-1.3, 0.025, -20), 2, 9),
      MT("ep37jalanBeton", betonTex("ep37betonJalan", "#7e7e7a")));
    // v3: masjid+gereja DIPERKECIL & digeser mengikuti kamera beat22
    // (offset +x): span layar masjid NDC -0,63..-0,18, gereja
    // 0,35..0,98 — keduanya UTUH termasuk menara, jalan tengah bebas.
    const z = -5.4;
    // masjid kiri (mx=-3,0, lebar 3,0, menara di sisi luar)
    const mx = -3.0;
    box(b, MT("ep37masjidWall", plasterTex("ep37masjidP", "#e8e2cc")), mx - 1.5, 0, z - 1.35, mx + 1.5, 2.35, z + 1.35);
    box(b, M("ep37masjidTrim", "#2e7a5a"), mx - 1.62, 2.24, z - 1.47, mx + 1.62, 2.48, z + 1.47);
    box(b, M("ep37door", "#4e3428"), mx - 0.42, 0, z + 1.33, mx + 0.42, 1.8, z + 1.46);
    for (const wx of [-1.02, 1.02]) {
      box(b, M("ep37masjidTrim", "#2e7a5a"), mx + wx - 0.36, 0.85, z + 1.33, mx + wx + 0.36, 1.95, z + 1.46);
      box(b, MT("ep37glass", glassTex("ep37glassT", "#ffe9b8", "#8ab0c2")), mx + wx - 0.27, 0.94, z + 1.4, mx + wx + 0.27, 1.86, z + 1.48);
    }
    for (const sd of [-1, 1])
      box(b, MT("ep37glass", glassTex("ep37glassT", "#ffe9b8", "#8ab0c2")),
        mx + sd * 1.5 - 0.06, 0.94, z - 0.42, mx + sd * 1.5 + 0.06, 1.86, z + 0.42);
    this.atapLimas(b, mx, 2.48, z, 3.9, 3.5, 1.0, "#2e6a52");
    this.atapLimas(b, mx, 3.32, z, 2.7, 2.45, 0.82, "#35785c");
    const dome = new THREE.SphereGeometry(0.46, 16, 12);
    b.add(dome, M("ep37gold", "#e8c45a"), new THREE.Matrix4().compose(V(mx, 4.22, z), new THREE.Quaternion(), V(1, 0.82, 1)));
    const cres = new THREE.TorusGeometry(0.22, 0.055, 8, 20, Math.PI * 1.45);
    b.add(cres, M("ep37gold", "#e8c45a"), new THREE.Matrix4().makeRotationZ(Math.PI * 0.78).setPosition(mx, 4.86, z));
    const tx = mx - 1.78;
    box(b, MT("ep37masjidWall", plasterTex("ep37masjidP", "#e8e2cc")), tx - 0.36, 0, z - 0.36, tx + 0.36, 4.35, z + 0.36);
    box(b, M("ep37masjidTrim", "#2e7a5a"), tx - 0.5, 4.35, z - 0.5, tx + 0.5, 4.58, z + 0.5);
    box(b, M("ep37masjidTrim", "#2e7a5a"), tx - 0.22, 3.5, z + 0.34, tx + 0.22, 4.15, z + 0.44);
    this.atapLimas(b, tx, 4.58, z, 1.35, 1.35, 0.8, "#2e6a52");
    this.shadowBlob(b, mx + 0.35, 0.025, z + 0.6, 2.3, 1.9);
    // gereja kanan (gx=1,75, lebar 2,9, menara lonceng di muka)
    const gx = 1.64;
    box(b, MT("ep37gerejaWall", plasterTex("ep37gerejaP", "#f0e8d8")), gx - 1.45, 0, z - 1.5, gx + 1.45, 2.55, z + 1.35);
    box(b, M("ep37door", "#5d4630"), gx - 0.42, 0, z + 1.33, gx + 0.42, 1.85, z + 1.46);
    for (const wx of [-0.98, 0.98]) {
      box(b, M("ep37frame", "#6a5a44"), gx + wx - 0.34, 0.95, z + 1.33, gx + wx + 0.34, 2.15, z + 1.46);
      box(b, MT("ep37glassGereja", glassTex("ep37glassGerejaT", "#f2c94c", "#7ab0d8")), gx + wx - 0.25, 1.04, z + 1.4, gx + wx + 0.25, 2.06, z + 1.48);
      const arch = new THREE.CylinderGeometry(0.34, 0.34, 0.12, 14, 1, false, 0, Math.PI);
      b.add(arch, M("ep37frame", "#6a5a44"), new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(gx + wx, 2.15, z + 1.4));
    }
    for (const sd of [-1, 1])
      box(b, MT("ep37glassGereja", glassTex("ep37glassGerejaT", "#f2c94c", "#7ab0d8")),
        gx + sd * 1.45 - 0.06, 1.04, z - 0.42, gx + sd * 1.45 + 0.06, 2.06, z + 0.42);
    const roofG = lam("ep37atapGereja", () => ({ map: fabricTex("ep37atapGerejaF", "#7a4a3a"), side: THREE.DoubleSide }));
    b.add(quad(V(gx - 1.7, 2.55, z + 1.68), V(gx + 1.7, 2.55, z + 1.68), V(gx + 1.7, 3.9, z - 0.08), V(gx - 1.7, 3.9, z - 0.08), 5, 1.8), roofG);
    b.add(quad(V(gx + 1.7, 2.55, z - 1.82), V(gx - 1.7, 2.55, z - 1.82), V(gx - 1.7, 3.9, z - 0.08), V(gx + 1.7, 3.9, z - 0.08), 5, 1.8), roofG);
    for (const sd of [-1, 1])
      b.add(tri(V(gx + sd * 1.45, 2.55, z - 1.5), V(gx + sd * 1.45, 2.55, z + 1.35), V(gx + sd * 1.45, 3.9, z - 0.08)),
        MT("ep37gerejaWall", plasterTex("ep37gerejaP", "#f0e8d8")));
    box(b, MT("ep37gerejaWall", plasterTex("ep37gerejaP", "#f0e8d8")), gx - 0.46, 0, z + 1.22, gx + 0.46, 4.7, z + 1.98);
    box(b, M("ep37frame", "#6a5a44"), gx - 0.28, 3.68, z + 1.96, gx + 0.28, 4.42, z + 2.05);
    const bell = new THREE.ConeGeometry(0.25, 0.42, 12);
    b.add(bell, M("ep37gold", "#e8c45a"), new THREE.Matrix4().makeTranslation(gx, 4.08, z + 2.0));
    this.atapLimas(b, gx, 4.7, z + 1.6, 1.4, 1.4, 0.88, "#7a4a3a");
    box(b, M("ep37salib", "#f7f2e4"), gx - 0.06, 5.48, z + 1.54, gx + 0.06, 6.24, z + 1.66);
    box(b, M("ep37salib", "#f7f2e4"), gx - 0.28, 5.9, z + 1.54, gx + 0.28, 6.02, z + 1.66);
    this.shadowBlob(b, gx + 0.35, 0.025, z + 0.6, 2.15, 1.9);
    this.kelapa(b, -5.6, 0.6, 1.05, 0.55);
    this.kelapa(b, 4.4, 0.2, 0.98, -0.5);
    this.tree(b, -6.4, -6.5, 1.25);
    this.tree(b, 5.2, -7.2, 1.18);
    for (const [fx, fz] of [[-2.7, 6.4], [2.85, 6.5]] as const) this.bush(b, fx, 0, fz, 0.92);
    b.build(this.sets.salam); this.clouds(this.sets.salam);
  }
  /** MEJA PATITA v3: meja panjang diagonal (sumbu z, kamera 3/4)
   *  UTUH dua ujung (z 4,65..-0,95, bukan kepotong dua sisi),
   *  alas PELEPAH daun kelapa memanjang bersirip (beda dari rumput),
   *  bangku dua sisi x=+-0,78 sejajar aktor duduk cast (y seat 0,3),
   *  piring x=+-0,34 sejajar baris aktor z 3,95/1,9/-0,15,
   *  hidangan nasi+lauk BERVARIASI (bukan bun seragam).
   *  withFood=false (L25 menyiapkan): daun digelar, belum hidangan,
   *  tali rotan tergeletak di samping + tikar tergulung. */
  private buildPatita(withFood: boolean) {
    const b = new Batch();
    this.groundKampung(b, true, false);
    // halaman BETON diteruskan ke foreground (patita di jalan/halaman
    // beton, BUKAN pasir — tugas v3)
    b.add(quad(V(-9, 0.005, 10), V(9, 0.005, 10), V(9, 0.005, 6.1), V(-9, 0.005, 6.1), 5, 2),
      MT("ep37halamanBeton", betonTex()));
    this.rumahNegeri(b, -4.2, -3.6, 0.9, "#e2d4ae", "#8a4a3a", -1);
    this.rumahNegeri(b, 4.5, -4.6, 0.86, "#b8c4a8", "#5d6a72", 1);
    this.rumahNegeri(b, -0.6, -10.8, 0.8, "#d8b88a", "#7a4a3a", 1);
    const wood = M("ep37wood", "#6e4f36");
    const zF = 4.05, zB = -0.55; // ujung depan/belakang meja utuh di frame dekat
    // papan meja + apron keliling + kaki
    box(b, MT("ep37mejaPatita", plankTex("ep37mejaPatitaT", "#a8845a")), -0.6, 0.62, zB, 0.6, 0.74, zF);
    box(b, wood, -0.6, 0.5, zF - 0.14, 0.6, 0.64, zF);
    box(b, wood, -0.6, 0.5, zB, 0.6, 0.64, zB + 0.14);
    for (const sd of [-1, 1]) box(b, wood, sd * 0.6 - 0.06, 0.5, zB + 0.1, sd * 0.6 + 0.06, 0.64, zF - 0.1);
    for (const lz of [3.75, 2.5, 1.25, 0.0, -0.35])
      for (const sd of [-1, 1]) box(b, wood, sd * 0.5 - 0.065, 0, lz - 0.065, sd * 0.5 + 0.065, 0.62, lz + 0.065);
    // ALAS PELEPAH DAUN KELAPA: dua pelepah memanjang searah meja,
    // tulang tengah pucat + sirip daun miring ke belakang dua sisi,
    // hijau kekuningan beda dari rumput halaman
    // alas tipis gelap di bawah sirip agar sirip terang terbaca
    box(b, M("ep37alasDaun", "#3d6b30"), -0.52, 0.74, zB + 0.06, 0.52, 0.755, zF - 0.06);
    const ribM = M("ep37pelepahRib", "#c2d47a"); // tulang pelepah pucat terang
    const siripCols = ["#69b84e", "#82c85e", "#57a844"];
    for (const px of [-0.29, 0.29]) {
      this.limb(b, ribM, px, 0.79, zF - 0.1, px, 0.79, zB + 0.1, 0.04);
      for (let i = 0; i < 30; i++) {
        const zz = zF - 0.28 - i * 0.175;
        for (const sd of [-1, 1]) {
          // sirip panjang menjuntai melewati tepi meja (terbaca pelepah)
          const tipX = px + sd * (0.38 + ((i * 17) % 3) * 0.03);
          const m = lam("ep37sirip" + ((i + (sd > 0 ? 1 : 0)) % 3),
            () => ({ color: siripCols[(i + (sd > 0 ? 1 : 0)) % 3], side: THREE.DoubleSide }));
          b.add(tri(V(px, 0.782, zz + 0.14), V(px, 0.782, zz - 0.1), V(tipX, 0.72, zz - 0.42)), m);
          this.limb(b, ribM, px, 0.785, zz, tipX, 0.725, zz - 0.4, 0.012);
        }
      }
    }
    if (withFood) {
      const rows = [3.35, 1.75, 0.15];
      rows.forEach((rz, ri) => {
        for (const sd of [-1, 1]) {
          const px = sd * 0.38;
          // piring + nasi putih mengepul (gundukan, bukan bun coklat)
          const plate = new THREE.CylinderGeometry(0.25, 0.18, 0.05, 14);
          b.add(plate, M("ep37piring", "#f4f1ea"), new THREE.Matrix4().makeTranslation(px, 0.795, rz));
          const nasi = new THREE.SphereGeometry(0.15, 11, 8);
          b.add(nasi, M("ep37nasi", "#fbf6e8"),
            new THREE.Matrix4().compose(V(px - sd * 0.045, 0.845, rz + 0.03), new THREE.Quaternion(), V(1, 0.62, 1)));
          // lauk bervariasi per baris/sisi: ikan / ayam / telur+sambal
          const kind = (ri + (sd > 0 ? 1 : 0)) % 3;
          if (kind === 0) { // ikan goreng utuh + ekor
            const ikan = new THREE.SphereGeometry(0.13, 11, 8);
            b.add(ikan, M("ep37ikan", "#b8733a"),
              new THREE.Matrix4().compose(V(px + sd * 0.05, 0.835, rz - 0.07),
                new THREE.Quaternion().setFromEuler(new THREE.Euler(0, sd * 0.5, 0)), V(0.62, 0.34, 1.45)));
            b.add(tri(V(px + sd * 0.02, 0.83, rz - 0.24), V(px + sd * 0.1, 0.83, rz - 0.24), V(px + sd * 0.06, 0.87, rz - 0.36)),
              lam("ep37ikanEkor", () => ({ color: "#9a5f30", side: THREE.DoubleSide })));
          } else if (kind === 1) { // ayam goreng + tulang paha
            const ayam = new THREE.SphereGeometry(0.105, 11, 8);
            b.add(ayam, M("ep37ayam", "#a85a28"),
              new THREE.Matrix4().compose(V(px + sd * 0.055, 0.845, rz - 0.06), new THREE.Quaternion(), V(1, 0.78, 1.25)));
            this.limb(b, M("ep37tulang", "#f0e6d2"), px + sd * 0.05, 0.86, rz - 0.15, px + sd * 0.09, 0.93, rz - 0.24, 0.02);
          } else { // telur balado + sambal merah
            const telur = new THREE.SphereGeometry(0.075, 11, 8);
            b.add(telur, M("ep37telur", "#d8542e"),
              new THREE.Matrix4().compose(V(px + sd * 0.06, 0.845, rz - 0.05), new THREE.Quaternion(), V(1, 0.85, 1.15)));
            const sambal = new THREE.SphereGeometry(0.055, 9, 7);
            b.add(sambal, M("ep37sambal", "#b02a1e"),
              new THREE.Matrix4().compose(V(px + sd * 0.02, 0.825, rz - 0.16), new THREE.Quaternion(), V(1.15, 0.5, 1)));
          }
          // sayur hijau + gelas teh di samping piring
          const sayur = new THREE.SphereGeometry(0.07, 9, 7);
          b.add(sayur, M("ep37sayur", "#4d8a3a"),
            new THREE.Matrix4().compose(V(px - sd * 0.1, 0.83, rz - 0.14), new THREE.Quaternion(), V(1, 0.55, 1)));
          const gelas = new THREE.CylinderGeometry(0.045, 0.038, 0.11, 10);
          b.add(gelas, lam("ep37teh", () => ({ color: "#c97a2e", transparent: true, opacity: 0.85 })),
            new THREE.Matrix4().makeTranslation(px + sd * 0.13, 0.83, rz + 0.17));
        }
      });
      // hidangan bersama di tengah antar-baris: bakul nasi + ikan besar
      for (const cz of [2.55, 0.95]) {
        const bakul = new THREE.CylinderGeometry(0.19, 0.15, 0.17, 13);
        b.add(bakul, lam("ep37bakul", () => ({ map: fabricTex("ep37bakulF", "#c9a86a") })),
          new THREE.Matrix4().makeTranslation(-0.14, 0.855, cz));
        const nasiTop = new THREE.SphereGeometry(0.16, 11, 8);
        b.add(nasiTop, M("ep37nasi", "#fbf6e8"),
          new THREE.Matrix4().compose(V(-0.14, 0.93, cz), new THREE.Quaternion(), V(1, 0.5, 1)));
        const piringBesar = new THREE.CylinderGeometry(0.24, 0.17, 0.045, 14);
        b.add(piringBesar, M("ep37piring", "#f4f1ea"), new THREE.Matrix4().makeTranslation(0.2, 0.795, cz));
        const ikanBesar = new THREE.SphereGeometry(0.16, 11, 8);
        b.add(ikanBesar, M("ep37ikan", "#b8733a"),
          new THREE.Matrix4().compose(V(0.2, 0.845, cz), new THREE.Quaternion(), V(0.6, 0.32, 1.6)));
        // pisang sisir kecil + kerupuk
        for (let i = 0; i < 3; i++)
          this.limb(b, M("ep37pisang", "#f2c94c"), -0.02 + i * 0.05, 0.8, cz + 0.32, 0.03 + i * 0.05, 0.86, cz + 0.48, 0.028);
        const kerupuk = new THREE.CylinderGeometry(0.11, 0.11, 0.02, 12);
        b.add(kerupuk, M("ep37kerupuk", "#f0dcae"),
          new THREE.Matrix4().compose(V(0.34, 0.86, cz - 0.3),
            new THREE.Quaternion().setFromEuler(new THREE.Euler(1.1, 0, 0.3)), V(1, 1, 1)));
      }
    } else {
      // L25 menyiapkan: pelepah cadangan terlipat di ujung meja +
      // tikar tergulung di tanah (makanan belum ada)
      for (let i = 0; i < 3; i++)
        this.limb(b, M("ep37pelepahRib", "#b8c46a"), -0.3 + i * 0.16, 0.79 + i * 0.03, 3.85, -0.24 + i * 0.16, 0.79 + i * 0.03, 2.9, 0.035);
      const tikarRoll = new THREE.CylinderGeometry(0.16, 0.16, 1.7, 12);
      b.add(tikarRoll, lam("ep37tikar", () => ({ map: fabricTex("ep37tikarF", "#c9b078") })),
        new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(1.6, 0.17, 2.7));
    }
    // bangku dua sisi x=+-0,78 (sejajar aktor duduk cast), utuh
    for (const sd of [-1, 1]) {
      box(b, MT("ep37bangku", plankTex("ep37bangkuT", "#a8845a")), sd * 0.8 - 0.19, 0.34, zB + 0.15, sd * 0.8 + 0.19, 0.46, zF - 0.15);
      for (const lz of [3.6, 2.45, 1.3, 0.15, -0.3])
        box(b, wood, sd * 0.8 - 0.14, 0, lz - 0.14, sd * 0.8 + 0.14, 0.34, lz + 0.14);
    }
    // 4 BUNDEL rotan coklat tergeletak di beton samping meja (terlihat)
    this.bundelSet(b, [[1.55, 0.1, 4.35], [1.6, 0.1, 3.2], [1.52, 0.1, 2.0], [1.58, 0.1, 0.8], [1.55, 0.1, -0.5]],
      [1, 0], 0.34, 4, 0.075);
    this.kelapa(b, -3.7, 3.6, 1.12, 0.55);
    this.pisang(b, 3.9, 3.1, 1.05);
    this.pisang(b, -3.85, 0.8, 0.95);
    this.tree(b, -4.9, -1.2, 1.26);
    this.tree(b, 5.2, -1.8, 1.2);
    this.pagarTembok(b, -3.7, 5.7, -2.7, 5.0, 0.5);
    this.pagarTembok(b, 3.9, 5.5, 2.95, 4.9, 0.5);
    b.build(withFood ? this.sets.patita : this.sets.patitasiap);
    this.clouds(withFood ? this.sets.patita : this.sets.patitasiap);
  }
  /** pantai Aboru v3 (ref6): pantai SEMPIT di kaki bukit hutan
   *  rapat menjulang, laut BIRU berarus diagonal menuju kamera,
   *  garis bundel HIJAU panjang masuk laut mengecil ke jauh,
   *  kerumunan garis pantai + pengawal pelampung oranye (cast),
   *  perahu nelayan utuh di dalam frame. bersih=true (28/32/33 +
   *  akhir 31): batu+segmen dekat sudah tenggelam, tinggal garis
   *  bundel jauh di permukaan + pelampung pengawal. */
  private buildPantai(bersih: boolean) {
    const b = new Batch();
    const sand = MT("ep37pasir", sandTex());
    const SEG = 14;
    const shore = (x: number) => 1.9 + 0.5 * Math.sin(x * 0.14 + 0.8) + x * 0.05;
    for (let i = 0; i < SEG; i++) {
      const x0 = -34 + (68 * i) / SEG, x1 = -34 + (68 * (i + 1)) / SEG;
      const s0 = shore(x0), s1 = shore(x1);
      // garis pantai SEMPIT (ref6): pasir kering hanya strip
      // +-1,1 m, di belakangnya jalan/halaman BETON tempat
      // kerumunan berdiri — foreground pasir DRASTIS sempit,
      // bukan pasir kuning separuh frame (still beat30 lama)
      b.add(quad(V(x0, 0.06, 15), V(x1, 0.06, 15), V(x1, 0.06, s1 + 2.15), V(x0, 0.06, s0 + 2.15), 1.6, 4),
        MT("ep37jalanPantai", betonTex("ep37betonPantai", "#8a8a84")));
      b.add(quad(V(x0, 0.05, s0 + 2.15), V(x1, 0.05, s1 + 2.15), V(x1, 0.05, s1 + 1.05), V(x0, 0.05, s0 + 1.05), 1.6, 0.8), sand);
      // lereng pasir basah turun ke air (bukan garis potong datar)
      b.add(quad(V(x0, 0.05, s0 + 1.05), V(x1, 0.05, s1 + 1.05), V(x1, -0.16, s1 - 0.5), V(x0, -0.16, s0 - 0.5), 1.6, 1),
        lam("ep37pasirBasah", () => ({ map: sandTex(), color: "#b39a72" })));
    }
    this.sea(b, (t) => { const x = -26 + t * 52; return [x, shore(x) - 0.45]; }, 46, [0, -1], true);
    // buih dua garis terputus mengikuti lengkung pantai
    const buih = lam("ep37buih", () => ({ color: "#ffffff", transparent: true, opacity: 0.75 }));
    for (let i = 0; i < 22; i++) {
      const bx = -16 + i * 1.5;
      for (const off of [0.55, 1.35]) {
        const g = new THREE.BoxGeometry(1.15 - off * 0.25, 0.03, 0.2);
        b.add(g, buih, new THREE.Matrix4().makeRotationY(0.1 * Math.sin(i * 2.3 + off))
          .setPosition(bx + off * 0.3, -0.03, shore(bx) - off));
      }
    }
    // bukit HUTAN rapat MENJULANG mengapit pantai sempit (ref6):
    // tanjung kiri-kanan MASUK frame vertikal (pusat lama x+-25
    // tak pernah terlihat) + punggungan jauh di seberang teluk,
    // klaster tajuk asimetris menutupi lereng — bukan bukit abu
    this.forestHill(b, -8.6, -12.5, 17, 8.8, "#33543a", 1);
    this.forestHill(b, 9.2, -14.5, 19, 9.6, "#2e5036", 2);
    this.forestHill(b, -3, -33, 52, 14, "#3d6346", 3);
    this.forestHill(b, -15, -23, 30, 11, "#375c3e", 4);
    // pohon pantai di ujung garis pantai (utuh di dalam frame,
    // mengapit kerumunan, bukan foreground kepotong tepi)
    this.kelapa(b, -2.5, 3.1, 0.92, 0.5);
    this.kelapa(b, 2.65, 3.35, 0.88, -0.45);
    this.tree(b, -3.1, 2.2, 0.95);
    this.tree(b, 3.3, 2.4, 1.0);
    // rumah negeri kecil di kaki bukit dua ujung pantai (jauh,
    // utuh; rumah foreground kepotong tepi di still lama dibuang)
    this.rumahNegeri(b, -4.7, 3.4, 0.62, "#e2d4ae", "#8a4a3a", -1);
    this.rumahNegeri(b, 5.0, 3.7, 0.6, "#b8c4a8", "#5d6a72", 1);
    // perahu nelayan kecil UTUH di dalam frame (lama: kepotong/
    // di luar frame semua): lambung runcing dua ujung + lis warna
    // + tiang, dua di air mengapit garis bundel
    const hull = M("ep37perahu", "#7a5a3a");
    const perahu = (cx: number, cz: number, len: number, trim: string, mast: number) => {
      const w2 = len * 0.16;
      box(b, hull, cx - len / 2, -0.05, cz - w2, cx + len / 2, 0.3, cz + w2);
      b.add(tri(V(cx + len / 2, -0.05, cz - w2), V(cx + len / 2, -0.05, cz + w2), V(cx + len * 0.72, 0.24, cz)), hull);
      b.add(tri(V(cx - len / 2, -0.05, cz + w2), V(cx - len / 2, -0.05, cz - w2), V(cx - len * 0.72, 0.24, cz)), hull);
      box(b, M("ep37perahuTrim" + trim, trim), cx - len / 2 - 0.04, 0.28, cz - w2 - 0.04, cx + len / 2 + 0.04, 0.38, cz + w2 + 0.04);
      box(b, M("ep37perahuDeck", "#a8845a"), cx - len * 0.32, 0.3, cz - w2 * 0.7, cx + len * 0.32, 0.36, cz + w2 * 0.7);
      this.limb(b, M("ep37wood", "#6e4f36"), cx, 0.34, cz, cx, 0.34 + mast, cz, 0.04);
      this.limb(b, M("ep37wood", "#6e4f36"), cx, 0.3 + mast, cz, cx + len * 0.42, 0.42, cz, 0.028);
      this.shadowBlob(b, cx + 0.15, -0.02, cz + 0.15, len * 0.62, w2 * 1.5);
    };
    perahu(1.85, -3.7, 1.7, "#c2453a", 1.55);
    perahu(-2.0, -5.4, 1.55, "#2e7a8a", 1.35);
    // GARIS BUNDEL HIJAU PANJANG masuk laut biru (ref6): dari batu/
    // garis pantai membentang diagonal jauh ke laut, mengecil
    // perspektif, setengah tenggelam di permukaan. Ada di KEDUA
    // set; bersih hanya kehilangan batu + segmen dekat (sudah
    // tenggelam), garis jauh + pengawal tetap terbaca.
    if (!bersih)
      this.bundelSet(b, [
        [0.02, 0.3, 5.2], [0.04, 0.2, 4.15], [0.06, 0.1, 3.2], [0.1, 0.02, 2.2],
        [0.16, -0.02, 1.1], [0.24, -0.04, -0.2],
      ], [1, 0], 0.42, 4, 0.078, true, true);
    this.bundelSet(b, [
      [0.24, -0.04, -0.2], [0.34, -0.05, -2.2], [0.46, -0.06, -4.8],
      [0.6, -0.07, -8.2], [0.74, -0.08, -12.5], [0.86, -0.09, -17],
    ], [1, 0], 0.3, 3, 0.052, false, true);
    // pelampung ORANYE pengawal di air mengapit garis bundel
    // (posisi = pengawal cast, badan di dalam ring)
    const ringM = M("ep37pelampung", "#f2762e");
    const ringW = M("ep37pelampungPutih", "#f7f2e4");
    for (const [rx, rz, rr] of [[-0.78, 0.75, 0.3], [0.95, -0.7, 0.28], [-0.68, -2.5, 0.25], [1.0, -4.1, 0.22]] as const) {
      const ring = new THREE.TorusGeometry(rr, rr * 0.36, 9, 18);
      b.add(ring, ringM, new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(rx, 0.02, rz));
      for (const a of [0.5, 2.1, 3.7, 5.3])
        box(b, ringW, rx + Math.cos(a) * rr - 0.06, 0.09, rz + Math.sin(a) * rr - 0.06,
          rx + Math.cos(a) * rr + 0.06, 0.14, rz + Math.sin(a) * rr + 0.06);
    }
    if (!bersih) {
      // BATU BESAR ABU-ABU TUNGGAL (bukan tumpukan piring: torus
      // horizontal + batu kedua lama DIBUANG) di tepi air tengah
      // frame, permukaan berfaset tidak rata, diikat URAT HIJAU
      // diagonal ke bundel — ikatan terlihat jelas.
      const bx = 0.05, bz = 3.15, bs = 0.58;
      const batuGeo = new THREE.IcosahedronGeometry(bs, 2);
      const pos = batuGeo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i), vy = pos.getY(i), vz = pos.getZ(i);
        const n = 1 + Math.sin(vx * 9.1 + vy * 13.7 + vz * 7.3) * 0.09
          + Math.sin(vy * 21.3 + vz * 11.9) * 0.05;
        pos.setXYZ(i, vx * n * 1.16, vy * n * 0.84, vz * n * 0.98);
      }
      batuGeo.computeVertexNormals();
      b.add(batuGeo, lam("ep37batuBesar", () => ({ color: "#8a8578", flatShading: true })),
        new THREE.Matrix4().compose(V(bx, bs * 0.5, bz),
          new THREE.Quaternion().setFromEuler(new THREE.Euler(0.12, 0.65, 0.1)), V(1, 1, 1)));
      // bidang gelap/terang menempel permukaan (faset terbaca,
      // bukan benda terpisah)
      for (const [ox, oy, oz, orr, col] of [
        [-0.34, 0.52, 0.34, 0.26, "#6f6a5e"], [0.36, 0.68, 0.28, 0.22, "#9d978a"],
        [0.05, 0.86, 0.18, 0.2, "#a49e90"], [-0.42, 0.3, 0.3, 0.2, "#7b7668"],
      ] as const) {
        const g = new THREE.IcosahedronGeometry(orr, 1);
        b.add(g, lam("ep37batuFaset" + col, () => ({ color: col, flatShading: true })),
          new THREE.Matrix4().compose(V(bx + ox, oy, bz + oz),
            new THREE.Quaternion().setFromEuler(new THREE.Euler(ox * 2, oz * 3, 0.2)), V(1.15, 0.72, 0.6)));
      }
      // urat hijau melilit DIAGONAL mengelilingi batu (2 lilitan
      // miring berlawanan, segmen mengikuti permukaan ellipsoid)
      const urat = M("ep37uratIkatBatu", "#5d8a3c");
      const urat2 = M("ep37uratIkatBatu2", "#6f9a44");
      for (const [tilt, phase, mat] of [[0.55, 0.4, urat], [-0.5, 2.2, urat2], [0.9, 4.0, urat]] as const) {
        let prev: [number, number, number] | null = null;
        for (let i = 0; i <= 18; i++) {
          const a = phase + (i / 18) * Math.PI * 2;
          const px = bx + Math.cos(a) * bs * 1.18;
          const py = bs * 0.5 + Math.sin(a) * bs * 0.86 * Math.cos(tilt) + Math.cos(a) * tilt * 0.16;
          const pz = bz + Math.sin(a) * bs * 1.0 * Math.sin(tilt) + Math.cos(a) * 0.1;
          if (prev) this.limb(b, mat, prev[0], Math.max(0.06, prev[1]), prev[2], px, Math.max(0.06, py), pz, 0.042);
          prev = [px, py, pz];
        }
      }
      // ikatan batu -> bundel utama: 3 jalur urat hijau menyebar
      // dari lilitan batu ke bundel di belakang + ke garis laut
      this.limb(b, urat, bx - 0.3, 0.62, bz + 0.3, -0.05, 0.3, 4.35, 0.05);
      this.limb(b, urat2, bx + 0.05, 0.78, bz + 0.35, 0.08, 0.32, 4.45, 0.05);
      this.limb(b, urat, bx + 0.38, 0.55, bz + 0.28, 0.2, 0.26, 4.3, 0.05);
      this.limb(b, urat2, bx + 0.15, 0.5, bz - 0.45, 0.18, 0.08, 2.15, 0.045);
      const simpul = new THREE.SphereGeometry(0.12, 10, 8);
      b.add(simpul, M("ep37simpulUjung", "#4c6a30"), new THREE.Matrix4().makeTranslation(0.06, 0.34, 4.38));
      this.shadowBlob(b, bx + 0.22, 0.045, bz + 0.18, 0.9, 0.7);
    }
    // foreground: TANPA pagar/pisang kepotong tepi — beton sempit
    // di bawah kaki kerumunan saja, subjek mengisi frame
    b.build(bersih ? this.sets.pantaibersih : this.sets.pantai);
    this.clouds(bersih ? this.sets.pantaibersih : this.sets.pantai);
  }

  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = SHOTS[id - 1];
    const phase = lightPhaseAt(id, beatLocal(f).u);
    const L = phase ? blendLight(LIGHTS[phase.from], LIGHTS[phase.to], phase.k) : LIGHTS[s.light];
    const K = phase ? blendLook(LOOK[phase.from], LOOK[phase.to], phase.k) : LOOK[s.light];
    const c = camAt(id, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.2; cam.far = 900; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);
    cam.layers.enable(NOINK);
    const sunDir = this.shotSun(id, cam.position, focus, phase ? [L.az, L.el] : undefined);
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
    // beat31: batu+segmen dekat tenggelam di paruh akhir (swap ke
    // pantaibersih: garis bundel jauh+pengawal tetap, permukaan
    // tenang, gelembung cast mengecil) — bukan hilang mendadak awal
    const setName = id === 31 && beatLocal(f).u > 0.58 ? "pantaibersih" : s.set;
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
