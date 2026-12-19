// Dunia Ep.26 sampel: interior kamar warga (shot 1-2, cahaya golden/api) +
// eksterior rumah warga berwarna (shot 3, siang). Material two-tone (shade.ts),
// tekstur cat Canvas2D (paint.ts), ink/DOF/bloom dari post chain Bridge.tsx.
// Matahari camera-relative dibekukan per shot (lights.ts), sama seperti bridge.
import * as THREE from "three";
import { Batch, boxGeo, quad, V, lam, Kit } from "./build";
import { ctex, rep, grassHD, roofHD, planksHD } from "./paint";
import { LIGHTS, LOOK } from "./lights";
import { TONE, CHAR, untone } from "./shade";
import { NOINK } from "./ink";
import { Pool, Actor, Fx, stage } from "./cast";
import { FPS, SHOTS, camAt, V3, smooth, clamp01 } from "./story";

export type { Kit };
export const loadKit = async (): Promise<Kit> => ({}); // semua set prosedural, tanpa GLB

const M = (key: string, color: string) => lam(key, () => ({ color }));
const MT = (key: string, tex: THREE.Texture) => lam(key, () => ({ map: tex }));

const tileTex = () => rep(ctex("ep26tile", 512, 512, (g, r) => {
  g.fillStyle = "#e8dcc4"; g.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
    g.fillStyle = (x + y) % 2 ? "#dcc9a4" : "#efe3c8";
    g.fillRect(x * 128 + 3, y * 128 + 3, 122, 122);
    g.fillStyle = "rgba(160,130,90,0.18)";
    for (let i = 0; i < 14; i++) g.fillRect(x * 128 + r() * 120, y * 128 + r() * 120, 5, 3);
  }
  g.strokeStyle = "#b39a72"; g.lineWidth = 5;
  for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 128, 0); g.lineTo(i * 128, 512); g.stroke(); g.beginPath(); g.moveTo(0, i * 128); g.lineTo(512, i * 128); g.stroke(); }
}), 3, 3);
const wallTex = () => rep(ctex("ep26wall", 512, 512, (g, r) => {
  g.fillStyle = "#f2e3c2"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(190,160,110,${0.05 + r() * 0.08})`; g.fillRect(r() * 512, r() * 512, 8, 5); }
  g.fillStyle = "rgba(255,255,255,0.10)";
  for (let i = 0; i < 40; i++) g.fillRect(r() * 512, r() * 512, 26, 9);
}), 2, 1);
const blanketTex = () => ctex("ep26blanket", 512, 512, (g) => {
  const cols = ["#c2453a", "#e8a13a", "#f2e3c2", "#2f7a72", "#c2453a", "#e8a13a"];
  cols.forEach((c, i) => { g.fillStyle = c; g.fillRect(0, (i * 512) / 6, 512, 512 / 6); });
  g.fillStyle = "rgba(40,20,20,0.55)"; // bekas hangus di satu sisi
  g.beginPath(); g.ellipse(120, 150, 150, 110, 0.4, 0, Math.PI * 2); g.fill();
});
const sofaTex = () => rep(ctex("ep26sofa", 512, 512, (g, r) => {
  g.fillStyle = "#3a6ea8"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 1600; i++) { g.fillStyle = `rgba(20,40,80,${0.06 + r() * 0.1})`; g.fillRect(r() * 512, r() * 512, 6, 3); }
  g.fillStyle = "rgba(255,255,255,0.10)";
  for (let i = 0; i < 300; i++) g.fillRect(r() * 512, r() * 512, 5, 2);
}), 2, 1);
const curtainTex = () => ctex("ep26curtain", 256, 512, (g) => {
  for (let x = 0; x < 8; x++) { g.fillStyle = x % 2 ? "#b5653f" : "#d98a52"; g.fillRect(x * 32, 0, 32, 512); }
  g.fillStyle = "rgba(30,18,14,0.8)"; // ujung bawah hangus
  g.beginPath(); g.moveTo(0, 512);
  for (let x = 0; x <= 256; x += 32) g.lineTo(x, 400 + ((x / 32) % 2) * 46);
  g.lineTo(256, 512); g.closePath(); g.fill();
});
const rugTex = () => ctex("ep26rug", 512, 384, (g) => {
  g.fillStyle = "#8c3b4a"; g.fillRect(0, 0, 512, 384);
  g.strokeStyle = "#e8c45a"; g.lineWidth = 10; g.strokeRect(24, 24, 464, 336);
  g.strokeStyle = "#f2e3c2"; g.lineWidth = 4; g.strokeRect(52, 52, 408, 280);
  g.fillStyle = "#e8a13a";
  for (let y = 0; y < 3; y++) for (let x = 0; x < 5; x++) { g.save(); g.translate(96 + x * 80, 96 + y * 96); g.rotate(Math.PI / 4); g.fillRect(-17, -17, 34, 34); g.restore(); }
});
const facadeTex = () => rep(ctex("ep26facade", 512, 512, (g, r) => {
  g.fillStyle = "#f5e6c4"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 800; i++) { g.fillStyle = `rgba(200,170,120,${0.05 + r() * 0.07})`; g.fillRect(r() * 512, r() * 512, 9, 5); }
}), 2, 1);

const box = (b: Batch, mat: THREE.Material, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, tile = 0) =>
  b.add(boxGeo(V(x0, y0, z0), V(x1, y1, z1), tile), mat);

export class World {
  root = new THREE.Group();
  private pool = new Pool();
  private actors: Actor[] = [];
  private fxs: Fx[] = [];
  private hemi: THREE.HemisphereLight;
  private sun: THREE.DirectionalLight;
  private fireLight: THREE.PointLight;
  private fireLight2: THREE.PointLight;
  private skyMat: THREE.ShaderMaterial;
  private sky: THREE.Mesh;
  private fog = new THREE.Fog("#b8d0ec", 25, 300);
  private interior = new THREE.Group();
  private exterior = new THREE.Group();
  private embers: THREE.Points;
  private emberBase: Float32Array;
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
    this.fireLight = new THREE.PointLight("#ff8a3a", 0, 9, 1.8);
    this.fireLight2 = new THREE.PointLight("#ff7a2a", 0, 8, 1.8);
    R.add(this.hemi, this.sun, this.sun.target, this.fireLight, this.fireLight2);
    // bara beterbangan
    const N = 90;
    this.emberBase = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) { this.emberBase[i * 3] = (Math.sin(i * 127.1) * 43758.5 % 1); this.emberBase[i * 3 + 1] = (i % 17) / 17; this.emberBase[i * 3 + 2] = (Math.sin(i * 311.7) * 12543.2 % 1); }
    const eg = new THREE.BufferGeometry();
    eg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    this.embers = new THREE.Points(eg, new THREE.PointsMaterial({ color: "#ffb84d", size: 0.028, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.embers.frustumCulled = false;
    R.add(this.embers);
    this.buildInterior();
    this.buildExterior();
    R.add(this.interior, this.exterior);
  }

  private buildInterior() {
    const b = new Batch();
    const floor = MT("ep26floor", tileTex());
    const wall = MT("ep26wallM", wallTex());
    const teal = M("ep26teal", "#2f7a72"), wood = MT("ep26wood", planksHD());
    const darkWood = M("ep26darkwood", "#6e4a2f");
    // lantai + dinding belakang + dinding samping (kamera di z+, dinding depan tidak ada: set terbuka)
    b.add(quad(V(-3.6, 0, 3.2), V(3.6, 0, 3.2), V(3.6, 0, -2.6), V(-3.6, 0, -2.6), 3, 2.4), floor);
    box(b, wall, -3.6, 0, -2.75, 3.6, 4.4, -2.6);
    box(b, teal, -3.6, 0, -2.62, 3.6, 0.95, -2.58); // wainscot teal
    box(b, wall, -3.75, 0, -2.6, -3.6, 4.4, 3.2);
    box(b, wall, 3.6, 0, -2.6, 3.75, 4.4, 3.2);
    box(b, M("ep26ceil", "#e8dcc0"), -3.6, 4.35, -2.6, 3.6, 4.5, 3.2);
    // jendela belakang tengah-kiri + gorden (gorden kanan hangus)
    const frame = M("ep26frame", "#7a4b2a");
    box(b, frame, -0.15, 1.35, -2.62, 1.25, 2.75, -2.55);
    box(b, M("ep26glass", "#33507a"), -0.05, 1.45, -2.6, 1.15, 2.65, -2.53);
    box(b, frame, 0.5, 1.45, -2.58, 0.6, 2.65, -2.54);
    const curt = MT("ep26curt", curtainTex());
    box(b, curt, -0.28, 1.3, -2.5, 0.18, 2.85, -2.42);
    box(b, curt, 0.92, 1.3, -2.5, 1.38, 2.85, -2.42);
    box(b, darkWood, -0.4, 2.82, -2.52, 1.5, 2.9, -2.44); // rel gorden
    // kasur kiri: rangka kayu, kasur, selimut belang hangus, bantal
    box(b, darkWood, -2.9, 0.12, -1.75, -0.55, 0.34, -0.25);
    box(b, darkWood, -2.9, 0.12, -1.85, -2.72, 1.15, -0.15); // kepala ranjang
    box(b, M("ep26mattress", "#f2ead8"), -2.82, 0.34, -1.68, -0.62, 0.58, -0.32);
    box(b, MT("ep26blanketM", blanketTex()), -2.5, 0.58, -1.72, -0.58, 0.68, -0.28);
    box(b, M("ep26pillow", "#f7f2e4"), -2.78, 0.58, -1.55, -2.3, 0.76, -0.5);
    // sofa kanan: dudukan, sandaran, lengan, bantal
    const sofa = MT("ep26sofaM", sofaTex());
    box(b, sofa, 0.95, 0.18, -1.7, 2.85, 0.55, -0.75);
    box(b, sofa, 0.95, 0.55, -1.78, 2.85, 1.25, -1.45);
    box(b, sofa, 0.82, 0.18, -1.75, 1.08, 0.92, -0.7);
    box(b, sofa, 2.72, 0.18, -1.75, 2.98, 0.92, -0.7);
    box(b, M("ep26cushion", "#e8a13a"), 1.25, 0.55, -1.5, 1.75, 0.95, -1.28);
    box(b, M("ep26cushion2", "#c2453a"), 2.0, 0.55, -1.5, 2.5, 0.95, -1.28);
    box(b, M("ep26char", "#2e2622"), 1.35, 0.56, -1.35, 2.45, 0.62, -0.85); // bekas hangus dudukan
    // karpet tengah, meja kecil + gelas, lemari kanan, foto dinding, lampu gantung
    b.add(quad(V(-1.5, 0.015, 1.5), V(1.5, 0.015, 1.5), V(1.5, 0.015, -0.4), V(-1.5, 0.015, -0.4)), MT("ep26rugM", rugTex()));
    box(b, wood, -0.35, 0.42, -2.35, 0.35, 0.5, -1.9);
    for (const [x, z] of [[-0.3, -2.3], [0.3, -2.3], [-0.3, -1.95], [0.3, -1.95]] as const) box(b, darkWood, x - 0.03, 0, z - 0.03, x + 0.03, 0.42, z + 0.03);
    box(b, M("ep26wardrobe", "#8a5a34"), 2.95, 0, -2.55, 3.55, 2.3, -1.6);
    box(b, frame, -2.6, 1.9, -2.6, -1.7, 2.6, -2.53);
    box(b, M("ep26photo", "#a8c8e0"), -2.52, 1.98, -2.58, -1.78, 2.52, -2.51);
    box(b, M("ep26lampcord", "#37404d"), 1.87, 2.85, -1.2, 1.93, 4.35, -1.14);
    const shade = new THREE.ConeGeometry(0.34, 0.3, 20, 1, true);
    b.add(shade, M("ep26lampshade", "#e8a13a"), new THREE.Matrix4().makeTranslation(1.9, 2.72, -1.17));
    b.build(this.interior);
  }

  private buildExterior() {
    const b = new Batch();
    const grass = lam("ep26grass", () => ({ map: rep(grassHD(), 14, 14), color: "#7e9474" }));
    b.add(quad(V(-40, -0.02, 34), V(40, -0.02, 34), V(40, -0.02, -26), V(-40, -0.02, -26), 14, 10), grass);
    const facade = MT("ep26facadeM", facadeTex());
    const teal = M("ep26teal2", "#2f7a72"), cream = M("ep26cream", "#f5e6c4");
    const roofM = MT("ep26roof", roofHD("#9c5238"));
    const frame = M("ep26frame2", "#7a4b2a");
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
    box(b, M("ep26porch", "#dcc9a4"), -3.2, 0, 0.4, 0.6, 0.28, 1.7); // lantai teras
    for (const x of [-3.0, -0.2]) box(b, frame, x, 0.28, 1.5, x + 0.16, 2.6, 1.66);
    box(b, roofM, -3.4, 2.6, 0.3, 0.8, 2.78, 1.95); // atap teras
    box(b, teal, -1.95, 0.28, 0.4, -1.15, 2.35, 0.52); // pintu
    box(b, M("ep26glass2", "#7fb8d8"), 1.1, 1.25, 0.4, 2.5, 2.45, 0.5);
    box(b, frame, 1.02, 1.17, 0.42, 2.58, 2.53, 0.47);
    box(b, M("ep26glass3", "#7fb8d8"), -3.0, 1.35, 0.4, -2.35, 2.3, 0.5);
    // jalan setapak, bekas bakaran di halaman, pagar, pohon, rumah tetangga
    b.add(quad(V(-1.9, 0.01, 9), V(-0.9, 0.01, 9), V(-1.15, 0.01, 1.7), V(-1.95, 0.01, 1.7)), M("ep26path", "#d8c8a8"));
    const char = new THREE.CircleGeometry(0.34, 20);
    char.rotateX(-Math.PI / 2);
    b.add(char, M("ep26char2", "#4a3a2c"), new THREE.Matrix4().makeTranslation(0.38, 0.02, 3.05));
    const ash = new THREE.CircleGeometry(0.15, 16); ash.rotateX(-Math.PI / 2);
    b.add(ash, M("ep26ash", "#6e6252"), new THREE.Matrix4().makeTranslation(0.34, 0.03, 3.0));
    for (let x = -6; x <= 6; x += 0.85) if (Math.abs(x + 1.5) > 0.8) box(b, M("ep26fence", "#f2ead8"), x, 0, 5.6, x + 0.12, 0.85, 5.72);
    box(b, M("ep26fence2", "#e8dcc0"), -6.2, 0.55, 5.62, 6.2, 0.68, 5.7);
    const trunk = M("ep26trunk", "#7a4b2a"), leaf = M("ep26leaf", "#4a9142"), leaf2 = M("ep26leaf2", "#62ae4c");
    for (const [x, z, s] of [[-5.2, 1.5, 1.2], [6.4, 0.5, 1.4], [-7.5, -2, 1.6], [8, -3, 1.8], [4.8, 4.8, 0.7]] as const) {
      box(b, trunk, x - 0.13 * s, 0, z - 0.13 * s, x + 0.13 * s, 1.7 * s, z + 0.13 * s);
      const c1 = new THREE.SphereGeometry(1.15 * s, 14, 10);
      b.add(c1, leaf, new THREE.Matrix4().makeTranslation(x, 2.5 * s, z));
      const c2 = new THREE.SphereGeometry(0.8 * s, 12, 9);
      b.add(c2, leaf2, new THREE.Matrix4().makeTranslation(x + 0.7 * s, 2.0 * s, z + 0.3));
    }
    for (const [x, z, col] of [[-10.5, -4, "#d9a441"], [10.5, -5, "#c25a7a"]] as const) {
      box(b, M("ep26nb" + col, col), x - 2.6, 0, z - 2, x + 2.6, 2.7, z + 1.4);
      b.add(quad(V(x - 3, 2.7, z + 1.8), V(x + 3, 2.7, z + 1.8), V(x + 3, 4.0, z - 0.3), V(x - 3, 4.0, z - 0.3), 4, 1.6), roofM);
    }
    b.build(this.exterior);
    // awan kartun
    const cloudM = new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.92, fog: false });
    for (let i = 0; i < 5; i++) {
      const g = new THREE.Group();
      for (const [dx, dy, r] of [[0, 0, 2.2], [2.0, -0.3, 1.6], [-2.0, -0.4, 1.5]] as const) {
        const m = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), cloudM);
        m.position.set(dx, dy, 0); m.scale.y = 0.55; g.add(m);
      }
      g.position.set(-26 + i * 13, 15 + (i % 3) * 3, -38 - (i % 2) * 10);
      g.layers.set(NOINK);
      g.traverse((o) => o.layers.set(NOINK));
      this.exterior.add(g);
    }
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
    scene.fog = id === 3 ? this.fog : null;
    scene.background = null;
    this.interior.visible = id < 3;
    this.exterior.visible = id === 3;
    this.sky.visible = id === 3;
    // cahaya api berdenyut (interior saja)
    const flick = 0.82 + 0.18 * Math.sin(t * 11) * Math.sin(t * 5.3 + 1);
    if (id === 1) {
      const douse = smooth((f - 104) / 34);
      this.fireLight.position.set(-1.5, 1.25, -0.7);
      this.fireLight.intensity = 26 * flick * (1 - 0.65 * douse);
      this.fireLight2.intensity = 0;
    } else if (id === 2) {
      this.fireLight.position.set(1.8, 1.4, -1.1);
      this.fireLight.intensity = 24 * flick;
      const ck = smooth((f - 212) / 30);
      this.fireLight2.position.set(0.55, 2.1, -2.2);
      this.fireLight2.intensity = 16 * flick * ck;
    } else { this.fireLight.intensity = 0; this.fireLight2.intensity = 0; }
    // bara naik dari titik api aktif
    const ep = this.embers.geometry.attributes.position as THREE.BufferAttribute;
    const src: V3 = id === 1 ? [-1.5, 0.8, -0.8] : id === 2 ? [1.8, 1.0, -1.15] : [0.55, 0.1, 2.75];
    for (let i = 0; i < ep.count; i++) {
      const u = (t * 0.45 + this.emberBase[i * 3 + 1]) % 1;
      ep.setXYZ(i, src[0] + this.emberBase[i * 3] * 0.55 + Math.sin(u * 9 + i) * 0.12, src[1] + u * 1.7, src[2] + this.emberBase[i * 3 + 2] * 0.5);
    }
    ep.needsUpdate = true;
    (this.embers.material as THREE.PointsMaterial).opacity = id === 3 ? 0.14 : 0.8;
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
