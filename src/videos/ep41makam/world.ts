// Dunia geometri 3D Ep.41: TPU Giriloyo Magelang (makam berbaris, kamboja,
// gerbang, jalur tanah) + ruang kerja paruh waktu. Semua bervolume.
import * as THREE from "three";
import { canvasTex, clothTex, mat, matTex, mesh, rnd, resetSeed, tube, limbBetween, V3 } from "./people";

function grassTex() {
  return canvasTex("rumput-makam", 512, 512, (c, w, h) => {
    c.fillStyle = "#5d8f42"; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 3200; i++) {
      c.fillStyle = ["#54843a", "#679a49", "#74a653", "#8a9a55"][i % 4];
      c.fillRect(rnd() * w, rnd() * h, 3 + rnd() * 7, 2 + rnd() * 4);
    }
    for (let i = 0; i < 30; i++) { c.fillStyle = "rgba(140,110,70,0.30)"; c.beginPath(); c.ellipse(rnd() * w, rnd() * h, 16 + rnd() * 42, 8 + rnd() * 16, rnd() * 3, 0, 7); c.fill(); }
  }, 16, 16);
}
function dirtTex() {
  return canvasTex("tanah-jalur", 256, 256, (c, w, h) => {
    c.fillStyle = "#a8835c"; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 1400; i++) { c.fillStyle = ["#97744e", "#ba9668", "#8a6a44", "#c4a678"][i % 4]; c.fillRect(rnd() * w, rnd() * h, 4, 3); }
  }, 2, 10);
}
function tileTex(base: string) {
  return canvasTex(`keramik-${base}`, 256, 256, (c, w, h) => {
    c.fillStyle = base; c.fillRect(0, 0, w, h);
    c.strokeStyle = "rgba(255,255,255,0.34)"; c.lineWidth = 2;
    for (let i = 0; i <= 4; i++) {
      c.beginPath(); c.moveTo(i * 64, 0); c.lineTo(i * 64, h); c.stroke();
      c.beginPath(); c.moveTo(0, i * 64); c.lineTo(w, i * 64); c.stroke();
    }
    for (let i = 0; i < 300; i++) { c.fillStyle = "rgba(0,0,0,0.07)"; c.fillRect(rnd() * w, rnd() * h, 6, 3); }
  }, 1, 2);
}
function wallTex(base: string) {
  return canvasTex(`dinding41-${base}`, 256, 256, (c, w, h) => {
    c.fillStyle = base; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 500; i++) { c.fillStyle = "rgba(0,0,0,0.05)"; c.fillRect(rnd() * w, rnd() * h, 8, 3); }
    c.fillStyle = "rgba(90,70,50,0.18)"; c.fillRect(0, h - 26, w, 26);
  }, 2, 1);
}
export function prismRoof(w: number, h: number, d: number, m: THREE.Material): THREE.Mesh {
  const shape = new THREE.Shape();
  shape.moveTo(-w / 2, 0); shape.lineTo(w / 2, 0); shape.lineTo(0, h); shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false });
  geo.translate(0, 0, -d / 2);
  return mesh(geo, m);
}
const leafMats = ["#3e7d2e", "#4c8f36", "#5da243", "#6fb34e", "#35702a"].map((c) => mat(c, 0.95, { flatShading: true }));
export function tree(scale = 1, blobs = 24): THREE.Group {
  const g = new THREE.Group();
  const trunkM = mat("#6b4a2e", 0.95);
  const trunk = mesh(new THREE.CylinderGeometry(0.13, 0.25, 2.4, 9), trunkM, 0, 1.2, 0);
  trunk.rotation.z = (rnd() - 0.5) * 0.10; g.add(trunk);
  for (let i = 0; i < 4; i++) {
    const br = tube(0.055, trunkM);
    limbBetween(br, V3(0, 2.0 + rnd() * 0.4, 0), V3((rnd() - 0.5) * 2.0, 2.9 + rnd() * 0.7, (rnd() - 0.5) * 2.0));
    g.add(br);
  }
  for (let i = 0; i < blobs; i++) {
    const a = rnd() * Math.PI * 2, r = rnd() * 1.3, y = 2.95 + rnd() * 1.4 - r * 0.28;
    const b = mesh(new THREE.IcosahedronGeometry(0.42 + rnd() * 0.44, 1), leafMats[i % leafMats.length],
      Math.cos(a) * r, y, Math.sin(a) * r);
    b.scale.y = 0.82 + rnd() * 0.25; g.add(b);
  }
  g.scale.setScalar(scale);
  return g;
}
/** Kamboja pemakaman: batang bercabang gemuk, daun memanjang jarang, bunga putih-kuning. */
export function frangipani(scale = 1): THREE.Group {
  const g = new THREE.Group();
  const bark = mat("#7a6a58", 0.95);
  const trunk = mesh(new THREE.CylinderGeometry(0.11, 0.21, 1.7, 10), bark, 0, 0.85, 0);
  trunk.rotation.z = (rnd() - 0.5) * 0.14; g.add(trunk);
  const tips: THREE.Vector3[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + rnd() * 0.5;
    const tip = V3(Math.cos(a) * (0.9 + rnd() * 0.6), 2.5 + rnd() * 0.8, Math.sin(a) * (0.9 + rnd() * 0.6));
    const br = tube(0.058, bark);
    limbBetween(br, V3(0, 1.55, 0), tip); g.add(br); tips.push(tip);
    const br2 = tube(0.036, bark);
    const tip2 = tip.clone().add(V3((rnd() - 0.5) * 0.9, 0.45 + rnd() * 0.3, (rnd() - 0.5) * 0.9));
    limbBetween(br2, tip, tip2); g.add(br2); tips.push(tip2);
  }
  const leafM = mat("#4c8f36", 0.9, { flatShading: true });
  const flowerM = mat("#fdf6e3", 0.8), centerM = mat("#f0c94a", 0.8);
  for (const tip of tips) {
    for (let i = 0; i < 7; i++) {
      const leaf = mesh(new THREE.ConeGeometry(0.055, 0.42, 6), leafM,
        tip.x + (rnd() - 0.5) * 0.35, tip.y + rnd() * 0.22, tip.z + (rnd() - 0.5) * 0.35, false);
      leaf.rotation.set(rnd() * 1.6 - 0.8, rnd() * 3, rnd() * 1.6 - 0.8); g.add(leaf);
    }
    for (let i = 0; i < 3; i++) {
      const f = mesh(new THREE.SphereGeometry(0.055, 8, 6), flowerM,
        tip.x + (rnd() - 0.5) * 0.5, tip.y + 0.12 + rnd() * 0.2, tip.z + (rnd() - 0.5) * 0.5, false);
      f.scale.y = 0.55; g.add(f);
      g.add(mesh(new THREE.SphereGeometry(0.025, 6, 5), centerM, f.position.x, f.position.y + 0.03, f.position.z, false));
    }
  }
  g.scale.setScalar(scale);
  return g;
}
export function bush(scale = 1): THREE.Group {
  const g = new THREE.Group();
  for (let i = 0; i < 9; i++) {
    g.add(mesh(new THREE.IcosahedronGeometry(0.20 + rnd() * 0.20, 1), leafMats[i % leafMats.length],
      (rnd() - 0.5) * 0.8, 0.28 + rnd() * 0.3, (rnd() - 0.5) * 0.6));
  }
  g.scale.setScalar(scale); return g;
}
function nisanShape(w: number, h: number): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h * 0.62);
  s.quadraticCurveTo(w / 2, h, 0, h);
  s.quadraticCurveTo(-w / 2, h, -w / 2, h * 0.62);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.09, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 1 });
  geo.translate(0, 0, -0.045);
  return geo;
}
export interface GraveParts {
  group: THREE.Group; weeds: THREE.Mesh[]; leaves: THREE.Mesh[];
  moss: THREE.Mesh[]; lines: THREE.Mesh[]; flowers: THREE.Mesh[];
  slabMat: THREE.MeshStandardMaterial;
}
/** Makam yang dibersihkan hero: ilalang/daun/lumut bisa menyusut, tulisan
 *  nisan menebal, bunga muncul — transformasi sebelum-sesudah terbaca. */
export function heroGrave(kind: "muslim" | "salib" | "keramik", tile = "#31517d"): GraveParts {
  const g = new THREE.Group();
  const slabMat = matTex(tileTex(tile), 0.6) as THREE.MeshStandardMaterial;
  const soilM = mat("#6e5136", 0.98);
  const stoneM = mat("#cfd4d8", 0.7);
  const weeds: THREE.Mesh[] = [], leaves: THREE.Mesh[] = [], moss: THREE.Mesh[] = [],
    lines: THREE.Mesh[] = [], flowers: THREE.Mesh[] = [];
  if (kind === "keramik" || kind === "salib") {
    const slab = mesh(new THREE.BoxGeometry(0.95, 0.34, 1.95), slabMat, 0, 0.17, 0, true, true);
    const trim = mesh(new THREE.BoxGeometry(1.05, 0.10, 2.05), mat("#e8e2d4", 0.8), 0, 0.05, 0, false, true);
    g.add(trim, slab);
  } else {
    const mound = mesh(new THREE.SphereGeometry(0.62, 18, 12), soilM, 0, -0.18, 0, true, true);
    mound.scale.set(0.82, 0.62, 1.75); g.add(mound);
    const border = mesh(new THREE.BoxGeometry(1.05, 0.14, 2.15), mat("#9a938a", 0.9), 0, 0.07, 0, false, true);
    g.add(border);
    const top = mesh(new THREE.BoxGeometry(0.88, 0.06, 1.95), mat("#7d5f40", 0.98), 0, 0.16, 0, false, true);
    g.add(top);
  }
  if (kind === "salib") {
    const crossM = mat("#e8e2d4", 0.65);
    g.add(mesh(new THREE.BoxGeometry(0.13, 0.95, 0.10), crossM, 0, 0.80, -0.82));
    g.add(mesh(new THREE.BoxGeometry(0.55, 0.13, 0.10), crossM, 0, 1.02, -0.82));
    const plaque = mesh(new THREE.BoxGeometry(0.52, 0.34, 0.05), mat("#3a3f46", 0.5), 0, 0.52, -0.80, false);
    plaque.rotation.x = -0.25; g.add(plaque);
    for (let i = 0; i < 3; i++) {
      const ln = mesh(new THREE.BoxGeometry(0.34 - i * 0.07, 0.035, 0.012), mat("#f4ead6", 0.6), 0, 0.60 - i * 0.09, -0.765 + i * 0.022, false);
      ln.rotation.x = -0.25; lines.push(ln); g.add(ln);
    }
  } else {
    const head = mesh(nisanShape(0.46, 0.72), stoneM, 0, 0.18, -0.88);
    const foot = mesh(nisanShape(0.38, 0.55), stoneM, 0, 0.18, 0.88);
    g.add(head, foot);
    for (let i = 0; i < 3; i++) {
      const ln = mesh(new THREE.BoxGeometry(0.28 - i * 0.06, 0.024, 0.014), mat("#55504a", 0.6), 0, 0.62 - i * 0.11, -0.815, false);
      lines.push(ln); g.add(ln);
    }
    // lumut hijau di nisan kepala
    for (let i = 0; i < 6; i++) {
      const m = mesh(new THREE.SphereGeometry(0.07 + rnd() * 0.055, 8, 6),
        mat("#4c7a34", 0.98, { flatShading: true }), (rnd() - 0.5) * 0.34, 0.30 + rnd() * 0.45, -0.80, false);
      m.scale.z = 0.35; moss.push(m); g.add(m);
    }
  }
  // ilalang tinggi menutupi makam
  const weedM = mat("#7a9a44", 0.95, { flatShading: true });
  const weedM2 = mat("#a8a356", 0.95, { flatShading: true });
  for (let i = 0; i < 30; i++) {
    const hgt = 0.55 + rnd() * 0.5;
    const w = mesh(new THREE.ConeGeometry(0.042, hgt, 5), i % 2 ? weedM : weedM2,
      (rnd() - 0.5) * 0.95, 0.18 + hgt / 2, (rnd() - 0.5) * 1.9, false);
    w.rotation.set((rnd() - 0.5) * 0.45, 0, (rnd() - 0.5) * 0.45);
    weeds.push(w); g.add(w);
  }
  // daun kering berserakan
  for (let i = 0; i < 18; i++) {
    const lf = mesh(new THREE.CircleGeometry(0.095 + rnd() * 0.055, 7),
      mat(["#b8863c", "#9a6a34", "#c49a4e"][i % 3], 0.95, { side: THREE.DoubleSide }),
      (rnd() - 0.5) * 1.0, 0.36 + rnd() * 0.03, (rnd() - 0.5) * 1.9, false);
    lf.rotation.x = -Math.PI / 2 + (rnd() - 0.5) * 0.5; lf.rotation.z = rnd() * 3;
    leaves.push(lf); g.add(lf);
  }
  // bunga tabur (muncul saat ditabur)
  const petalCols = ["#e87ab0", "#fdf6e3", "#d63a6e", "#f0c94a", "#b07ac9"];
  for (let i = 0; i < 30; i++) {
    const f = mesh(new THREE.SphereGeometry(0.048 + rnd() * 0.022, 7, 5), mat(petalCols[i % 5], 0.85),
      (rnd() - 0.5) * 0.8, 0.38, (rnd() - 0.5) * 1.8, false);
    f.scale.y = 0.5; f.visible = false; flowers.push(f); g.add(f);
  }
  return { group: g, weeds, leaves, moss, lines, flowers, slabMat };
}
function bgGrave(kind: number): THREE.Group {
  const g = new THREE.Group();
  const tiles = ["#4a6b8a", "#8a6a58", "#4e7d6b", "#9aa0a4", "#6b7d8a", "#a89a82"];
  if (kind % 3 === 0) {
    const mound = mesh(new THREE.SphereGeometry(0.62, 14, 10), mat("#6e5136", 0.98), 0, -0.18, 0, true, true);
    mound.scale.set(0.82, 0.62, 1.75); g.add(mound);
    g.add(mesh(new THREE.BoxGeometry(1.05, 0.14, 2.15), mat("#9a938a", 0.9), 0, 0.07, 0, false, true));
    g.add(mesh(nisanShape(0.44, 0.68), mat("#cfd4d8", 0.7), 0, 0.16, -0.88));
    g.add(mesh(nisanShape(0.36, 0.52), mat("#c2c8cc", 0.7), 0, 0.16, 0.88));
  } else if (kind % 3 === 1) {
    g.add(mesh(new THREE.BoxGeometry(0.95, 0.34, 1.95), matTex(tileTex(tiles[kind % 6]), 0.6), 0, 0.17, 0, true, true));
    g.add(mesh(new THREE.BoxGeometry(0.13, 0.9, 0.10), mat("#e8e2d4", 0.65), 0, 0.78, -0.82));
    g.add(mesh(new THREE.BoxGeometry(0.52, 0.13, 0.10), mat("#e8e2d4", 0.65), 0, 0.98, -0.82));
  } else {
    g.add(mesh(new THREE.BoxGeometry(0.95, 0.30, 1.95), matTex(tileTex(tiles[(kind + 2) % 6]), 0.6), 0, 0.15, 0, true, true));
    g.add(mesh(nisanShape(0.46, 0.70), mat("#d8dde0", 0.65), 0, 0.28, -0.85));
  }
  // rumput kecil + bunga sesekali
  for (let i = 0; i < 5; i++) {
    const w = mesh(new THREE.ConeGeometry(0.05, 0.3 + rnd() * 0.3, 6), mat("#6f9a44", 0.95, { flatShading: true }),
      (rnd() - 0.5) * 1.1, 0.25, (rnd() - 0.5) * 2.0, false);
    g.add(w);
  }
  if (kind % 2 === 0) for (let i = 0; i < 6; i++)
    g.add(mesh(new THREE.SphereGeometry(0.04, 7, 5), mat(["#e87ab0", "#fdf6e3", "#f0c94a"][i % 3], 0.85),
      (rnd() - 0.5) * 0.7, 0.38, (rnd() - 0.5) * 1.6, false));
  return g;
}
export function broom(): THREE.Group {
  const g = new THREE.Group();
  const stick = mesh(new THREE.CylinderGeometry(0.018, 0.024, 1.25, 8), mat("#8a6a42", 0.9), 0, 0.35, 0, false);
  g.add(stick);
  // sapu lidi: kipas lidi cokelat pipih
  for (let i = 0; i < 13; i++) {
    const a = (i - 6) * 0.115;
    const lidi = mesh(new THREE.CylinderGeometry(0.006, 0.009, 0.62, 5), mat(i % 2 ? "#a87c44" : "#8a6534", 0.95),
      Math.sin(a) * 0.38, -0.57, 0, false);
    lidi.rotation.z = a; g.add(lidi);
  }
  const bind = mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.12, 10), mat("#5d4630", 0.9), 0, -0.28, 0, false);
  g.add(bind);
  return g;
}
export function shears(): { group: THREE.Group; bladeA: THREE.Group; bladeB: THREE.Group } {
  const g = new THREE.Group();
  const steel = mat("#d5d9de", 0.25, { metalness: 0.85 });
  const mk = (s: number) => {
    const b = new THREE.Group();
    const blade = mesh(new THREE.ConeGeometry(0.045, 0.42, 6), steel, 0, 0.24, 0, false);
    blade.scale.z = 0.35;
    const ring = mesh(new THREE.TorusGeometry(0.068, 0.021, 6, 16), mat("#c0392b", 0.6), s * 0.05, -0.12, 0, false);
    b.add(blade, ring); return b;
  };
  const bladeA = mk(-1), bladeB = mk(1);
  g.add(bladeA, bladeB);
  return { group: g, bladeA, bladeB };
}
export function brush(): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(0.13, 0.34, 0.07), mat("#2e6da4", 0.6), 0, 0, 0, false));
  g.add(mesh(new THREE.BoxGeometry(0.15, 0.07, 0.09), mat("#f0c94a", 0.6), 0, 0.20, 0, false));
  for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) {
    const br = mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.10, 5), mat("#f4ead6", 0.9),
      -0.045 + j * 0.03, -0.125 + i * 0.05, 0.075, false);
    br.rotation.x = Math.PI / 2; g.add(br);
  }
  return g;
}
export function marker(): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.30, 10), mat("#22252a", 0.5), 0, 0, 0, false));
  const tip = mesh(new THREE.ConeGeometry(0.040, 0.09, 10), mat("#111318", 0.5), 0, -0.19, 0, false);
  tip.rotation.x = Math.PI; g.add(tip);
  g.add(mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.07, 10), mat("#e8b13c", 0.6), 0, 0.13, 0, false));
  return g;
}
export function backpack(color = "#31517d"): THREE.Group {
  const g = new THREE.Group();
  const body = mesh(new THREE.BoxGeometry(0.46, 0.62, 0.28), mat(color, 0.85), 0, 0.31, 0);
  body.scale.z = 1; g.add(body);
  const top = mesh(new THREE.SphereGeometry(0.23, 14, 10), mat(color, 0.85), 0, 0.62, 0);
  top.scale.set(1, 0.55, 0.62); g.add(top);
  g.add(mesh(new THREE.BoxGeometry(0.28, 0.24, 0.10), mat("#c97b3a", 0.8), 0, 0.28, 0.18, false));
  for (const sx of [-1, 1]) {
    const strap = mesh(new THREE.TorusGeometry(0.20, 0.028, 6, 18, Math.PI), mat("#22384c", 0.85), sx * 0.13, 0.38, -0.16, false);
    strap.rotation.z = Math.PI / 2; strap.rotation.y = Math.PI / 2; g.add(strap);
  }
  return g;
}
export function flowerBasket(): THREE.Group {
  const g = new THREE.Group();
  const basket = mesh(new THREE.CylinderGeometry(0.30, 0.22, 0.34, 14, 1, true),
    matTex(clothTex("plaid", "#b08a5a", "#8a6534"), 0.95), 0, 0.17, 0);
  (basket.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
  g.add(basket);
  g.add(mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.04, 14), mat("#8a6534", 0.95), 0, 0.02, 0, false));
  const cols = ["#e8a0bc", "#fdf6e3", "#d66a8e", "#f0d98a", "#c9a8d9"];
  for (let i = 0; i < 26; i++) {
    const a = rnd() * Math.PI * 2, r = rnd() * 0.22;
    const fl = mesh(new THREE.SphereGeometry(0.028 + rnd() * 0.016, 7, 5), mat(cols[i % 5], 0.85),
      Math.cos(a) * r, 0.35 + rnd() * 0.07, Math.sin(a) * r, false); fl.scale.y = 0.6; g.add(fl);
  }
  const handle = mesh(new THREE.TorusGeometry(0.27, 0.018, 6, 20, Math.PI), mat("#8a6534", 0.9), 0, 0.34, 0, false);
  g.add(handle);
  return g;
}
export function jerrycan(): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(0.34, 0.48, 0.20), mat("#2e7d6b", 0.6), 0, 0.24, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.10, 10), mat("#22384c", 0.6), 0.10, 0.52, 0, false));
  const handle = mesh(new THREE.TorusGeometry(0.11, 0.022, 6, 16, Math.PI), mat("#22384c", 0.6), -0.05, 0.48, 0, false);
  g.add(handle);
  return g;
}
export function tripodPhone(): { group: THREE.Group; screen: THREE.Mesh } {
  const g = new THREE.Group();
  const legM = mat("#33373d", 0.5, { metalness: 0.4 });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const leg = tube(0.016, legM);
    limbBetween(leg, V3(0, 1.15, 0), V3(Math.cos(a) * 0.42, 0, Math.sin(a) * 0.42));
    g.add(leg);
  }
  g.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.35, 8), legM, 0, 1.28, 0, false));
  const phone = mesh(new THREE.BoxGeometry(0.17, 0.34, 0.025), mat("#1d2026", 0.4), 0, 1.52, 0, false);
  const screen = mesh(new THREE.BoxGeometry(0.15, 0.31, 0.006),
    mat("#bfe0f2", 0.25, { emissive: 0x9fcbe8, emissiveIntensity: 0.7 }), 0, 1.52, 0.016, false);
  const rec = mesh(new THREE.SphereGeometry(0.02, 8, 6),
    mat("#ff4444", 0.4, { emissive: 0xff2222, emissiveIntensity: 1.2 }), 0.05, 1.63, 0.02, false);
  g.add(phone, screen, rec);
  return { group: g, screen };
}
export function phoneProp(): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(0.15, 0.30, 0.025), mat("#1d2026", 0.4), 0, 0, 0, false));
  g.add(mesh(new THREE.BoxGeometry(0.13, 0.27, 0.006), mat("#bfe0f2", 0.25, { emissive: 0x9fcbe8, emissiveIntensity: 0.55 }), 0, 0, 0.016, false));
  return g;
}
export function moneyStack(n = 5): THREE.Group {
  const g = new THREE.Group();
  const billM = matTex(canvasTex("uang41", 128, 64, (c, w, h) => {
    c.fillStyle = "#7fae7a"; c.fillRect(0, 0, w, h);
    c.strokeStyle = "#3f6b3a"; c.lineWidth = 4; c.strokeRect(5, 5, w - 10, h - 10);
    c.fillStyle = "#3f6b3a"; c.beginPath(); c.arc(w / 2, h / 2, 15, 0, 7); c.fill();
  }));
  for (let i = 0; i < n; i++) {
    const b = mesh(new THREE.BoxGeometry(0.30, 0.012, 0.15), billM, (rnd() - 0.5) * 0.03, i * 0.014, (rnd() - 0.5) * 0.03, false);
    b.rotation.y = (rnd() - 0.5) * 0.35; g.add(b);
  }
  return g;
}
export function motor(color = "#31517d"): { group: THREE.Group; wheels: THREE.Mesh[] } {
  const g = new THREE.Group(); const wheels: THREE.Mesh[] = [];
  const bodyM = mat(color, 0.4, { metalness: 0.25 }), dark = mat("#22252a", 0.8);
  for (const wx of [0.52, -0.52]) {
    const w = mesh(new THREE.TorusGeometry(0.27, 0.075, 10, 24), dark, wx, 0.30, 0);
    const hub = mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.09, 12), mat("#b9bec6", 0.35, { metalness: 0.7 }), wx, 0.30, 0);
    hub.rotation.x = Math.PI / 2; g.add(w, hub); wheels.push(w);
  }
  g.add(mesh(new THREE.BoxGeometry(0.85, 0.10, 0.34), bodyM, -0.02, 0.42, 0));
  const front = mesh(new THREE.SphereGeometry(0.34, 16, 12), bodyM, 0.48, 0.72, 0); front.scale.set(0.55, 1.05, 0.62); front.rotation.z = -0.18; g.add(front);
  g.add(mesh(new THREE.BoxGeometry(0.72, 0.13, 0.36), dark, -0.28, 0.82, 0));
  const tail = mesh(new THREE.SphereGeometry(0.30, 16, 12), bodyM, -0.55, 0.62, 0); tail.scale.set(1.05, 0.72, 0.68); g.add(tail);
  const bar = mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.58, 8), mat("#3a3f46", 0.4, { metalness: 0.6 }), 0.42, 1.06, 0);
  bar.rotation.x = Math.PI / 2; g.add(bar);
  g.add(mesh(new THREE.SphereGeometry(0.085, 12, 10), mat("#fff2c4", 0.3, { emissive: 0xffe9a8, emissiveIntensity: 0.5 }), 0.66, 0.92, 0, false));
  const mirrorArm = tube(0.016, dark); limbBetween(mirrorArm, V3(0.42, 1.06, 0.26), V3(0.36, 1.28, 0.34)); g.add(mirrorArm);
  g.add(mesh(new THREE.BoxGeometry(0.05, 0.13, 0.17), dark, 0.36, 1.30, 0.35));
  return { group: g, wheels };
}
export function cat(color = "#e8a34c"): { group: THREE.Group; tail: THREE.Mesh; head: THREE.Group } {
  const g = new THREE.Group();
  const fur = mat(color, 0.9), cream = mat("#fdf6e3", 0.9);
  const body = mesh(new THREE.SphereGeometry(0.17, 16, 12), fur, 0, 0.20, 0);
  body.scale.set(0.9, 1.05, 1.25); g.add(body);
  g.add(mesh(new THREE.SphereGeometry(0.12, 12, 10), cream, 0, 0.16, 0.13));
  const head = new THREE.Group(); head.position.set(0, 0.44, 0.10);
  head.add(mesh(new THREE.SphereGeometry(0.13, 16, 12), fur));
  for (const sx of [-1, 1]) {
    const ear = mesh(new THREE.ConeGeometry(0.05, 0.11, 6), fur, sx * 0.08, 0.13, 0, false);
    ear.rotation.z = -sx * 0.25; head.add(ear);
    head.add(mesh(new THREE.SphereGeometry(0.02, 8, 6), mat("#241a14", 0.5), sx * 0.05, 0.02, 0.115, false));
  }
  head.add(mesh(new THREE.SphereGeometry(0.018, 8, 6), mat("#d66a8a", 0.6), 0, -0.03, 0.125, false));
  g.add(head);
  for (const sx of [-1, 1]) {
    const leg = mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.24, 8), fur, sx * 0.09, 0.12, 0.16);
    g.add(leg);
    g.add(mesh(new THREE.SphereGeometry(0.05, 8, 6), cream, sx * 0.09, 0.03, 0.22, false));
  }
  const tail = mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.5, 8), fur, 0.20, 0.18, -0.18);
  tail.rotation.z = -0.9; tail.rotation.x = 0.4; g.add(tail);
  return { group: g, tail, head };
}

export interface WorldParts {
  root: THREE.Group; outdoor: THREE.Group; room: THREE.Group;
  graveA: GraveParts; graveB: GraveParts; graveC: GraveParts; graveD: GraveParts;
  motherGrave: GraveParts;
  motorG: THREE.Group; motorWheels: THREE.Mesh[];
  clouds: THREE.Group[]; catG: ReturnType<typeof cat>;
}
export function buildWorld(): WorldParts {
  resetSeed(41041);
  const root = new THREE.Group();
  const outdoor = new THREE.Group(); root.add(outdoor);
  const ground = mesh(new THREE.PlaneGeometry(90, 70), matTex(grassTex(), 0.95), 0, 0, -8, false, true);
  ground.rotation.x = -Math.PI / 2; outdoor.add(ground);
  // jalur tanah tengah menyempit ke belakang
  const path = mesh(new THREE.PlaneGeometry(1.7, 30), matTex(dirtTex(), 0.95), 1.55, 0.012, -4, false, true);
  path.rotation.x = -Math.PI / 2; outdoor.add(path);
  const path2 = mesh(new THREE.PlaneGeometry(16, 1.5), matTex(dirtTex(), 0.95), 0, 0.011, 2.6, false, true);
  path2.rotation.x = -Math.PI / 2; outdoor.add(path2);

  // makam hero (dinamis) di zona aksi + makam ibu rapi
  const graveA = heroGrave("muslim"); graveA.group.position.set(-0.55, 0, -0.55); graveA.group.rotation.y = 0.10;
  const graveB = heroGrave("keramik", "#4a6b8a"); graveB.group.position.set(-0.55, 0, -0.55); graveB.group.rotation.y = 0.10;
  const graveC = heroGrave("salib", "#8a6a58"); graveC.group.position.set(-0.55, 0, -0.55); graveC.group.rotation.y = 0.10;
  const graveD = heroGrave("keramik", "#4e7d6b"); graveD.group.position.set(-0.55, 0, -0.55); graveD.group.rotation.y = 0.10;
  const motherGrave = heroGrave("keramik", "#e8e2d4");
  motherGrave.group.position.set(-1.75, 0, -0.75); motherGrave.group.rotation.y = 0.10;
  outdoor.add(graveA.group, graveB.group, graveC.group, graveD.group, motherGrave.group);

  // barisan makam latar berlapis (hindari zona aksi & jalur)
  let kind = 0;
  for (let row = 0; row < 4; row++) {
    const z = -3.1 - row * 2.5;
    for (let col = -4; col <= 4; col++) {
      const x = col * 1.85 + (row % 2) * 0.7 + (rnd() - 0.5) * 0.3;
      if (Math.abs(x - 1.55) < 1.15) continue;
      const gv = bgGrave(kind++);
      gv.position.set(x, 0, z + (rnd() - 0.5) * 0.4);
      gv.rotation.y = (rnd() - 0.5) * 0.14;
      outdoor.add(gv);
    }
  }
  for (const [x, z] of [[-4.1, -0.7], [4.9, -0.9], [-5.4, -1.2], [5.6, -1.6], [-2.9, 1.15], [4.4, 1.0]] as [number, number][]) {
    const gv = bgGrave(kind++); gv.position.set(x, 0, z); gv.rotation.y = (rnd() - 0.5) * 0.2; outdoor.add(gv);
  }
  // kamboja + pohon rindang berlapis
  for (const [x, z, sc] of [[-4.3, -3.4, 0.92], [4.1, -3.6, 0.88], [-6.4, -5.2, 1.12], [6.6, -5.6, 1.05],
    [-2.2, -7.0, 1.0], [3.4, -7.8, 1.15], [-8.2, -2.4, 1.0], [8.4, -3.0, 0.98], [0.6, -9.2, 1.2]] as [number, number, number][]) {
    const t = frangipani(sc); t.position.set(x, 0, z); outdoor.add(t);
  }
  for (const [x, z, sc] of [[-9.5, -9, 1.35], [9.6, -9.5, 1.3], [-5.5, -11.5, 1.45], [4.5, -12, 1.4], [-0.5, -14, 1.55], [12, -6, 1.2], [-12.5, -6.5, 1.25]] as [number, number, number][]) {
    const t = tree(sc, 24); t.position.set(x, 0, z); outdoor.add(t);
  }
  for (const [x, z, sc] of [[-2.6, 2.2, 0.9], [3.2, 2.4, 0.8], [-4.8, 0.6, 1], [5.2, 0.2, 0.9], [0.4, -2.0, 0.7]] as [number, number, number][]) {
    const b = bush(sc); b.position.set(x, 0, z); outdoor.add(b);
  }
  // rumput tuft instanced
  const dummy = new THREE.Object3D();
  const tufts = new THREE.InstancedMesh(new THREE.ConeGeometry(0.075, 0.24, 6), mat("#54843a", 0.95, { flatShading: true }), 300);
  for (let i = 0; i < 300; i++) {
    let x = -11 + rnd() * 22, z = 4.5 - rnd() * 18;
    if (Math.abs(x - 1.55) < 1.0 || (x > -2.6 && x < 0.6 && z > -2.0 && z < 1.2)) { x -= 6.5; z -= 2.5; }
    dummy.position.set(x, 0.13, z); dummy.rotation.set((rnd() - 0.5) * 0.3, rnd() * 3, (rnd() - 0.5) * 0.3);
    const sc = 0.7 + rnd() * 1.2; dummy.scale.set(sc, sc, sc); dummy.updateMatrix(); tufts.setMatrixAt(i, dummy.matrix);
  }
  dummy.scale.set(1, 1, 1); outdoor.add(tufts);
  // bunga kamboja jatuh di tanah
  for (let i = 0; i < 40; i++) {
    const f = mesh(new THREE.SphereGeometry(0.045, 7, 5), mat(i % 3 ? "#fdf6e3" : "#f0c94a", 0.9),
      -6 + rnd() * 12, 0.03, 3 - rnd() * 9, false);
    f.scale.y = 0.45; outdoor.add(f);
  }
  // gerbang pemakaman latar kiri + pagar besi
  const gate = new THREE.Group(); gate.position.set(-6.8, 0, -6.5); gate.rotation.y = 0.5;
  const pillarM = matTex(wallTex("#e8dcc4"));
  for (const sx of [-1.5, 1.5]) {
    gate.add(mesh(new THREE.BoxGeometry(0.55, 3.1, 0.55), pillarM, sx, 1.55, 0));
    const cap = prismRoof(0.85, 0.45, 0.85, matTex(tileTex("#8a4a34"), 0.8));
    cap.position.set(sx, 3.1, 0); cap.rotation.y = Math.PI / 4; gate.add(cap);
  }
  const arch = mesh(new THREE.BoxGeometry(3.6, 0.55, 0.4), pillarM, 0, 3.05, 0);
  gate.add(arch);
  const archTop = prismRoof(4.0, 0.6, 0.9, matTex(tileTex("#8a4a34"), 0.8));
  archTop.position.set(0, 3.32, 0); archTop.rotation.y = Math.PI / 2; gate.add(archTop);
  for (let i = 0; i < 9; i++)
    gate.add(mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.9, 6), mat("#3a4a42", 0.5, { metalness: 0.5 }), -1.2 + i * 0.3, 0.95, 0, false));
  outdoor.add(gate);
  // rumah warga jauh + bukit + awan
  for (const [x, z, ry, wall, roof, sc] of [[-11, -14, 0.35, "#f2e3c2", "#a85438", 1.15], [10.5, -14.5, -0.3, "#e3e8d8", "#6b7d8a", 1.25],
    [-6, -16.5, 0.12, "#f6e8cc", "#8a5a3a", 1.3], [6.5, -17, -0.12, "#e8d8b8", "#a85438", 1.35],
    [0.5, -19, 0.05, "#dfe8e2", "#7a6a58", 1.45], [-15, -11, 0.6, "#f2dcc2", "#96604a", 1.1]] as [number, number, number, string, string, number][]) {
    const h = new THREE.Group();
    h.add(mesh(new THREE.BoxGeometry(3.2, 2.4, 2.8), matTex(wallTex(wall)), 0, 1.2, 0));
    const rf = prismRoof(3.7, 1.3, 3.3, mat(roof, 0.9, { flatShading: true }));
    rf.position.y = 2.4; rf.rotation.y = Math.PI / 2; h.add(rf);
    // jendela + pintu terbaca (bukan kotak polos)
    for (const wx of [-0.95, 0.95]) {
      h.add(mesh(new THREE.BoxGeometry(0.62, 0.82, 0.06), mat("#5d4630", 0.8), wx, 1.45, 1.42, false));
      h.add(mesh(new THREE.BoxGeometry(0.48, 0.68, 0.07), mat("#bcd9e8", 0.35), wx, 1.45, 1.43, false));
    }
    h.add(mesh(new THREE.BoxGeometry(0.72, 1.5, 0.07), mat("#6b4a2e", 0.85), 0, 0.75, 1.42, false));
    h.position.set(x, 0, z); h.rotation.y = ry; h.scale.setScalar(sc); outdoor.add(h);
  }
  // --- v4 set dressing variatif: pagar bambu belakang, semak bunga,
  // pisang, palem, bangku, lampu taman, batu pijakan jalur ---
  const bambooM = mat("#a8a356", 0.9), bambooM2 = mat("#8a9a4e", 0.9);
  for (let i = 0; i < 46; i++) {
    const x = -10.5 + i * 0.47;
    if (x > -8.6 && x < -5.2) continue; // celah gerbang kiri
    const post = mesh(new THREE.CylinderGeometry(0.035, 0.045, 1.15 + (i % 3) * 0.12, 7),
      i % 2 ? bambooM : bambooM2, x, 0.58, -5.6 - Math.abs(x) * 0.06, false);
    post.rotation.z = (rnd() - 0.5) * 0.06; outdoor.add(post);
  }
  for (const ry of [0.42, 0.92]) {
    const rail = mesh(new THREE.CylinderGeometry(0.03, 0.03, 21, 7), bambooM2, 0, ry, -5.85, false);
    rail.rotation.z = Math.PI / 2; outdoor.add(rail);
  }
  // rumpun pisang barat + palem timur (siluet beda dari kamboja)
  for (const [x, z] of [[-6.2, -3.2], [7.0, -4.2]] as [number, number][]) {
    const g = new THREE.Group(); g.position.set(x, 0, z);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const leaf = mesh(new THREE.ConeGeometry(0.16, 1.9, 6), mat(i % 2 ? "#4c8f36" : "#5da243", 0.95, { flatShading: true }),
        Math.cos(a) * 0.55, 1.55, Math.sin(a) * 0.55, false);
      leaf.rotation.set(Math.sin(a) * 0.85, 0, -Math.cos(a) * 0.85); leaf.scale.z = 0.35; g.add(leaf);
    }
    g.add(mesh(new THREE.CylinderGeometry(0.09, 0.14, 1.5, 8), mat("#7a9a55", 0.95), 0, 0.75, 0));
    outdoor.add(g);
  }
  { // palem tinggi timur jauh
    const g = new THREE.Group(); g.position.set(9.2, 0, -7.5);
    const trunk = mesh(new THREE.CylinderGeometry(0.09, 0.16, 4.6, 8), mat("#8a7358", 0.95), 0.35, 2.3, 0);
    trunk.rotation.z = -0.14; g.add(trunk);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const fr = mesh(new THREE.ConeGeometry(0.13, 2.3, 6), mat(i % 2 ? "#3e7d2e" : "#4c8f36", 0.95, { flatShading: true }),
        0.68 + Math.cos(a) * 0.85, 4.75, Math.sin(a) * 0.85, false);
      fr.rotation.set(Math.sin(a) * 1.15, 0, -Math.cos(a) * 1.15); fr.scale.z = 0.3; g.add(fr);
    }
    outdoor.add(g);
  }
  // semak bunga warna-warni di tepi jalur & sudut (foreground hidup)
  for (const [x, z, sc] of [[-3.4, 1.9, 0.85], [3.9, 2.1, 0.8], [-5.2, -0.4, 1.0], [5.8, -0.8, 0.95], [2.9, -2.3, 0.7], [-3.0, -2.5, 0.75]] as [number, number, number][]) {
    const b = bush(sc); b.position.set(x, 0, z); outdoor.add(b);
    for (let i = 0; i < 10; i++) {
      const f = mesh(new THREE.SphereGeometry(0.05, 7, 5),
        mat(["#e87ab0", "#f0c94a", "#fdf6e3", "#d66a8e"][i % 4], 0.85),
        x + (rnd() - 0.5) * 0.85 * sc, 0.35 + rnd() * 0.4 * sc, z + (rnd() - 0.5) * 0.6 * sc, false);
      outdoor.add(f);
    }
  }
  // bangku kayu + lampu taman sisi jalur
  {
    const bench = new THREE.Group(); bench.position.set(3.35, 0, 0.65); bench.rotation.y = -0.5;
    for (const sx of [-0.55, 0.55]) bench.add(mesh(new THREE.BoxGeometry(0.09, 0.45, 0.42), mat("#6b4a2e", 0.9), sx, 0.22, 0));
    bench.add(mesh(new THREE.BoxGeometry(1.45, 0.07, 0.45), mat("#8a6a42", 0.9), 0, 0.47, 0));
    bench.add(mesh(new THREE.BoxGeometry(1.45, 0.34, 0.06), mat("#8a6a42", 0.9), 0, 0.78, -0.22));
    outdoor.add(bench);
    const lamp = new THREE.Group(); lamp.position.set(-3.75, 0, 1.15);
    lamp.add(mesh(new THREE.CylinderGeometry(0.035, 0.05, 2.3, 8), mat("#3a4a42", 0.6, { metalness: 0.4 }), 0, 1.15, 0));
    lamp.add(mesh(new THREE.SphereGeometry(0.14, 12, 10), mat("#fff2c4", 0.4, { emissive: 0xffe9a8, emissiveIntensity: 0.35 }), 0, 2.42, 0, false));
    lamp.add(mesh(new THREE.ConeGeometry(0.24, 0.18, 10), mat("#3a4a42", 0.7), 0, 2.60, 0, false));
    outdoor.add(lamp);
  }
  // batu pijakan di jalur tanah selatan
  for (let i = 0; i < 7; i++) {
    const st = mesh(new THREE.CylinderGeometry(0.30 + (i % 3) * 0.05, 0.34, 0.05, 9), mat("#b8b0a0", 0.95),
      -2.6 + i * 0.85, 0.03, 2.62 + (i % 2 ? 0.16 : -0.14), false, true);
    outdoor.add(st);
  }
  const hillM = mat("#7fa8c9", 1, { flatShading: true });
  for (const [x, z, r, hh] of [[-17, -27, 13, 5.5], [4, -31, 17, 7], [20, -26, 12, 5]] as [number, number, number, number][]) {
    const hill = mesh(new THREE.SphereGeometry(r, 20, 12), hillM, x, -r + hh, z, false);
    hill.scale.y = 0.55; outdoor.add(hill);
  }
  const clouds: THREE.Group[] = [];
  const cloudM = mat("#ffffff", 1, { flatShading: true });
  for (let i = 0; i < 6; i++) {
    const cl = new THREE.Group();
    for (let j = 0; j < 7; j++) {
      const b = mesh(new THREE.IcosahedronGeometry(0.7 + rnd() * 0.9, 1), cloudM, (j - 3) * 0.85 + rnd() * 0.4, rnd() * 0.5, rnd() * 0.8, false);
      b.scale.y = 0.55; cl.add(b);
    }
    cl.position.set(-16 + i * 6.5 + rnd() * 3, 9.5 + rnd() * 3, -20 - rnd() * 8);
    outdoor.add(cl); clouds.push(cl);
  }
  const mo = motor(); mo.group.position.set(2.6, 0, 1.9); mo.group.rotation.y = -0.5; outdoor.add(mo.group);
  const catG = cat(); catG.group.position.set(-2.35, 0, 0.55); catG.group.rotation.y = 0.6; outdoor.add(catG.group);

  // RUANG KERJA paruh waktu di x=40: sudut ruangan, meja admin + keyboard musik
  const room = new THREE.Group(); room.position.set(40, 0, 0); root.add(room);
  const floor = mesh(new THREE.PlaneGeometry(11, 9), matTex(canvasTex("lantai41", 256, 256, (c, w, h) => {
    c.fillStyle = "#d9c9a8"; c.fillRect(0, 0, w, h);
    c.strokeStyle = "#b3a07c"; c.lineWidth = 3;
    for (let i = 0; i <= 4; i++) { c.beginPath(); c.moveTo(i * 64, 0); c.lineTo(i * 64, h); c.stroke(); c.beginPath(); c.moveTo(0, i * 64); c.lineTo(w, i * 64); c.stroke(); }
  }, 4, 4), 0.9), 0, 0.01, 0, false, true);
  floor.rotation.x = -Math.PI / 2; room.add(floor);
  room.add(mesh(new THREE.BoxGeometry(11, 3.6, 0.18), matTex(wallTex("#f6ecd4")), 0, 1.8, -3.4, false, true));
  room.add(mesh(new THREE.BoxGeometry(0.18, 3.6, 9), matTex(wallTex("#eef0dc")), -3.9, 1.8, 0, false, true));
  const winGlow = matTex(canvasTex("jendela-ruang", 160, 200, (c, w, h) => { c.fillStyle = "#a8d4ee"; c.fillRect(0, 0, w, h * 0.55); c.fillStyle = "#6fa653"; c.fillRect(0, h * 0.55, w, h * 0.45); c.fillStyle = "#4c8f36"; for (let i = 0; i < 9; i++) { c.beginPath(); c.arc(15 + i * 17, h * 0.52 - (i % 3) * 12, 17, 0, 7); c.fill(); } c.fillStyle = "#fdf6e3"; c.beginPath(); c.arc(w * 0.78, h * 0.18, 15, 0, 7); c.fill(); }), 0.4);
  for (const wx of [-2.2, 0.4, 2.9]) {
    room.add(mesh(new THREE.BoxGeometry(1.25, 1.5, 0.08), mat("#7a5636", 0.8), wx, 2.05, -3.28, false));
    room.add(mesh(new THREE.BoxGeometry(1.08, 1.34, 0.09), winGlow, wx, 2.05, -3.27, false));
    room.add(mesh(new THREE.BoxGeometry(0.05, 1.34, 0.10), mat("#7a5636", 0.8), wx, 2.05, -3.26, false));
    room.add(mesh(new THREE.BoxGeometry(1.08, 0.05, 0.10), mat("#7a5636", 0.8), wx, 2.05, -3.26, false));
  }
  // karpet + jam dinding + rak buku (ruang tidak kosong)
  const rug = mesh(new THREE.CylinderGeometry(1.35, 1.35, 0.025, 28), matTex(clothTex("plaid", "#a84a3a", "#e8c98a"), 0.95), 0.3, 0.025, 0.55, false, true);
  rug.scale.z = 0.72; room.add(rug);
  const clock = mesh(new THREE.CylinderGeometry(0.30, 0.30, 0.05, 24), mat("#fdf6e3", 0.7), 1.75, 2.85, -3.28, false);
  clock.rotation.x = Math.PI / 2; room.add(clock);
  room.add(mesh(new THREE.BoxGeometry(0.035, 0.20, 0.02), mat("#333333", 0.6), 1.75, 2.92, -3.24, false));
  const clockHand = mesh(new THREE.BoxGeometry(0.16, 0.03, 0.02), mat("#333333", 0.6), 1.82, 2.85, -3.24, false);
  room.add(clockHand);
  for (let i = 0; i < 8; i++)
    room.add(mesh(new THREE.BoxGeometry(0.09, 0.34 + (i % 3) * 0.05, 0.24),
      mat(["#c0392b", "#2e6da4", "#e8b13c", "#4e7d6b"][i % 4], 0.85), -3.25 + (i - 3.5) * 0.11, 1.72, -2.9, false));
  // gitar bersandar dinding timur (sekolah musik terbaca)
  const guitar = new THREE.Group(); guitar.position.set(3.35, 0.55, -2.55); guitar.rotation.set(-0.18, -0.5, 0.22);
  const gBody = mesh(new THREE.SphereGeometry(0.34, 16, 12), mat("#c98a4a", 0.7)); gBody.scale.set(1, 1.18, 0.34); guitar.add(gBody);
  guitar.add(mesh(new THREE.SphereGeometry(0.11, 12, 10), mat("#4a3423", 0.8), 0, 0.05, 0.10, false));
  guitar.add(mesh(new THREE.BoxGeometry(0.09, 0.85, 0.05), mat("#7a5636", 0.8), 0, 0.72, 0.02, false));
  room.add(guitar);
  // poster not balok warna (tanpa kata)
  const poster = mesh(new THREE.BoxGeometry(1.15, 1.45, 0.04), matTex(canvasTex("poster-musik", 200, 256, (c, w, h) => {
    c.fillStyle = "#31517d"; c.fillRect(0, 0, w, h);
    c.fillStyle = "#f0c94a";
    for (const [x, y] of [[55, 70], [120, 45], [85, 130], [145, 115], [60, 185]] as [number, number][]) {
      c.beginPath(); c.ellipse(x, y, 15, 11, -0.4, 0, 7); c.fill();
      c.fillRect(x + 12, y - 52, 5, 52);
    }
    c.fillStyle = "#fdf6e3"; c.fillRect(22, h - 42, w - 44, 12);
  })), -3.78, 2.0, -1.1, false);
  poster.rotation.y = Math.PI / 2; room.add(poster);
  // meja admin + laptop
  const desk = mesh(new THREE.BoxGeometry(1.9, 0.08, 0.85), mat("#8a6a42", 0.85), 0.2, 0.78, -1.15, true, true);
  room.add(desk);
  for (const sx of [-0.85, 0.85]) for (const sz of [-0.35, 0.35])
    room.add(mesh(new THREE.BoxGeometry(0.08, 0.76, 0.08), mat("#6b4a2e", 0.9), 0.2 + sx, 0.38, -1.15 + sz));
  const laptopBase = mesh(new THREE.BoxGeometry(0.52, 0.03, 0.36), mat("#3a3f46", 0.45, { metalness: 0.4 }), 0.2, 0.84, -1.10, false);
  const laptopScreen = mesh(new THREE.BoxGeometry(0.52, 0.36, 0.025), matTex(canvasTex("layar-laptop", 256, 176, (c, w, h) => { c.fillStyle = "#eaf4fa"; c.fillRect(0, 0, w, h); c.fillStyle = "#31517d"; c.fillRect(0, 0, w, 26); c.fillStyle = "#ffffff"; c.beginPath(); c.arc(18, 13, 7, 0, 7); c.fill(); for (let i = 0; i < 5; i++) { c.fillStyle = i % 2 ? "#cfe4f2" : "#ffffff"; c.beginPath(); c.roundRect(i % 2 ? 90 : 18, 40 + i * 26, 130, 18, 8); c.fill(); } c.fillStyle = "#7fae7a"; c.beginPath(); c.arc(w - 22, h - 18, 10, 0, 7); c.fill(); }), 0.35), 0.2, 1.02, -1.27, false);
  laptopScreen.rotation.x = -0.18; room.add(laptopBase, laptopScreen);
  // keyboard musik di samping
  const kb = new THREE.Group(); kb.position.set(1.85, 0, -1.5); kb.rotation.y = -0.35;
  kb.add(mesh(new THREE.BoxGeometry(1.55, 0.14, 0.48), mat("#22252a", 0.55), 0, 0.78, 0));
  for (let i = 0; i < 18; i++)
    kb.add(mesh(new THREE.BoxGeometry(0.07, 0.03, 0.30), mat("#fdf6e3", 0.6), -0.68 + i * 0.08, 0.865, 0.05, false));
  for (let i = 0; i < 12; i++)
    kb.add(mesh(new THREE.BoxGeometry(0.045, 0.04, 0.18), mat("#17191d", 0.55), -0.60 + i * 0.115, 0.88, -0.03, false));
  for (const sx of [-0.65, 0.65]) {
    const leg = tube(0.025, mat("#555c63", 0.5, { metalness: 0.5 }));
    limbBetween(leg, V3(sx, 0.72, 0), V3(sx * 1.25, 0, 0.25)); kb.add(leg);
    const leg2 = tube(0.025, mat("#555c63", 0.5, { metalness: 0.5 }));
    limbBetween(leg2, V3(sx, 0.72, 0), V3(sx * 1.25, 0, -0.25)); kb.add(leg2);
  }
  room.add(kb);
  // kursi + lemari + tanaman
  for (const [cx, cz, col] of [[0.2, -0.35, "#2e6da4"], [2.4, -0.55, "#c0392b"]] as [number, number, string][]) {
    const ch = new THREE.Group(); ch.position.set(cx, 0, cz); ch.rotation.y = Math.PI;
    ch.add(mesh(new THREE.BoxGeometry(0.46, 0.06, 0.44), mat(col, 0.7), 0, 0.46, 0));
    ch.add(mesh(new THREE.BoxGeometry(0.46, 0.5, 0.06), mat(col, 0.7), 0, 0.78, -0.21));
    for (const sx of [-1, 1]) for (const sz of [-1, 1])
      ch.add(mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.46, 8), mat("#555c63", 0.5, { metalness: 0.5 }), sx * 0.19, 0.23, sz * 0.18));
    room.add(ch);
  }
  room.add(mesh(new THREE.BoxGeometry(1.1, 2.0, 0.5), mat("#7a5636", 0.85), -3.25, 1.0, -2.9));
  const plant = bush(0.9); plant.position.set(-3.3, 0.35, 1.4); room.add(plant);
  room.add(mesh(new THREE.CylinderGeometry(0.26, 0.20, 0.4, 14), mat("#b85c38", 0.9), -3.3, 0.2, 1.4));

  return {
    root, outdoor, room, graveA, graveB, graveC, graveD, motherGrave,
    motorG: mo.group, motorWheels: mo.wheels, clouds, catG,
  };
}
