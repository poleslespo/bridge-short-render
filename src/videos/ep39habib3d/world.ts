// Dunia 3D geometri: tanah bertekstur perspektif, pohon gumpalan daun bervolume,
// rumah kotak+atap prisma (sisi samping terlihat), masjid, pemakaman nisan
// bervolume polos, keranda tertutup kain hijau, ambulans, motor, prop bervolume.
import * as THREE from "three";
import { mat, matTex, groundTex, wallTex, roofTex, woodTex, shutterTex, boardTex, ambulanceTex } from "./tex";

let seed = 13; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
export const box = (w: number, h: number, d: number, m: THREE.Material, x = 0, y = 0, z = 0) => {
  const ms = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  ms.position.set(x, y, z); ms.castShadow = true; ms.receiveShadow = true; return ms;
};
export const cyl = (r1: number, r2: number, h: number, m: THREE.Material, x = 0, y = 0, z = 0, seg = 14) => {
  const ms = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg), m);
  ms.position.set(x, y, z); ms.castShadow = true; ms.receiveShadow = true; return ms;
};
export const sph = (r: number, m: THREE.Material, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) => {
  const ms = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), m);
  ms.position.set(x, y, z); ms.scale.set(sx, sy, sz); ms.castShadow = true; ms.receiveShadow = true; return ms;
};
const ground = (kind: "grass" | "dirt" | "asphalt" | "tile" | "sand", w = 40, d = 40, rep = 8) => {
  const ms = new THREE.Mesh(new THREE.PlaneGeometry(w, d), matTex(groundTex(kind), rep, rep));
  ms.rotation.x = -Math.PI / 2; ms.receiveShadow = true; return ms;
};
const pathStrip = (w: number, len: number, color: string, x: number, z: number, ry = 0) => {
  const ms = new THREE.Mesh(new THREE.PlaneGeometry(w, len), matTex(groundTex("dirt"), 1, 6));
  (ms.material as THREE.MeshStandardMaterial).color.set(color).lerp(new THREE.Color("#ffffff"), 0.55);
  ms.rotation.x = -Math.PI / 2; ms.rotation.z = ry; ms.position.set(x, 0.012, z); ms.receiveShadow = true; return ms;
};

export function tree(x: number, z: number, s = 1, hue = 0) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s);
  const bark = mat("#6b4a2c", 0.95);
  const trunk = cyl(0.13, 0.24, 1.9, bark, 0, 0.95, 0); trunk.rotation.z = (rnd() - 0.5) * 0.14; g.add(trunk);
  for (let i = 0; i < 4; i++) {
    const br = cyl(0.045, 0.09, 1.1, bark, 0, 1.95, 0);
    br.rotation.z = 0.6 + rnd() * 0.5; br.rotation.y = (i / 4) * Math.PI * 2 + rnd();
    br.position.x = Math.sin(br.rotation.y) * 0.3; br.position.z = Math.cos(br.rotation.y) * 0.3;
    g.add(br);
  }
  const greens = ["#3e7d32", "#4c9440", "#5da84e", "#356b2a", "#6db35c"];
  for (let i = 0; i < 26; i++) {
    const a = rnd() * Math.PI * 2, r = rnd() * 1.05, yy = 2.35 + rnd() * 1.15 - r * 0.35;
    const blob = new THREE.Mesh(new THREE.IcosahedronGeometry(0.34 + rnd() * 0.34, 1),
      new THREE.MeshStandardMaterial({ color: greens[(i + hue) % greens.length], roughness: 0.95, flatShading: true }));
    blob.position.set(Math.cos(a) * r, yy, Math.sin(a) * r * 0.85);
    blob.scale.y = 0.82; blob.castShadow = true; g.add(blob);
  }
  return g;
}
const bush = (x: number, z: number, s = 1) => {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s);
  const greens = ["#447f36", "#579c46", "#3a7030"];
  for (let i = 0; i < 9; i++) {
    const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.20 + rnd() * 0.16, 1),
      new THREE.MeshStandardMaterial({ color: greens[i % 3], roughness: 0.95, flatShading: true }));
    b.position.set((rnd() - 0.5) * 0.7, 0.28 + rnd() * 0.3, (rnd() - 0.5) * 0.5);
    b.castShadow = true; g.add(b);
  }
  return g;
};
const grassTufts = (n: number, area: [number, number, number, number]) => {
  const g = new THREE.Group();
  const gm = new THREE.MeshStandardMaterial({ color: "#579c46", roughness: 1, flatShading: true });
  for (let i = 0; i < n; i++) {
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.18 + rnd() * 0.14, 6), gm);
    c.position.set(area[0] + rnd() * (area[1] - area[0]), 0.08, area[2] + rnd() * (area[3] - area[2]));
    c.rotation.z = (rnd() - 0.5) * 0.4; g.add(c);
  }
  return g;
};
// atap prisma dua bidang
function roofPrism(w: number, h: number, d: number, m: THREE.Material) {
  const hw = w / 2, hd = d / 2;
  const v = new Float32Array([
    -hw, 0, -hd, hw, 0, -hd, 0, h, -hd,   // belakang
    hw, 0, hd, -hw, 0, hd, 0, h, hd,      // depan
    -hw, 0, hd, -hw, 0, -hd, 0, h, -hd, -hw, 0, hd, 0, h, -hd, 0, h, hd, // kiri
    hw, 0, -hd, hw, 0, hd, 0, h, hd, hw, 0, -hd, 0, h, hd, 0, h, -hd,   // kanan
  ]);
  const uv = new Float32Array(v.length / 3 * 2);
  for (let i = 0; i < uv.length; i += 2) { uv[i] = (v[(i / 2) * 3] + hw) / w * 2; uv[i + 1] = (v[(i / 2) * 3 + 2] + hd) / d * 2; }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(v, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  const ms = new THREE.Mesh(geo, m); ms.castShadow = true; ms.receiveShadow = true; return ms;
}
export function house(x: number, z: number, ry: number, s: number, wall: string, roof: string) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; g.scale.setScalar(s);
  g.add(box(2.6, 1.9, 2.2, matTex(wallTex(wall), 2, 1.4), 0, 0.95, 0));
  const rf = roofPrism(3.1, 1.05, 2.7, matTex(roofTex(roof), 2, 2)); rf.position.y = 1.9; g.add(rf);
  g.add(box(0.62, 1.25, 0.08, matTex(woodTex()), -0.55, 0.63, 1.12));
  const winM = new THREE.MeshStandardMaterial({ color: "#bfe0ea", roughness: 0.25, metalness: 0.1 });
  for (const wx of [0.55, -1.05]) {
    g.add(box(0.62, 0.72, 0.07, mat("#5d4630"), wx, 1.18, 1.11));
    g.add(box(0.52, 0.62, 0.09, winM, wx, 1.18, 1.12));
  }
  // jendela sisi samping (bukti volume)
  g.add(box(0.07, 0.66, 0.6, mat("#5d4630"), 1.31, 1.18, 0.2));
  g.add(box(0.09, 0.56, 0.5, winM, 1.32, 1.18, 0.2));
  g.add(box(2.9, 0.14, 0.7, mat("#9a8a74"), 0, 0.07, 1.35)); // teras
  for (const px of [-1.3, 1.3]) g.add(cyl(0.055, 0.055, 1.75, mat("#7a5c38"), px, 0.95, 1.6));
  const awn = box(3.0, 0.07, 0.85, matTex(roofTex(roof), 2, 1), 0, 1.86, 1.45); awn.rotation.x = 0.22; g.add(awn);
  return g;
}
const fence = (x: number, z: number, len: number, ry: number) => {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry;
  const bm = mat("#a8834f", 0.95);
  const n = Math.floor(len / 0.55);
  for (let i = 0; i <= n; i++) g.add(cyl(0.045, 0.05, 0.85, bm, -len / 2 + i * 0.55, 0.42, 0));
  for (const y of [0.32, 0.66]) { const r = cyl(0.035, 0.035, len, bm, 0, y, 0.03); r.rotation.z = Math.PI / 2; g.add(r); }
  return g;
};
const hills = () => {
  const g = new THREE.Group();
  const hm = mat("#7fa8c9", 1);
  g.add(sph(9, hm, -11, -3.4, -26, 1.4, 0.62, 1), sph(11, mat("#8fb6d4", 1), 10, -4.2, -30, 1.5, 0.6, 1), sph(7, hm, 0, -3.8, -34, 1.6, 0.55, 1));
  return g;
};
export const clouds = () => {
  const g = new THREE.Group(); const cm = mat("#ffffff", 1);
  for (let i = 0; i < 6; i++) {
    const c = new THREE.Group();
    const cx = -14 + i * 5.5 + rnd() * 2, cy = 7.5 + rnd() * 2.5, cz = -18 - rnd() * 8;
    for (let j = 0; j < 5; j++) c.add(sph(0.9 + rnd() * 0.8, cm, j * 0.95 - 1.9, rnd() * 0.4, rnd() * 0.6, 1.25, 0.62, 1));
    c.position.set(cx, cy, cz); c.traverse((o) => { (o as THREE.Mesh).castShadow = false; });
    g.add(c);
  }
  return g;
};
const nisan = (x: number, z: number, ry = 0, s = 1) => {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; g.scale.setScalar(s);
  const stone = mat("#b9bcb4", 0.9);
  g.add(box(0.34, 0.52, 0.09, stone, 0, 0.26, 0));
  const top = cyl(0.17, 0.17, 0.09, stone, 0, 0.52, 0, 18); top.rotation.x = Math.PI / 2; g.add(top);
  g.add(box(0.5, 0.09, 0.34, mat("#9aa094"), 0, 0.045, 0.05));
  // gundukan makam
  g.add(sph(0.55, matTex(groundTex("dirt"), 2, 2), 0, -0.34, 0.62, 0.85, 0.62, 1.9));
  return g;
};
const lampPost = (x: number, z: number, on: boolean) => {
  const g = new THREE.Group(); g.position.set(x, 0, z);
  g.add(cyl(0.05, 0.07, 3.1, mat("#3c444c", 0.6), 0, 1.55, 0));
  const arm = cyl(0.035, 0.035, 0.8, mat("#3c444c", 0.6), 0.35, 3.08, 0); arm.rotation.z = Math.PI / 2; g.add(arm);
  const bulb = sph(0.11, new THREE.MeshStandardMaterial({ color: on ? "#ffe9a8" : "#d8dee2", emissive: on ? "#ffca55" : "#000000", emissiveIntensity: on ? 2.2 : 0 }), 0.72, 3.0, 0);
  bulb.castShadow = false; g.add(bulb);
  return g;
};

export type SetName = "ruang" | "gang" | "makam" | "malioboro" | "emperan" | "rumah" | "kali" | "masjid" | "panti" | "ruangPanti";
export function makeSets(): Record<SetName, THREE.Group> {
  const sets = {} as Record<SetName, THREE.Group>;
  // ---------- ruang malam (interior sudut) ----------
  {
    const g = new THREE.Group();
    const fl = ground("tile", 16, 16, 5); fl.position.z = 1; g.add(fl);
    const wallM = matTex(wallTex("#cdbfa4"), 3, 2);
    g.add(box(9, 4.2, 0.25, wallM, 0, 2.1, -2.6));
    g.add(box(0.25, 4.2, 8, matTex(wallTex("#bfb096"), 3, 2), -3.1, 2.1, 0.6));
    // jendela malam + bulan
    g.add(box(1.15, 1.45, 0.1, mat("#5d4630"), 1.55, 2.15, -2.45));
    const night = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.3), new THREE.MeshBasicMaterial({ color: "#16263f" }));
    night.position.set(1.55, 2.15, -2.39); g.add(night);
    const moon = sph(0.13, new THREE.MeshBasicMaterial({ color: "#f4ecd2" }), 1.82, 2.5, -2.36); moon.castShadow = false; g.add(moon);
    g.add(box(0.06, 1.3, 0.06, mat("#5d4630"), 1.55, 2.15, -2.37), box(1.0, 0.06, 0.06, mat("#5d4630"), 1.55, 2.15, -2.37));
    // kasur + bantal + selimut
    g.add(box(2.1, 0.34, 1.05, matTex(woodTex()), -0.85, 0.28, -1.55));
    g.add(box(2.0, 0.20, 0.95, mat("#e8e2d2"), -0.85, 0.55, -1.55));
    g.add(box(1.25, 0.13, 0.98, mat("#2e6b6b"), -0.5, 0.66, -1.55));
    g.add(box(0.55, 0.16, 0.7, mat("#f4efe2"), -1.55, 0.68, -1.55));
    g.add(box(0.12, 0.95, 1.05, matTex(woodTex()), -1.95, 0.48, -1.55));
    // meja kecil + lampu + gelas
    g.add(box(0.85, 0.07, 0.6, matTex(woodTex()), 1.15, 0.72, -1.9));
    for (const [lx, lz] of [[0.8, -2.12], [1.5, -2.12], [0.8, -1.68], [1.5, -1.68]]) g.add(cyl(0.035, 0.035, 0.72, mat("#6b4a2c"), lx, 0.36, lz));
    g.add(cyl(0.05, 0.09, 0.34, mat("#8a6238"), 1.32, 0.93, -1.95));
    const shade = cyl(0.13, 0.20, 0.26, new THREE.MeshStandardMaterial({ color: "#ffd98a", emissive: "#ffb84d", emissiveIntensity: 1.4 }), 1.32, 1.2, -1.95);
    shade.castShadow = false; g.add(shade);
    g.add(cyl(0.055, 0.045, 0.14, mat("#bfe0ea", 0.3), 0.92, 0.83, -1.85));
    // lemari + sajadah tergulung + kalender polos
    g.add(box(1.0, 2.0, 0.55, matTex(woodTex()), -2.55, 1.0, -2.2));
    g.add(box(0.7, 0.9, 0.05, mat("#f0ead8"), -0.6, 2.35, -2.45));
    g.add(box(0.58, 0.22, 0.06, mat("#b03a2e"), -0.6, 2.68, -2.44));
    const rug = box(1.5, 0.03, 0.95, mat("#7a3b4f"), 0.35, 0.02, -0.55); rug.rotation.y = 0.12; g.add(rug);
    sets.ruang = g;
  }
  // ---------- gang kampung ----------
  {
    const g = new THREE.Group();
    g.add(ground("grass", 44, 44, 10));
    g.add(pathStrip(2.2, 30, "#d8bc8e", 0, -6, 0.06));
    g.add(house(-3.4, -4.6, 0.35, 1.15, "#e8dcc0", "#b5533c"), house(3.6, -5.4, -0.4, 1.25, "#dfe8d8", "#8a4a3a"),
      house(-4.6, -9.5, 0.2, 1.35, "#f0e2c8", "#a84e38"), house(4.8, -10.5, -0.25, 1.4, "#e2d4e8", "#7a4a52"),
      house(0.4, -14, 0.05, 1.5, "#eadfc6", "#b5533c"));
    g.add(tree(-2.9, -2.6, 1.15), tree(3.1, -3.2, 0.95, 2), tree(-4.2, -7.5, 1.3, 1), tree(4.4, -8, 1.2, 3));
    g.add(bush(-1.9, -1.4, 1.1), bush(2.0, -1.8, 1), bush(-2.4, 1.6, 0.9), bush(2.5, 1.2, 0.85));
    g.add(fence(-2.2, -3.4, 3.4, 0.5), fence(2.4, -4.2, 3.6, -0.45));
    g.add(grassTufts(70, [-4, 4, -6, 0.6]), hills(), clouds());
    sets.gang = g;
  }
  // ---------- pemakaman ----------
  {
    const g = new THREE.Group();
    g.add(ground("grass", 44, 44, 10));
    g.add(pathStrip(1.7, 26, "#b99a68", 0.2, -5, -0.05));
    let k = 0;
    for (const zz of [-2.6, -4.4, -6.4]) for (const xx of [-3.3, -2.2, -1.15, 1.35, 2.45, 3.55]) {
      if ((k++) % 5 === 3) continue;
      g.add(nisan(xx + (rnd() - 0.5) * 0.15, zz + (rnd() - 0.5) * 0.3, (rnd() - 0.5) * 0.25, 0.92 + rnd() * 0.2));
    }
    g.add(nisan(-1.55, -1.15, 0.18, 1.05), nisan(1.8, -1.35, -0.15, 1.0));
    g.add(tree(-3.2, -3.4, 1.35), tree(3.4, -4.2, 1.2, 2), tree(-4.6, -8, 1.5, 1), tree(4.8, -8.6, 1.45, 3), tree(0.2, -11, 1.6, 4));
    g.add(bush(-2.1, 1.5, 1), bush(2.3, 1.3, 0.95), bush(-2.6, -1.2, 0.9));
    g.add(grassTufts(90, [-4.5, 4.5, -7, 0.6]), hills(), clouds());
    sets.makam = g;
  }
  // ---------- Malioboro ----------
  {
    const g = new THREE.Group();
    const road = ground("asphalt", 44, 44, 10); g.add(road);
    const walk = box(30, 0.09, 2.6, matTex(groundTex("tile"), 12, 1), 0, 0.045, -2.5); g.add(walk);
    for (let i = 0; i < 7; i++) g.add(box(1.1, 0.015, 0.16, mat("#e8e8e8"), -9 + i * 3, 0.012, 1.15));
    const shopCols = ["#e8c9a0", "#cfe0e8", "#f0dcc0", "#e2d4e8", "#d8e8d0", "#f4e2c8"];
    for (let i = 0; i < 5; i++) {
      const x = -6.4 + i * 3.2, hgt = 2.6 + (i % 3) * 0.5;
      g.add(box(3.0, hgt, 2.4, matTex(wallTex(shopCols[i]), 2, 2), x, hgt / 2, -5.2));
      g.add(box(3.1, 0.35, 2.6, mat(["#b5533c", "#2e6b8a", "#c9a227", "#7a3b4f", "#2e7d74"][i]), x, hgt + 0.17, -5.2));
      g.add(box(2.2, 1.7, 0.1, matTex(shutterTex(), 2, 1.4), x, 0.95, -3.95));
      g.add(box(2.5, 0.55, 0.12, mat(["#d1603d", "#2f5d8a", "#e0b83c", "#8e2f4f", "#2e7d74"][i]), x, 2.15, -3.92));
      const awn = box(2.7, 0.06, 0.9, mat(["#c9542e", "#274e73", "#b08d1e", "#7a2a42", "#25665e"][i]), x, 1.95, -3.55);
      awn.rotation.x = 0.3; g.add(awn);
    }
    g.add(lampPost(-2.6, -3.3, false), lampPost(2.8, -3.3, false));
    g.add(tree(-3.6, -3.6, 0.85), tree(3.9, -3.8, 0.8, 2), hills(), clouds());
    sets.malioboro = g;
  }
  // ---------- emperan toko ----------
  {
    const g = new THREE.Group();
    g.add(ground("asphalt", 40, 40, 9));
    g.add(box(24, 0.1, 3.4, matTex(groundTex("tile"), 10, 1.4), 0, 0.05, -2.2));
    g.add(box(11, 3.6, 2.6, matTex(wallTex("#e4d6ba"), 4, 2), 0, 1.8, -5.4));
    g.add(box(3.4, 2.3, 0.12, matTex(shutterTex(), 2.4, 1.8), -1.9, 1.25, -4.05));
    g.add(box(2.6, 2.3, 0.12, matTex(shutterTex(), 2, 1.8), 1.7, 1.25, -4.05));
    g.add(box(5.6, 0.7, 0.14, mat("#2e6b8a"), 0, 3.05, -4.02));
    const awn = box(7.2, 0.07, 1.5, mat("#c9542e"), 0, 2.62, -3.4); awn.rotation.x = 0.28; g.add(awn);
    for (const px of [-3.4, 3.4]) g.add(cyl(0.05, 0.05, 2.45, mat("#6b4a2c"), px, 1.22, -2.85));
    g.add(tree(3.8, -3.4, 0.9), bush(-3.2, -2.9, 0.9), lampPost(-3.1, -2.6, true), clouds());
    sets.emperan = g;
  }
  // ---------- rumah / halaman Hafara ----------
  {
    const g = new THREE.Group();
    g.add(ground("grass", 44, 44, 10));
    g.add(pathStrip(2.0, 24, "#c7a06b", 0, -4, 0.03));
    const big = house(-0.4, -6.2, 0.14, 1.65, "#f0e6cc", "#2e7d74"); g.add(big);
    g.add(house(-4.8, -8.5, 0.4, 1.3, "#e8dcc0", "#b5533c"), house(4.6, -9, -0.35, 1.35, "#dfe8d8", "#8a4a3a"));
    g.add(tree(-3.1, -3.0, 1.2), tree(3.3, -3.6, 1.05, 2), tree(4.6, -6.5, 1.3, 1));
    g.add(bush(-2.0, -1.5, 1.05), bush(2.15, -1.7, 1), bush(-2.5, 1.5, 0.9), bush(2.6, 1.4, 0.85));
    g.add(fence(-2.6, -4.4, 3.2, 0.35), fence(2.7, -4.6, 3.2, -0.35));
    g.add(grassTufts(70, [-4, 4, -6, 0.6]), hills(), clouds());
    sets.rumah = g;
  }
  // ---------- pinggir kali ----------
  {
    const g = new THREE.Group();
    g.add(ground("grass", 44, 44, 10));
    const bank = box(30, 0.5, 3.2, matTex(groundTex("dirt"), 8, 1), 0, -0.12, -3.4); bank.rotation.x = 0.16; g.add(bank);
    const water = new THREE.Mesh(new THREE.PlaneGeometry(34, 7),
      new THREE.MeshStandardMaterial({ color: "#3d7ea6", roughness: 0.18, metalness: 0.05 }));
    water.rotation.x = -Math.PI / 2; water.position.set(0, -0.34, -7.6); water.receiveShadow = true; g.add(water);
    for (let i = 0; i < 14; i++) {
      const rip = box(0.7 + rnd() * 1.1, 0.012, 0.07, new THREE.MeshBasicMaterial({ color: "#bfe0ea", transparent: true, opacity: 0.55 }),
        -7 + rnd() * 14, -0.32, -5.4 - rnd() * 4);
      rip.castShadow = false; g.add(rip);
    }
    g.add(pathStrip(2.2, 22, "#b99a68", 0, -1, 0.1));
    for (let i = 0; i < 16; i++) g.add(sph(0.14 + rnd() * 0.22, mat("#8a8d88"), -5 + rnd() * 10, 0.02, -2.6 - rnd() * 1.6, 1, 0.65, 1));
    g.add(tree(-3.4, -4.4, 1.25), tree(3.6, -4.8, 1.1, 2), tree(-5, -9, 1.5, 1), tree(5.2, -9.5, 1.45, 3), tree(0.5, -12, 1.6, 4));
    g.add(bush(-2.2, 1.5, 1), bush(2.4, 1.3, 0.9));
    // tempat sampah bervolume
    const bin = new THREE.Group(); bin.position.set(1.75, 0, -1.7);
    bin.add(cyl(0.34, 0.28, 0.78, mat("#3f7f5a", 0.7), 0, 0.39, 0, 18));
    bin.add(cyl(0.38, 0.38, 0.09, mat("#2e5d42", 0.7), 0, 0.82, 0, 18));
    bin.add(sph(0.13, mat("#d8d2c2"), 0.42, 0.07, 0.25), sph(0.10, mat("#c9c2ae"), -0.4, 0.05, 0.32));
    g.add(bin);
    g.add(grassTufts(80, [-4.5, 4.5, -4, 0.6]), hills(), clouds());
    sets.kali = g;
  }
  // ---------- masjid + makam samping ----------
  {
    const g = new THREE.Group();
    g.add(ground("grass", 44, 44, 10));
    g.add(pathStrip(2.4, 26, "#c7a06b", 0, -5, -0.04));
    const msj = new THREE.Group(); msj.position.set(-1.7, 0, -8.6); msj.rotation.y = 0.22;
    msj.add(box(5.2, 2.9, 4.2, matTex(wallTex("#f2ecd8"), 3, 1.8), 0, 1.45, 0));
    const rf = roofPrism(5.9, 1.5, 4.9, matTex(roofTex("#2e6b6b"), 3, 3)); rf.position.y = 2.9; msj.add(rf);
    const dome = sph(1.05, mat("#2e8a7a", 0.45), 0, 4.35, 0, 1, 0.92, 1); msj.add(dome);
    msj.add(cyl(0.05, 0.09, 0.7, mat("#d9b84a", 0.35), 0, 5.55, 0));
    msj.add(sph(0.13, mat("#d9b84a", 0.35), 0, 5.95, 0));
    const winM = new THREE.MeshStandardMaterial({ color: "#9fd4c8", roughness: 0.25 });
    for (const wx of [-1.7, 0, 1.7]) {
      msj.add(box(0.85, 1.7, 0.1, mat("#2e6b6b"), wx, 1.35, 2.12));
      msj.add(box(0.7, 1.55, 0.12, winM, wx, 1.35, 2.13));
      const arch = cyl(0.35, 0.35, 0.12, winM, wx, 2.12, 2.13, 18); arch.rotation.x = Math.PI / 2; msj.add(arch);
    }
    msj.add(box(0.1, 1.5, 0.85, mat("#2e6b6b"), 2.62, 1.3, 0.4));
    msj.add(box(0.12, 1.35, 0.7, winM, 2.63, 1.3, 0.4));
    // menara
    const min = new THREE.Group(); min.position.set(3.6, 0, 0.6);
    min.add(cyl(0.42, 0.55, 4.6, matTex(wallTex("#f2ecd8"), 2, 3), 0, 2.3, 0, 18));
    min.add(cyl(0.62, 0.62, 0.22, mat("#2e6b6b"), 0, 4.05, 0, 18));
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.62, 1.25, 18), mat("#2e8a7a", 0.5));
    cone.position.y = 5.25; cone.castShadow = true; min.add(cone);
    min.add(sph(0.11, mat("#d9b84a", 0.35), 0, 6.0, 0));
    msj.add(min);
    g.add(msj);
    let k = 0;
    for (const zz of [-3.4, -5.0]) for (const xx of [1.6, 2.6, 3.6, -3.6, -2.6]) { if ((k++) % 4 === 2) continue; g.add(nisan(xx, zz, (rnd() - 0.5) * 0.2, 0.95)); }
    g.add(tree(3.5, -3.2, 1.15), tree(-3.8, -4.6, 1.25, 2), bush(-2.2, 1.5, 1), bush(2.4, 1.4, 0.9));
    g.add(grassTufts(70, [-4.5, 4.5, -6, 0.6]), hills(), clouds());
    sets.masjid = g;
  }
  // ---------- panti (halaman besar) ----------
  {
    const g = new THREE.Group();
    g.add(ground("grass", 44, 44, 10));
    g.add(pathStrip(3.0, 26, "#c7a06b", 0, -5, 0.02));
    const big = house(0, -7.4, 0.10, 2.0, "#f0e6cc", "#2e7d74"); g.add(big);
    g.add(house(-5.2, -9.5, 0.4, 1.4, "#e8dcc0", "#b5533c"), house(5.4, -10, -0.35, 1.45, "#dfe8d8", "#8a4a3a"));
    // tiang jemuran + kain
    const jemur = new THREE.Group(); jemur.position.set(2.05, 0, -2.7); jemur.rotation.y = -0.4;
    for (const px of [-1.1, 1.1]) jemur.add(cyl(0.04, 0.04, 1.7, mat("#7a5c38"), px, 0.85, 0));
    const line = cyl(0.012, 0.012, 2.2, mat("#444444"), 0, 1.62, 0); line.rotation.z = Math.PI / 2; jemur.add(line);
    const clothCols = ["#d1603d", "#2f5d8a", "#e8e2d2", "#4c956c"];
    clothCols.forEach((c, i) => jemur.add(box(0.48, 0.62, 0.03, mat(c, 0.95), -0.82 + i * 0.55, 1.28, 0)));
    g.add(jemur);
    g.add(tree(-3.4, -3.4, 1.25), tree(3.8, -4.4, 1.1, 2), bush(-2.2, 1.6, 1), bush(2.5, 1.5, 0.9));
    g.add(grassTufts(70, [-4.5, 4.5, -6, 0.6]), hills(), clouds());
    sets.panti = g;
  }
  // ---------- ruang panti (interior) ----------
  {
    const g = new THREE.Group();
    const fl = ground("tile", 18, 18, 6); fl.position.z = 1; g.add(fl);
    g.add(box(10, 4.4, 0.25, matTex(wallTex("#d8e2d2"), 4, 2), 0, 2.2, -3.1));
    g.add(box(0.25, 4.4, 9, matTex(wallTex("#cbd8c2"), 4, 2), -3.6, 2.2, 0.4));
    g.add(box(0.25, 4.4, 9, matTex(wallTex("#cbd8c2"), 4, 2), 3.9, 2.2, 0.4));
    const winM = new THREE.MeshStandardMaterial({ color: "#cfeaf2", emissive: "#9fc8d8", emissiveIntensity: 0.35, roughness: 0.3 });
    for (const wx of [-1.9, 1.9]) {
      g.add(box(1.3, 1.6, 0.1, mat("#5d4630"), wx, 2.3, -2.95));
      g.add(box(1.15, 1.45, 0.12, winM, wx, 2.3, -2.94));
      g.add(box(0.06, 1.45, 0.06, mat("#5d4630"), wx, 2.3, -2.9));
    }
    // deretan kasur
    const blanketCols = ["#2e6b8a", "#7a3b4f", "#2e7d74", "#b5533c"];
    [-2.45, -0.85, 0.85, 2.45].forEach((bx, i) => {
      g.add(box(1.35, 0.32, 2.0, matTex(woodTex()), bx, 0.26, -1.95));
      g.add(box(1.25, 0.18, 1.9, mat("#ece6d6"), bx, 0.5, -1.95));
      g.add(box(1.27, 0.12, 1.15, mat(blanketCols[i]), bx, 0.58, -1.62));
      g.add(box(0.8, 0.15, 0.45, mat("#f6f1e2"), bx, 0.62, -2.62));
    });
    // meja makan panjang
    g.add(box(0.95, 0.08, 2.6, matTex(woodTex()), -2.75, 0.74, -0.6));
    for (const [lx, lz] of [[-3.1, -1.8], [-2.4, -1.8], [-3.1, 0.6], [-2.4, 0.6]]) g.add(cyl(0.04, 0.04, 0.74, mat("#6b4a2c"), lx, 0.37, lz));
    sets.ruangPanti = g;
  }
  return sets;
}

// ---------------- PROP ----------------
export function makeKeranda() {
  const g = new THREE.Group();
  const wood = matTex(woodTex());
  g.add(box(1.65, 0.16, 0.62, wood, 0, 0, 0));
  // kain hijau tertutup bervolume (jenazah tidak pernah tampil)
  const cloth = sph(0.5, mat("#1e6b3a", 0.95), 0, 0.13, 0, 1.62, 0.62, 0.66); g.add(cloth);
  g.add(box(1.58, 0.30, 0.66, mat("#175c31", 0.95), 0, -0.02, 0));
  const trim = box(1.62, 0.05, 0.68, mat("#d9b84a", 0.6), 0, -0.16, 0); g.add(trim);
  for (const pz of [-0.38, 0.38]) {
    const pole = cyl(0.035, 0.035, 2.15, wood, 0, -0.10, pz); pole.rotation.z = Math.PI / 2; g.add(pole);
  }
  for (const lx of [-0.7, 0.7]) for (const lz of [-0.24, 0.24]) g.add(cyl(0.035, 0.035, 0.42, wood, lx, -0.38, lz));
  g.userData.cloth = cloth;
  return g;
}
export function makeAmbulance() {
  const g = new THREE.Group();
  const side = matTex(ambulanceTex(), 1, 1, 0.5);
  const bodyM = [side, side, mat("#eef2f3", 0.5), mat("#d8dee2", 0.6), mat("#f4f6f7", 0.5), mat("#f4f6f7", 0.5)];
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.55, 1.18, 1.12), bodyM);
  body.position.set(-0.25, 0.98, 0); body.castShadow = true; g.add(body);
  const cab = box(0.85, 0.78, 1.06, mat("#f4f6f7", 0.5), 1.35, 0.78, 0); g.add(cab);
  const shield = box(0.5, 0.52, 0.96, new THREE.MeshStandardMaterial({ color: "#9fd0e0", roughness: 0.2 }), 1.62, 1.02, 0);
  shield.rotation.z = -0.35; g.add(shield);
  g.add(box(0.55, 0.4, 0.04, new THREE.MeshStandardMaterial({ color: "#9fd0e0", roughness: 0.2 }), 1.30, 1.02, 0.54));
  g.add(box(0.55, 0.4, 0.04, new THREE.MeshStandardMaterial({ color: "#9fd0e0", roughness: 0.2 }), 1.30, 1.02, -0.54));
  // pintu belakang terbuka (panel miring)
  const door = box(0.05, 1.05, 0.52, mat("#eef2f3", 0.5), -1.62, 0.98, 0.52); door.rotation.y = 0.9; g.add(door);
  g.add(box(0.06, 1.0, 0.95, mat("#3a4148", 0.8), -1.54, 0.98, 0));
  // lampu rotator
  const rot = box(0.34, 0.13, 0.2, new THREE.MeshStandardMaterial({ color: "#d32f2f", emissive: "#d32f2f", emissiveIntensity: 1.2 }), 0.9, 1.66, 0);
  g.add(rot); g.userData.rotator = rot;
  const wheelM = mat("#22262a", 0.9), hubM = mat("#c8ccd0", 0.4);
  for (const [wx, wz] of [[-0.95, 0.56], [1.25, 0.56], [-0.95, -0.56], [1.25, -0.56]]) {
    const w = cyl(0.30, 0.30, 0.16, wheelM, wx, 0.30, wz, 22); w.rotation.x = Math.PI / 2; g.add(w);
    const hub = cyl(0.13, 0.13, 0.18, hubM, wx, 0.30, wz, 16); hub.rotation.x = Math.PI / 2; g.add(hub);
  }
  g.add(box(3.5, 0.16, 1.0, mat("#3a4148", 0.7), 0.15, 0.36, 0));
  return g;
}
export function makeMotor() {
  const g = new THREE.Group();
  const red = mat("#b03a2e", 0.4), dark = mat("#26292e", 0.8);
  for (const wx of [-0.55, 0.55]) {
    const w = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.075, 10, 24), dark);
    w.position.set(wx, 0.30, 0); w.castShadow = true; g.add(w);
    const hub = cyl(0.07, 0.07, 0.09, mat("#c8ccd0", 0.4), wx, 0.30, 0); hub.rotation.x = Math.PI / 2; g.add(hub);
    for (let i = 0; i < 3; i++) { const sp = box(0.5, 0.035, 0.03, mat("#9aa0a6", 0.4), wx, 0.30, 0); sp.rotation.z = i * Math.PI / 3; g.add(sp); }
  }
  const bodyM = sph(0.34, red, 0.05, 0.52, 0, 1.9, 0.75, 0.62); g.add(bodyM);
  g.add(box(0.72, 0.13, 0.30, dark, -0.28, 0.78, 0)); // jok
  const shieldP = box(0.10, 0.62, 0.34, red, 0.52, 0.72, 0); shieldP.rotation.z = -0.28; g.add(shieldP);
  const fork = cyl(0.035, 0.035, 0.85, mat("#8a9096", 0.4), 0.60, 0.62, 0); fork.rotation.z = 0.30; g.add(fork);
  const bar = cyl(0.028, 0.028, 0.62, dark, 0.44, 1.02, 0); bar.rotation.x = Math.PI / 2; g.add(bar);
  g.add(sph(0.085, new THREE.MeshStandardMaterial({ color: "#ffe9a8", emissive: "#ffca55", emissiveIntensity: 0.9 }), 0.66, 0.88, 0));
  g.add(box(0.34, 0.30, 0.36, mat("#2c3440", 0.6), -0.72, 0.92, 0)); // box belakang
  const exh = cyl(0.045, 0.055, 0.55, mat("#b8bcc0", 0.35), -0.45, 0.34, 0.14); exh.rotation.z = Math.PI / 2 - 0.12; g.add(exh);
  return g;
}
export function makeBoard() {
  const g = new THREE.Group();
  for (const px of [-0.62, 0.62]) g.add(cyl(0.05, 0.06, 1.55, matTex(woodTex()), px, 0.72, -0.06));
  const face = matTex(boardTex("HAFARA", "RUMAH SINGGAH"), 1, 1, 0.7);
  const panel = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.78, 0.07),
    [mat("#0f3d22"), mat("#0f3d22"), mat("#0f3d22"), mat("#0f3d22"), face, mat("#0f3d22")]);
  panel.position.y = 1.28; panel.castShadow = true; g.add(panel);
  return g;
}
export const makePhone = () => {
  const g = new THREE.Group();
  g.add(box(0.085, 0.17, 0.018, mat("#1c1e24", 0.35)));
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.15),
    new THREE.MeshBasicMaterial({ color: "#bfe3ff" }));
  scr.position.z = 0.011; g.add(scr);
  return g;
};
export const makeNisanProp = () => nisan(0, 0, 0, 1.05);
