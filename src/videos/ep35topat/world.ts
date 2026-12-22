// Dunia Ep.35 kompleks Pura Lingsar, Lombok Barat: Pura Gaduh (meru ijuk,
// candi bentar, penjor, sesaji, gamelan) + Kemaliq (bale ijuk, kolam mata
// air) satu kompleks, dapur anyam, gerbang arak kerbau, taman lempar
// ketupat, sawah/kebun. Tanpa label/tulisan (simbol saja).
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

const concreteTex = (key: string, base = "#b8b0a0") => rep(ctex(key, 512, 512, (g, r) => {
  g.fillStyle = base; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 5200; i++) { const v = 126 + r() * 92 | 0; g.fillStyle = `rgba(${v},${v - 8},${v - 24},${0.12 + r() * 0.16})`; g.fillRect(r() * 512, r() * 512, 3, 3); }
  g.strokeStyle = "rgba(92,84,70,0.34)"; g.lineWidth = 4; g.strokeRect(3, 3, 506, 506);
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
const leafTex = () => rep(ctex("ep35leaf", 512, 512, (g, r) => {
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
    for (const n of ["taman","tamanB","kompleks","pura","kemaliq","mataair","flashback","dapur","gerbang","sawah","kebun"]) {
      this.sets[n] = new THREE.Group(); R.add(this.sets[n]);
    }
    this.buildTaman("taman", 0); this.buildTaman("tamanB", 1);
    this.buildKompleks(); this.buildPura(); this.buildKemaliq(); this.buildMataair();
    this.buildFlashback(); this.buildDapur(); this.buildGerbang();
    this.buildSawah(); this.buildKebun();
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
    const trunk = M("ep35trunk", "#6e4f36");
    const tg = new THREE.CylinderGeometry(0.09 * s, 0.15 * s, 2.6 * s, 9);
    b.add(tg, trunk, new THREE.Matrix4().makeTranslation(x, 1.3 * s, z));
    const leaf = lam("ep35leafM", () => ({ map: leafTex(), color: "#c2ceb2" }));
    const leaf2 = M("ep35leaf2", "#5d7f4c");
    for (const [ox, oy, oz, orr] of [[0, 3.3, 0, 0.95], [0.8, 2.9, 0.24, 0.68], [-0.76, 3.0, -0.2, 0.72], [0.24, 3.85, -0.14, 0.64], [-0.4, 2.72, 0.36, 0.56]] as const) {
      const g = new THREE.SphereGeometry(orr * s, 12, 9);
      b.add(g, (ox + oy) % 2 ? leaf : leaf2, new THREE.Matrix4().compose(V(x + ox * s, oy * s, z + oz * s), new THREE.Quaternion(), V(1.25, 0.7, 1)));
    }
  }
  private bush(b: Batch, x: number, y: number, z: number, s: number) {
    const leaf = lam("ep35bush", () => ({ map: leafTex(), color: "#a8b494" }));
    for (const [ox, oy, oz, orr] of [[0, 0.3, 0, 0.36], [0.4, 0.22, 0.1, 0.27], [-0.38, 0.24, -0.08, 0.29], [0.14, 0.46, -0.12, 0.25]] as const) {
      const g = new THREE.SphereGeometry(orr * s, 10, 8);
      b.add(g, leaf, new THREE.Matrix4().compose(V(x + ox * s, y + oy * s, z + oz * s), new THREE.Quaternion(), V(1.35, 0.62, 0.95)));
    }
  }

  // ---------- Ep.35 set kompleks Pura Lingsar ----------
  private ground(b: Batch, grass = "#7a9a52", pave = true) {
    b.add(quad(V(-40, -0.08, 16), V(40, -0.08, 16), V(40, -0.08, -34), V(-40, -0.08, -34), 14, 8),
      lam("ep35grass", () => ({ map: leafTex(), color: grass })));
    if (pave) b.add(quad(V(-12, 0.0, 5.6), V(12, 0.0, 5.6), V(12, 0.0, -7), V(-12, 0.0, -7), 7, 4),
      MT("ep35pave", concreteTex("ep35paveT", "#b8a888")));
    // gunung jauh + bukit hijau latar Lombok
    for (const [mx, mz, mr, mh] of [[-28, -46, 19, 7.5], [10, -50, 24, 9], [32, -44, 16, 6.5]] as const) {
      const g = new THREE.ConeGeometry(mr, mh, 24);
      b.add(g, M("ep35mount", "#6d8a6a"), new THREE.Matrix4().makeTranslation(mx, mh / 2 - 0.4, mz));
    }
  }
  private tembok(b: Batch, x0: number, x1: number, z: number, h = 1.5) {
    const brick = MT("ep35brick", plasterTex("ep35brickP", "#a85a44"));
    box(b, brick, x0, 0, z - 0.28, x1, h, z + 0.28);
    box(b, M("ep35brickCap", "#7a4030"), x0 - 0.12, h, z - 0.42, x1 + 0.12, h + 0.24, z + 0.42);
    for (let x = x0 + 1.6; x < x1 - 0.5; x += 3.2) {
      box(b, brick, x - 0.34, 0, z - 0.4, x + 0.34, h + 0.55, z + 0.4);
      const cap = new THREE.ConeGeometry(0.55, 0.6, 4);
      b.add(cap, M("ep35ijuk", "#5d4a32"), new THREE.Matrix4().makeRotationY(Math.PI / 4).setPosition(x, h + 0.85, z));
    }
  }
  private atapIjuk(b: Batch, x: number, y: number, z: number, w: number, d: number, h: number) {
    const ijuk = lam("ep35ijukM", () => ({ map: fabricTex("ep35ijukF", "#6b543a"), side: THREE.DoubleSide }));
    // limas empat sisi (quad miring) + bubungan
    b.add(quad(V(x - w / 2, y, z + d / 2), V(x + w / 2, y, z + d / 2), V(x + w * 0.18, y + h, z), V(x - w * 0.18, y + h, z), 4, 1.4), ijuk);
    b.add(quad(V(x + w / 2, y, z - d / 2), V(x - w / 2, y, z - d / 2), V(x - w * 0.18, y + h, z), V(x + w * 0.18, y + h, z), 4, 1.4), ijuk);
    b.add(tri(V(x - w / 2, y, z - d / 2), V(x - w / 2, y, z + d / 2), V(x - w * 0.18, y + h, z)), ijuk);
    b.add(tri(V(x + w / 2, y, z + d / 2), V(x + w / 2, y, z - d / 2), V(x + w * 0.18, y + h, z)), ijuk);
    box(b, M("ep35ridge", "#4e3d28"), x - w * 0.2, y + h - 0.06, z - 0.14, x + w * 0.2, y + h + 0.14, z + 0.14);
  }
  private meru(b: Batch, x: number, z: number, s = 1) {
    // menara meru bertingkat atap ijuk di atas alas bata
    box(b, MT("ep35brick2", plasterTex("ep35brickP2", "#9a5240")), x - 1.15 * s, 0, z - 1.0 * s, x + 1.15 * s, 0.85 * s, z + 1.0 * s);
    box(b, M("ep35wood", "#6e4f36"), x - 0.78 * s, 0.85 * s, z - 0.68 * s, x + 0.78 * s, 2.0 * s, z + 0.68 * s);
    box(b, M("ep35doorDark", "#2e2118"), x - 0.3 * s, 0.85 * s, z + 0.66 * s, x + 0.3 * s, 1.8 * s, z + 0.74 * s);
    let y = 2.0 * s, w = 2.5 * s;
    for (let i = 0; i < 3; i++) {
      this.atapIjuk(b, x, y, z, w, w * 0.82, 0.78 * s);
      y += 0.72 * s; w *= 0.74;
      if (i < 2) box(b, M("ep35wood", "#6e4f36"), x - w * 0.3, y - 0.1 * s, z - w * 0.26, x + w * 0.3, y + 0.28 * s, z + w * 0.26);
    }
    const fin = new THREE.ConeGeometry(0.16 * s, 0.55 * s, 8);
    b.add(fin, M("ep35gold", "#e8c45a"), new THREE.Matrix4().makeTranslation(x, y + 0.55 * s, z));
  }
  private candiBentar(b: Batch, x: number, z: number, s = 1) {
    const brick = MT("ep35brick3", plasterTex("ep35brickP3", "#a85a44"));
    for (const sgn of [-1, 1]) {
      // belahan gerbang berundak menyempit ke atas
      let y = 0, w = 1.15 * s;
      for (let i = 0; i < 5; i++) {
        const hh = 0.82 * s;
        box(b, brick, x + sgn * (0.62 * s + w / 2) - w / 2, y, z - 0.75 * s, x + sgn * (0.62 * s + w / 2) + w / 2, y + hh, z + 0.75 * s);
        y += hh; w *= 0.82;
      }
      box(b, M("ep35brickCap", "#7a4030"), x + sgn * 0.95 * s - 0.3 * s, y, z - 0.6 * s, x + sgn * 0.95 * s + 0.3 * s, y + 0.34 * s, z + 0.6 * s);
    }
    box(b, M("ep35stone", "#9a8f7a"), x - 0.75 * s, 0, z - 0.9 * s, x + 0.75 * s, 0.18 * s, z + 1.6 * s);
  }
  private bale(b: Batch, x: number, z: number, w: number, d: number, wallCol = "#e8dcc2") {
    box(b, M("ep35stone", "#9a8f7a"), x - w / 2 - 0.3, 0, z - d / 2 - 0.3, x + w / 2 + 0.3, 0.42, z + d / 2 + 0.3);
    box(b, MT("ep35baleWall" + wallCol, plasterTex("ep35baleP" + wallCol, wallCol)), x - w / 2, 0.42, z - d / 2, x + w / 2, 2.35, z - d / 2 + 0.5);
    const wood = M("ep35wood", "#6e4f36");
    for (const px of [-w / 2 + 0.25, -w / 6, w / 6, w / 2 - 0.25])
      box(b, wood, x + px - 0.11, 0.42, z + d / 2 - 0.35, x + px + 0.11, 2.6, z + d / 2 - 0.13);
    box(b, wood, x - w / 2, 2.42, z + d / 2 - 0.4, x + w / 2, 2.66, z + d / 2 - 0.08);
    this.atapIjuk(b, x, 2.62, z, w + 1.5, d + 1.5, 1.85);
  }
  private kolam(b: Batch, x: number, z: number, r: number) {
    const rim = new THREE.CylinderGeometry(r + 0.42, r + 0.55, 0.62, 26);
    b.add(rim, M("ep35stone", "#9a8f7a"), new THREE.Matrix4().makeTranslation(x, 0.31, z));
    const water = new THREE.CylinderGeometry(r, r, 0.1, 26);
    b.add(water, lam("ep35water", () => ({ map: glassTex("ep35waterT", "#bfe8f2", "#3f8ab0") })),
      new THREE.Matrix4().makeTranslation(x, 0.58, z));
    // pancuran batu + aliran
    box(b, M("ep35stoneD", "#7d7260"), x - 0.32, 0, z - r - 0.75, x + 0.32, 1.55, z - r - 0.25);
    box(b, M("ep35bamboo", "#b8a85e"), x - 0.09, 1.28, z - r - 0.35, x + 0.09, 1.44, z - r + 0.45);
    b.add(quad(V(x - 0.14, 1.3, z - r + 0.42), V(x + 0.14, 1.3, z - r + 0.42), V(x + 0.2, 0.62, z - r + 0.72), V(x - 0.2, 0.62, z - r + 0.72), 1, 1),
      lam("ep35stream", () => ({ color: "#cfeef8", side: THREE.DoubleSide })));
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const g = new THREE.SphereGeometry(0.3 + (i % 3) * 0.09, 9, 7);
      b.add(g, M("ep35rock", "#8d8474"), new THREE.Matrix4().compose(
        V(x + Math.cos(a) * (r + 0.75), 0.2, z + Math.sin(a) * (r + 0.75)), new THREE.Quaternion(), V(1.15, 0.65, 1)));
    }
  }
  private penjor(b: Batch, x: number, z: number, sgn = 1) {
    // tiang bambu melengkung + janur kuning menjuntai
    const bamboo = M("ep35bamboo", "#c9b86a");
    let px = x, py = 0;
    for (let i = 0; i < 9; i++) {
      const t = i / 9, nx = x + sgn * Math.sin(t * 1.5) * 1.7, ny = (i + 1) * 0.72;
      const len = Math.hypot(nx - px, ny - py);
      const g = new THREE.CylinderGeometry(0.055, 0.07, len, 7);
      const ang = Math.atan2(nx - px, ny - py);
      b.add(g, bamboo, new THREE.Matrix4().makeRotationZ(-ang).setPosition((px + nx) / 2, (py + ny) / 2, z));
      px = nx; py = ny;
    }
    // janur: helai panjang melengkung menjuntai (bukan bendera kotak /
    // tangga) — strip segitiga tipis mengikuti lengkung bambu ke bawah
    const janur = lam("ep35janur", () => ({ color: "#e3cf6e", side: THREE.DoubleSide }));
    const janur2 = lam("ep35janur2", () => ({ color: "#cdb85a", side: THREE.DoubleSide }));
    for (let i = 0; i < 14; i++) {
      const t = 0.34 + i * 0.047, jx = x + sgn * Math.sin(t * 1.5) * 1.7, jy = t * 6.5;
      const droop = 0.5 + (i % 4) * 0.12, sway = sgn * (0.2 + (i % 3) * 0.07);
      const mx = jx + sway * 0.7, my = jy - droop * 0.45, tx = jx + sway, ty = jy - droop;
      b.add(tri(V(jx - 0.06, jy, z), V(jx + 0.06, jy, z), V(mx, my, z)), i % 2 ? janur : janur2);
      b.add(tri(V(jx - 0.06, jy, z), V(mx, my, z), V(tx, ty, z)), i % 2 ? janur2 : janur);
    }
    // sampian + kelapa tergantung di ujung lengkung
    const ex = x + sgn * Math.sin(1.5) * 1.7, ey = 6.48;
    b.add(tri(V(ex, ey, z), V(ex + sgn * 0.3, ey - 0.85, z), V(ex - sgn * 0.05, ey - 0.95, z)), janur);
    const coco = new THREE.SphereGeometry(0.17, 10, 8);
    b.add(coco, M("ep35coco", "#7a9a3a"), new THREE.Matrix4().makeTranslation(ex + sgn * 0.08, ey - 1.05, z));
    box(b, M("ep35sanggah", "#8a6a44"), x - 0.3, 0, z - 0.3, x + 0.3, 1.05, z + 0.3);
  }
  private sesaji(b: Batch, x: number, z: number, s = 1) {
    // tumpukan sesaji: alas daun, buah warna-warni, bunga
    const g = new THREE.CylinderGeometry(0.52 * s, 0.38 * s, 0.2 * s, 14);
    b.add(g, M("ep35leafPlate", "#5d8a3e"), new THREE.Matrix4().makeTranslation(x, 0.12 * s, z));
    const cols = ["#e8843a", "#e8c45a", "#c2453a", "#7ac74f", "#f2e2a8"];
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2, rr = (i % 3) * 0.17 * s;
      const f = new THREE.SphereGeometry(0.14 * s, 9, 7);
      b.add(f, M("ep35fruit" + cols[i % 5], cols[i % 5]),
        new THREE.Matrix4().makeTranslation(x + Math.cos(a) * rr, (0.3 + (i % 3) * 0.15) * s, z + Math.sin(a) * rr));
    }
    const top = new THREE.ConeGeometry(0.2 * s, 0.5 * s, 10);
    b.add(top, M("ep35flower", "#f2a8c2"), new THREE.Matrix4().makeTranslation(x, 0.78 * s, z));
  }
  private gamelan(b: Batch, x: number, z: number) {
    // rangka gong + deret bonang
    const wood = M("ep35woodR", "#8a4a3a");
    for (const px of [-1.15, 1.15]) box(b, wood, x + px - 0.09, 0, z - 0.09, x + px + 0.09, 2.15, z + 0.09);
    box(b, wood, x - 1.3, 2.02, z - 0.1, x + 1.3, 2.24, z + 0.1);
    for (const gx of [-0.62, 0.62]) {
      const gong = new THREE.CylinderGeometry(0.52, 0.52, 0.09, 22);
      b.add(gong, M("ep35bronze", "#c9a24a"), new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(x + gx, 1.38, z));
      const boss = new THREE.SphereGeometry(0.16, 10, 8);
      b.add(boss, M("ep35bronzeD", "#a8823a"), new THREE.Matrix4().makeTranslation(x + gx, 1.38, z + 0.09));
    }
    box(b, wood, x - 1.5, 0.32, z + 0.85, x + 1.5, 0.5, z + 1.45);
    for (let i = 0; i < 6; i++) {
      const pot = new THREE.CylinderGeometry(0.19, 0.23, 0.2, 12);
      b.add(pot, M("ep35bronze", "#c9a24a"), new THREE.Matrix4().makeTranslation(x - 1.25 + i * 0.5, 0.6, z + 1.15));
    }
  }
  private buildTaman(name: string, variant: number) {
    const b = new Batch();
    this.ground(b);
    if (variant === 0) {
      this.meru(b, -6.4, -4.6, 1.12); this.candiBentar(b, -3.4, -4.4, 0.82);
      this.bale(b, 6.2, -4.8, 5.2, 3.4, "#e2d4b8");
      this.tembok(b, -13, -4.6, -3.2); this.tembok(b, 3.2, 13, -3.2);
      this.penjor(b, -5.2, -0.6, 1); this.penjor(b, 5.4, -0.8, -1);
    } else {
      this.bale(b, -6.6, -4.4, 5.6, 3.6, "#e2d4b8");
      this.meru(b, 7.0, -5.2, 1.0); this.candiBentar(b, 4.1, -4.6, 0.78);
      this.tembok(b, -13, -3.4, -2.6); this.tembok(b, 5.4, 13, -2.6);
      this.penjor(b, 4.9, -0.7, -1); this.penjor(b, -5.7, -0.9, 1);
      this.kolam(b, -8.6, 0.6, 1.35);
    }
    this.tree(b, -10.5, -1.5, 1.3); this.tree(b, 10.8, -1.2, 1.25); this.tree(b, 0.5, -9.5, 1.45);
    for (const [fx, fz] of [[-4.2, 5.6], [4.4, 5.8], [-7.5, 3.4], [7.8, 3.2]] as const) this.bush(b, fx, 0, fz, 1.05);
    b.build(this.sets[name]); this.clouds(this.sets[name]);
  }
  private buildKompleks() {
    const b = new Batch();
    this.ground(b);
    // v4 sinkron L03/L04/L24: dua tempat ibadah HARUS sama-sama utuh di
    // frame vertikal — Pura Gaduh (meru+candi bentar) kiri, Kemaliq
    // (bale ijuk) kanan, kolam mata air di tengah depan.
    this.meru(b, -3.6, -5.2, 1.18); this.candiBentar(b, -1.55, -4.7, 0.78);
    this.bale(b, 3.7, -5.1, 4.6, 3.2, "#e2d4b8");
    this.kolam(b, 0.15, -1.15, 1.35);
    this.tembok(b, -14, -5.2, -2.9); this.tembok(b, 5.8, 14, -2.9);
    this.penjor(b, -5.9, -0.5, 1); this.penjor(b, 6.1, -0.7, -1);
    this.tree(b, -12, -0.8, 1.35); this.tree(b, 12.4, -0.6, 1.3); this.tree(b, 0.2, -10.5, 1.5);
    for (const [fx, fz] of [[-4.6, 5.8], [4.8, 6.0]] as const) this.bush(b, fx, 0, fz, 1.1);
    b.build(this.sets.kompleks); this.clouds(this.sets.kompleks);
  }
  private buildPura() {
    const b = new Batch();
    this.ground(b);
    this.meru(b, -4.6, -4.2, 1.45); this.candiBentar(b, -0.9, -4.5, 0.95);
    this.bale(b, 5.6, -5.0, 5.0, 3.2);
    this.tembok(b, -13, -2.2, -2.7); this.tembok(b, 1.6, 13, -2.7);
    this.penjor(b, -3.4, -0.8, 1); this.penjor(b, 3.9, -0.6, -1);
    this.gamelan(b, 4.3, -1.7);
    this.sesaji(b, -2.5, 0.9, 1.15); this.sesaji(b, -1.3, 1.5, 0.9); this.sesaji(b, 2.2, 1.1, 1.0);
    this.tree(b, -10.8, -1.0, 1.35); this.tree(b, 10.6, -1.4, 1.25);
    b.build(this.sets.pura); this.clouds(this.sets.pura);
  }
  private buildKemaliq() {
    const b = new Batch();
    this.ground(b);
    this.bale(b, 1.8, -5.2, 7.2, 4.2, "#e2d4b8");
    this.kolam(b, -4.9, -0.6, 1.85);
    this.tembok(b, -13, -6.8, -2.9); this.tembok(b, 6.4, 13, -2.9);
    this.meru(b, -10.6, -6.4, 0.95);
    this.tree(b, -8.2, 1.6, 1.4); this.tree(b, 9.8, -0.8, 1.3); this.tree(b, 6.8, -9.8, 1.4);
    for (const [fx, fz] of [[-1.8, 5.9], [5.2, 5.7]] as const) this.bush(b, fx, 0, fz, 1.05);
    b.build(this.sets.kemaliq); this.clouds(this.sets.kemaliq);
  }
  private buildMataair() {
    const b = new Batch();
    this.ground(b);
    this.kolam(b, 0.2, 0.4, 1.65);
    this.meru(b, -7.6, -5.6, 1.05); this.bale(b, 7.4, -5.4, 5.4, 3.4, "#e2d4b8");
    this.tembok(b, -13, -4.8, -3.1); this.tembok(b, 4.6, 13, -3.1);
    this.tree(b, -4.4, -1.6, 1.55); this.tree(b, 5.2, -1.2, 1.3);
    this.sesaji(b, -2.9, 3.4, 0.95); this.sesaji(b, 3.4, 3.2, 0.9);
    b.build(this.sets.mataair); this.clouds(this.sets.mataair);
  }
  private buildFlashback() {
    const b = new Batch();
    this.ground(b, "#8a9a58");
    // pura setengah jadi DEKAT tengah-kiri (v4 L08 pembangunan terbaca):
    // alas bata, meru belum beratap penuh, perancah bambu mengelilingi
    box(b, MT("ep35brick4", plasterTex("ep35brickP4", "#9a5240")), -4.3, 0, -5.4, -1.5, 1.1, -3.1);
    box(b, M("ep35wood", "#6e4f36"), -3.75, 1.1, -4.95, -2.05, 2.5, -3.55);
    this.atapIjuk(b, -2.9, 2.5, -4.25, 2.9, 2.4, 0.9);
    const bamboo = M("ep35bamboo", "#c9b86a");
    for (const px of [-4.55, -1.25]) for (const pz of [-5.65, -2.8])
      box(b, bamboo, px - 0.06, 0, pz - 0.06, px + 0.06, 4.3, pz + 0.06);
    for (const py of [1.5, 2.9, 4.2]) {
      box(b, bamboo, -4.6, py, -5.7, -1.2, py + 0.1, -5.6);
      box(b, bamboo, -4.6, py, -2.85, -1.2, py + 0.1, -2.75);
    }
    // tumpukan bata + pasir + gerobak
    for (let i = 0; i < 18; i++) {
      const bx = -0.7 + (i % 6) * 0.52, by = Math.floor(i / 6) * 0.3;
      box(b, M("ep35brickS", "#b06a50"), bx, by, -3.4 + (i % 2) * 0.3, bx + 0.46, by + 0.27, -3.08 + (i % 2) * 0.3);
    }
    const sand = new THREE.ConeGeometry(1.15, 0.85, 16);
    b.add(sand, M("ep35sand", "#d8c49a"), new THREE.Matrix4().makeTranslation(2.6, 0.42, -3.2));
    this.bale(b, 7.6, -5.4, 5.2, 3.4, "#ddd0b2");
    this.kolam(b, 4.6, -0.9, 1.45);
    this.tembok(b, -13, -7.6, -2.7, 1.05); this.tembok(b, 6.8, 13, -2.7, 1.05);
    this.tree(b, -10.6, -0.8, 1.3); this.tree(b, 11.2, -1.0, 1.25);
    b.build(this.sets.flashback); this.clouds(this.sets.flashback);
  }
  private buildDapur() {
    const b = new Batch();
    // bale dapur terbuka pagi: dinding belakang, atap ijuk, meja anyam, tungku
    b.add(quad(V(-30, -0.06, 14), V(30, -0.06, 14), V(30, -0.06, -20), V(-30, -0.06, -20), 10, 6),
      MT("ep35dapurFloor", concreteTex("ep35dapurFloorT", "#b09a78")));
    box(b, MT("ep35dapurWall", plasterTex("ep35dapurP", "#e6d8ba")), -9.5, 0, -3.1, 9.5, 3.6, -2.55);
    for (const wx of [-5.2, 0, 5.2]) {
      box(b, M("ep35frame", "#4a4238"), wx - 0.95, 1.35, -2.58, wx + 0.95, 2.85, -2.48);
      box(b, MT("ep35glass", glassTex("ep35glassT", "#ffe9b8", "#c9a86a")), wx - 0.83, 1.46, -2.52, wx + 0.83, 2.74, -2.44);
      box(b, M("ep35frame", "#4a4238"), wx - 0.05, 1.4, -2.46, wx + 0.05, 2.8, -2.4);
    }
    const wood = M("ep35wood", "#6e4f36");
    for (const px of [-6.4, 6.4]) box(b, wood, px - 0.13, 0, 2.6, px + 0.13, 3.5, 2.86);
    this.atapIjuk(b, 0, 3.55, -0.2, 15.5, 8.6, 2.2);
    // meja panjang anyam + tikar
    box(b, M("ep35bench", "#a8845a"), -4.6, 0.72, 0.7, 1.6, 0.88, 2.1);
    for (const px of [-4.3, 1.3]) box(b, wood, px - 0.09, 0, 1.3, px + 0.09, 0.72, 1.5);
    b.add(quad(V(-4.4, 0.02, 4.6), V(3.2, 0.02, 4.6), V(3.2, 0.02, 2.3), V(-4.4, 0.02, 2.3), 5, 1.6),
      lam("ep35tikar", () => ({ map: fabricTex("ep35tikarF", "#c9b078"), side: THREE.DoubleSide })));
    // tungku + panci besar kanan
    box(b, M("ep35brickS", "#9a6a52"), 1.15, 0, 0.5, 2.85, 0.85, 2.2);
    const pot = new THREE.CylinderGeometry(0.78, 0.66, 0.72, 18);
    b.add(pot, M("ep35potMetal", "#5a626c"), new THREE.Matrix4().makeTranslation(2.0, 1.22, 1.35));
    const lid = new THREE.CylinderGeometry(0.82, 0.82, 0.1, 18);
    b.add(lid, M("ep35potLid", "#8d949c"), new THREE.Matrix4().makeTranslation(2.0, 1.62, 1.35));
    const fire = new THREE.ConeGeometry(0.34, 0.6, 10);
    b.add(fire, M("ep35fire", "#e8843a"), new THREE.Matrix4().makeTranslation(2.0, 0.42, 2.28));
    // keranjang daun kelapa + ketupat jadi di meja
    for (const [kx, kz] of [[-3.9, 2.9], [2.2, 3.1]] as const) {
      const bas = new THREE.CylinderGeometry(0.62, 0.48, 0.55, 14);
      b.add(bas, lam("ep35basket", () => ({ map: fabricTex("ep35basketF", "#b89a5e") })),
        new THREE.Matrix4().makeTranslation(kx, 0.28, kz));
    }
    this.tree(b, -9.8, 2.2, 1.2); this.tree(b, 10.2, 1.8, 1.15);
    b.build(this.sets.dapur); this.clouds(this.sets.dapur);
  }
  private buildGerbang() {
    const b = new Batch();
    this.ground(b);
    this.candiBentar(b, 0, -4.8, 1.5);
    this.tembok(b, -14, -2.3, -4.6, 1.9); this.tembok(b, 2.3, 14, -4.6, 1.9);
    this.meru(b, -7.8, -8.2, 1.15); this.bale(b, 8.0, -8.4, 5.6, 3.6, "#e2d4b8");
    this.penjor(b, -3.6, -1.2, 1); this.penjor(b, 3.8, -1.4, -1);
    // jalan paving arak-arakan
    b.add(quad(V(-2.6, 0.015, 9), V(2.6, 0.015, 9), V(2.6, 0.015, -4.4), V(-2.6, 0.015, -4.4), 3, 8),
      MT("ep35path", concreteTex("ep35pathT", "#c2b096")));
    this.gamelan(b, -5.6, -1.9);
    this.tree(b, -9.6, 0.8, 1.35); this.tree(b, 9.8, 0.6, 1.3);
    for (const [fx, fz] of [[-4.8, 5.4], [5.0, 5.6]] as const) this.bush(b, fx, 0, fz, 1.05);
    b.build(this.sets.gerbang); this.clouds(this.sets.gerbang);
  }
  private buildSawah() {
    const b = new Batch();
    b.add(quad(V(-42, -0.08, 16), V(42, -0.08, 16), V(42, -0.08, -36), V(-42, -0.08, -36), 14, 8),
      lam("ep35sawahBase", () => ({ map: leafTex(), color: "#8aa858" })));
    // petak sawah berundak: hijau muda + air memantulkan langit, pematang
    const greens = ["#7ab84a", "#8ac254", "#6aa83e", "#9ac86a"];
    for (let row = 0; row < 4; row++) {
      const z0 = 6.5 - row * 4.4, y = row * 0.34;
      for (let col = 0; col < 4; col++) {
        const x0 = -17 + col * 8.6 + (row % 2) * 2.2;
        const watery = (row + col) % 3 === 0;
        b.add(quad(V(x0, y, z0), V(x0 + 8.0, y, z0), V(x0 + 8.0, y, z0 - 3.9), V(x0, y, z0 - 3.9), 5, 2.4),
          watery ? lam("ep35sawahAir", () => ({ map: glassTex("ep35sawahAirT", "#cfe8d8", "#7ab89a") }))
                 : lam("ep35padi" + greens[(row + col) % 4], () => ({ map: leafTex(), color: greens[(row + col) % 4] })));
        box(b, M("ep35pematang", "#8a7a52"), x0 - 0.22, y - 0.06, z0 - 4.05, x0 + 8.2, y + 0.1, z0 - 3.82);
      }
    }
    // gubuk sawah + pohon kelapa + gunung
    box(b, M("ep35wood", "#6e4f36"), 6.4, 1.05, -6.6, 8.6, 2.3, -4.9);
    this.atapIjuk(b, 7.5, 2.3, -5.75, 3.4, 2.9, 1.25);
    for (const px of [6.6, 8.4]) box(b, M("ep35wood", "#6e4f36"), px - 0.09, 0.4, -5.1, px + 0.09, 1.1, -4.92);
    for (const [mx, mz, mr, mh] of [[-26, -46, 20, 8], [12, -50, 25, 9.5]] as const) {
      const g = new THREE.ConeGeometry(mr, mh, 24);
      b.add(g, M("ep35mount", "#6d8a6a"), new THREE.Matrix4().makeTranslation(mx, mh / 2 - 0.4, mz));
    }
    this.tree(b, -9.5, -3.4, 1.4); this.tree(b, 12.5, -2.6, 1.3);
    b.build(this.sets.sawah); this.clouds(this.sets.sawah);
  }
  private buildKebun() {
    const b = new Batch();
    this.ground(b, "#7fa055", false);
    b.add(quad(V(-14, 0.0, 8.5), V(14, 0.0, 8.5), V(14, 0.0, -6), V(-14, 0.0, -6), 10, 5),
      lam("ep35kebunTanah", () => ({ map: leafTex(), color: "#9ab86a" })));
    // pohon besar tengah (tempat gantung ketupat) + rumah kecil + pagar bambu
    this.tree(b, 2.2, -2.2, 1.7);
    // dahan mendatar jelas ke kiri dari batang (v4 L23: ketupat tergantung
    // di dahan ini pakai tali, bukan melayang)
    const branchM = M("ep35trunk", "#6e4f36");
    for (let i = 0; i < 6; i++) {
      const bx = 2.2 - i * 0.42, by = 3.55 - i * 0.09;
      const g = new THREE.CylinderGeometry(0.055, 0.075, 0.52, 7);
      b.add(g, branchM, new THREE.Matrix4().makeRotationZ(Math.PI / 2 - 0.21).setPosition(bx, by, -2.2));
    }
    this.bale(b, -7.4, -5.2, 5.0, 3.2, "#e8dcc2");
    const bamboo = M("ep35bamboo", "#b8a85e");
    for (let x = -11; x <= 11; x += 0.85) box(b, bamboo, x - 0.045, 0, 7.1, x + 0.045, 0.82, 7.22);
    box(b, bamboo, -11.2, 0.66, 7.12, 11.2, 0.75, 7.2);
    // baris tanaman kebun
    for (let row = 0; row < 3; row++) for (let i = 0; i < 9; i++) {
      const px = -8.5 + i * 2.1, pz = 3.6 - row * 2.0;
      if (Math.abs(px - 1.6) < 1.6 && row === 2) continue;
      this.bush(b, px, 0, pz, 0.72 + (i % 3) * 0.14);
    }
    this.tree(b, -11.5, -0.6, 1.25); this.tree(b, 10.8, -1.4, 1.3);
    b.build(this.sets.kebun); this.clouds(this.sets.kebun);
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
