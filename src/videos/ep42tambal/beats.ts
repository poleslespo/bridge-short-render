// Ep.42 Ojol Penambal Jalan — 3D sungguhan, aksi berfase sinkron kata kunci.
// Framing sedang 45-60%, CU sesekali maks ~65%, wide maks 3, nol kepotong.
import * as THREE from "three";
import { Person, Pose, ease, lerp, seg, pulse, mat, mesh, V3, canvasTex, matTex, limbBetween, tube } from "./people";
import { phone, moneyStack, jar, bag, prismRoof } from "./world";
import { beatLocal, BEAT_START, BEAT_FRAMES } from "./timing";

function coneProp() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(0.34, 0.04, 0.34), mat("#d95f26", 0.8), 0, 0.02, 0));
  g.add(mesh(new THREE.ConeGeometry(0.17, 0.52, 18), mat("#e86a2a", 0.7), 0, 0.30, 0));
  const band = mesh(new THREE.CylinderGeometry(0.115, 0.135, 0.11, 18, 1, true), mat("#f6f2e8", 0.6), 0, 0.32, 0, false);
  g.add(band); return g;
}
function signProp() {
  const g = new THREE.Group();
  for (const sx of [-0.32, 0.32]) {
    const leg = mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.85, 8), mat("#5a4632", 0.9), sx, 0.42, 0);
    leg.rotation.z = sx > 0 ? 0.18 : -0.18; g.add(leg);
  }
  const board = mesh(new THREE.BoxGeometry(0.95, 0.55, 0.04),
    matTex(canvasTex("plang42", 256, 148, (c, w, h) => {
      c.fillStyle = "#f6ecd4"; c.fillRect(0, 0, w, h);
      c.strokeStyle = "#c0392b"; c.lineWidth = 10; c.strokeRect(6, 6, w - 12, h - 12);
      c.fillStyle = "#c0392b"; c.beginPath();
      c.moveTo(w / 2, 22); c.lineTo(w / 2 + 34, 78); c.lineTo(w / 2 - 34, 78); c.closePath(); c.fill();
      c.fillStyle = "#fff"; c.font = "bold 44px sans-serif"; c.textAlign = "center"; c.fillText("!", w / 2, 74);
      c.fillStyle = "#3c3a34"; c.fillRect(38, 96, w - 76, 13); c.fillRect(58, 120, w - 116, 11);
    })), 0, 0.95, 0.02);
  g.add(board); return g;
}
function bucketProp(color = "#3a3f46") {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.21, 0.16, 0.36, 18, 1, true), mat(color, 0.55, { metalness: 0.35, side: THREE.DoubleSide }), 0, 0.18, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.03, 18), mat(color, 0.6), 0, 0.015, 0));
  const fill = mesh(new THREE.CylinderGeometry(0.185, 0.185, 0.03, 18), mat("#17181c", 0.35), 0, 0.315, 0, false);
  g.add(fill);
  const handle = mesh(new THREE.TorusGeometry(0.20, 0.018, 8, 22, Math.PI), mat("#22252a", 0.5, { metalness: 0.5 }), 0, 0.36, 0, false);
  g.add(handle); return g;
}
function shovelProp() {
  const g = new THREE.Group();
  const stick = mesh(new THREE.CylinderGeometry(0.025, 0.028, 1.05, 8), mat("#8a6a42", 0.9), 0, 0.35, 0, false);
  const blade = mesh(new THREE.BoxGeometry(0.24, 0.34, 0.035), mat("#7d858e", 0.4, { metalness: 0.6 }), 0, -0.32, 0, false);
  blade.scale.x = 1; const tip = mesh(new THREE.ConeGeometry(0.12, 0.16, 4), mat("#7d858e", 0.4, { metalness: 0.6, flatShading: true }), 0, -0.55, 0, false);
  tip.rotation.y = Math.PI / 4; tip.scale.z = 0.25;
  const grip = mesh(new THREE.TorusGeometry(0.07, 0.02, 8, 16, Math.PI), mat("#5a4632", 0.85), 0, 0.90, 0, false);
  g.add(stick, blade, tip, grip); return g;
}
function tamperProp() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.95, 8), mat("#6b4a2e", 0.9), 0, 0.55, 0, false));
  g.add(mesh(new THREE.BoxGeometry(0.34, 0.10, 0.34), mat("#4a4f56", 0.5, { metalness: 0.45 }), 0, 0.05, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.34, 8), mat("#8a6a42", 0.9), 0, 1.02, 0, false)).children;
  const bar = g.children[g.children.length - 1] as THREE.Mesh; bar.rotation.z = Math.PI / 2;
  return g;
}
function drumStove() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.78, 20), mat("#5d6a72", 0.55, { metalness: 0.4 }), 0, 0.55, 0));
  for (const y of [0.30, 0.55, 0.80]) g.add(mesh(new THREE.TorusGeometry(0.345, 0.018, 8, 26), mat("#46525a", 0.55, { metalness: 0.4 }), 0, y, 0, false)).children;
  g.children.forEach((c) => { if ((c as THREE.Mesh).geometry?.type === "TorusGeometry") c.rotation.x = Math.PI / 2; });
  const top = mesh(new THREE.CylinderGeometry(0.30, 0.30, 0.035, 20), mat("#17181c", 0.3), 0, 0.95, 0, false); g.add(top);
  const burner = mesh(new THREE.CylinderGeometry(0.20, 0.24, 0.16, 16), mat("#33373d", 0.6), 0, 0.08, 0); g.add(burner);
  const flame = mesh(new THREE.ConeGeometry(0.15, 0.26, 12), mat("#3f8fd2", 0.4, { emissive: 0x2a6fd2, emissiveIntensity: 1.4, transparent: true, opacity: 0.9 }), 0, 0.17, 0.30, false);
  flame.name = "flame"; g.add(flame);
  const tank = mesh(new THREE.CapsuleGeometry(0.14, 0.22, 6, 14), mat("#3f9e4d", 0.55), 0.55, 0.26, 0.15); g.add(tank);
  const hose = tube(0.018, mat("#22252a", 0.8)); limbBetween(hose, V3(0.48, 0.42, 0.15), V3(0.16, 0.14, 0.05)); g.add(hose);
  return g;
}
function sackProp(color = "#c8b088") {
  const g = new THREE.Group();
  const body = mesh(new THREE.CylinderGeometry(0.24, 0.30, 0.52, 16), mat(color, 0.95), 0, 0.26, 0);
  body.scale.z = 0.82; g.add(body);
  const shoulder = mesh(new THREE.SphereGeometry(0.24, 16, 10), mat(color, 0.95), 0, 0.52, 0);
  shoulder.scale.set(1, 0.45, 0.82); g.add(shoulder);
  const fold = mesh(new THREE.BoxGeometry(0.34, 0.09, 0.20), mat(color, 0.95), 0, 0.63, 0);
  fold.rotation.z = 0.06; g.add(fold);
  const band = mesh(new THREE.CylinderGeometry(0.265, 0.28, 0.13, 16, 1, true), mat("#2e7d6b", 0.9), 0, 0.34, 0, false);
  band.scale.z = 0.83; g.add(band);
  const fill = mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.03, 14), mat("#2b2b2e", 0.9), 0, 0.60, 0, false);
  fill.scale.z = 0.8; g.add(fill);
  return g;
}
function helmetProp(color = "#2e9e4f") {
  const g = new THREE.Group();
  const dome = mesh(new THREE.SphereGeometry(0.325, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.62), mat(color, 0.35), 0, 0.03, 0);
  dome.scale.set(0.98, 1, 1.05); g.add(dome);
  g.add(mesh(new THREE.BoxGeometry(0.34, 0.03, 0.20), mat(color, 0.4), 0, 0.10, 0.34, false));
  const visor = mesh(new THREE.CylinderGeometry(0.315, 0.315, 0.20, 18, 1, true, -0.62, 1.24),
    mat("#22303c", 0.18, { metalness: 0.3, transparent: true, opacity: 0.88, side: THREE.DoubleSide }), 0, 0.02, 0.01, false);
  g.add(visor);
  const rim = mesh(new THREE.TorusGeometry(0.305, 0.028, 8, 24), mat("#22252a", 0.6), 0, -0.055, 0, false);
  rim.rotation.x = Math.PI / 2; rim.scale.set(0.98, 1.05, 1); g.add(rim);
  const stripe = mesh(new THREE.BoxGeometry(0.09, 0.02, 0.55), mat("#f6f2e8", 0.5), 0, 0.33, 0, false); g.add(stripe);
  return g;
}


// ===== v4: prop & latar baru (pohon mulus bervariasi, motor membulat, zona lokasi) =====
const LEAF = ["#3f8434", "#4c9440", "#5aa64a", "#35702c", "#67b356"];
function blob(r: number, color: string, x: number, y: number, z: number, sy = 0.85) {
  const b = mesh(new THREE.SphereGeometry(r, 16, 12), mat(color, 0.95), x, y, z);
  b.scale.y = sy; return b;
}
function treeRindang(sc = 1, flower = false) {
  const g = new THREE.Group();
  const trunkM = mat("#6b4a2e", 0.95);
  const trunk = mesh(new THREE.CylinderGeometry(0.13, 0.26, 2.4, 10), trunkM, 0, 1.2, 0);
  trunk.rotation.z = 0.05; g.add(trunk);
  for (let i = 0; i < 4; i++) {
    const br = tube(0.05, trunkM);
    limbBetween(br, V3(0, 2.0, 0), V3(Math.cos(i * 1.7) * 0.95, 3.0 + (i % 2) * 0.35, Math.sin(i * 1.7) * 0.8));
    g.add(br);
  }
  const cols = flower ? ["#e89ec0", "#f2c4d8", "#5aa64a", "#4c9440"] : LEAF;
  for (let i = 0; i < 15; i++) {
    const a = i * 2.4, r = 0.35 + ((i * 37) % 10) / 9;
    g.add(blob(0.48 + ((i * 29) % 10) / 28, cols[i % cols.length],
      Math.cos(a) * r * 1.15, 3.15 + ((i * 53) % 10) / 11 - r * 0.30, Math.sin(a) * r * 0.9));
  }
  g.add(blob(0.85, cols[1], 0, 3.85, 0));
  g.scale.setScalar(sc); return g;
}
function treePisang(sc = 1) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.09, 0.15, 1.9, 9), mat("#7a9a4a", 0.9), 0, 0.95, 0));
  for (let i = 0; i < 7; i++) {
    const leaf = mesh(new THREE.SphereGeometry(0.85, 12, 8), mat(i % 2 ? "#4c9440" : "#5aa64a", 0.9), 0, 1.95, 0);
    leaf.scale.set(1.15, 0.10, 0.30);
    leaf.position.x = Math.cos(i * 0.9) * 0.75; leaf.position.z = Math.sin(i * 0.9) * 0.75;
    leaf.position.y = 2.05 - (i % 3) * 0.16;
    leaf.rotation.y = -i * 0.9; leaf.rotation.z = -0.42;
    g.add(leaf);
  }
  for (let i = 0; i < 6; i++) g.add(blob(0.075, "#f0c94a", 0.22 + (i % 3) * 0.09, 1.62 - Math.floor(i / 3) * 0.14, 0.12, 1.5));
  g.scale.setScalar(sc); return g;
}
function treePalem(sc = 1) {
  const g = new THREE.Group(); const trunkM = mat("#8a7355", 0.95);
  let x = 0, y = 0;
  for (let i = 0; i < 5; i++) {
    const segm = mesh(new THREE.CylinderGeometry(0.10 - i * 0.008, 0.12 - i * 0.008, 0.85, 9), trunkM, x, y + 0.42, 0);
    segm.rotation.z = -0.14; g.add(segm); x += 0.12; y += 0.82;
  }
  for (let i = 0; i < 8; i++) {
    const fr = mesh(new THREE.SphereGeometry(0.95, 12, 8), mat(i % 2 ? "#3f8434" : "#4c9440", 0.9), x, y + 0.15, 0);
    fr.scale.set(1.25, 0.08, 0.24);
    fr.position.x = x + Math.cos(i * 0.79) * 0.95; fr.position.z = Math.sin(i * 0.79) * 0.95;
    fr.position.y = y + 0.28 - (i % 3) * 0.14;
    fr.rotation.y = -i * 0.79; fr.rotation.z = -0.5; g.add(fr);
  }
  for (let i = 0; i < 3; i++) g.add(blob(0.11, "#6a8a3a", x + (i - 1) * 0.16, y - 0.05, 0.1, 1));
  g.scale.setScalar(sc); return g;
}
function treePinus(sc = 1) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.09, 0.16, 1.6, 9), mat("#5d4630", 0.95), 0, 0.8, 0));
  for (let i = 0; i < 4; i++) {
    const c = mesh(new THREE.ConeGeometry(1.05 - i * 0.22, 1.15, 14), mat(i % 2 ? "#2e6b34" : "#357a3c", 0.95), 0, 1.75 + i * 0.72, 0);
    g.add(c);
  }
  g.scale.setScalar(sc); return g;
}
function bush2(sc = 1, flower = false) {
  const g = new THREE.Group();
  for (let i = 0; i < 7; i++)
    g.add(blob(0.24 + ((i * 31) % 10) / 40, LEAF[i % LEAF.length], ((i * 47) % 10) / 12 - 0.42, 0.30 + ((i * 23) % 10) / 36, ((i * 59) % 10) / 16 - 0.3));
  if (flower) for (let i = 0; i < 8; i++)
    g.add(blob(0.045, ["#e87ab0", "#f0c94a", "#ffffff"][i % 3], ((i * 67) % 10) / 11 - 0.45, 0.48 + ((i * 41) % 10) / 40, 0.28, 1));
  g.scale.setScalar(sc); return g;
}
function benchProp() {
  const g = new THREE.Group(); const wood = mat("#8a6a42", 0.9);
  for (let i = 0; i < 3; i++) g.add(mesh(new THREE.BoxGeometry(1.5, 0.05, 0.13), wood, 0, 0.47, -0.16 + i * 0.16));
  for (let i = 0; i < 2; i++) { const b = mesh(new THREE.BoxGeometry(1.5, 0.12, 0.04), wood, 0, 0.72 + i * 0.24, -0.26 - i * 0.03); b.rotation.x = -0.15; g.add(b); }
  for (const sx of [-0.65, 0.65]) {
    g.add(mesh(new THREE.BoxGeometry(0.07, 0.47, 0.07), mat("#5d4630", 0.9), sx, 0.235, 0.18));
    g.add(mesh(new THREE.BoxGeometry(0.07, 0.95, 0.07), mat("#5d4630", 0.9), sx, 0.47, -0.24));
  }
  return g;
}
function tableProp() {
  const g = new THREE.Group(); const wood = mat("#966f42", 0.88);
  g.add(mesh(new THREE.BoxGeometry(1.15, 0.06, 0.68), wood, 0, 0.72, 0, true, true));
  for (const sx of [-0.5, 0.5]) for (const sz of [-0.27, 0.27])
    g.add(mesh(new THREE.BoxGeometry(0.07, 0.72, 0.07), mat("#6b4a2e", 0.9), sx, 0.36, sz));
  g.add(mesh(new THREE.BoxGeometry(1.0, 0.05, 0.55), wood, 0, 0.22, 0));
  return g;
}
function signBoard(text: string, bg: string, fg: string, w = 1.9) {
  return mesh(new THREE.BoxGeometry(w, 0.46, 0.06), matTex(canvasTex(`sign-${text}`, 512, 124, (c, cw, h) => {
    c.fillStyle = bg; c.fillRect(0, 0, cw, h);
    c.strokeStyle = fg; c.lineWidth = 8; c.strokeRect(7, 7, cw - 14, h - 14);
    c.fillStyle = fg; c.font = "bold 62px sans-serif"; c.textAlign = "center"; c.textBaseline = "middle";
    c.fillText(text, cw / 2, h / 2 + 3);
  })), 0, 0, 0);
}
function house2(wall: string, roof: string, opts: { porch?: boolean; laundry?: boolean; twoStory?: boolean } = {}) {
  const g = new THREE.Group();
  const hgt = opts.twoStory ? 3.4 : 2.15;
  const body = mesh(new THREE.BoxGeometry(2.9, hgt, 2.5), mat(wall, 0.92), 0, hgt / 2, 0, true, true);
  g.add(body);
  const rf = prismRoof(3.5, 1.0, 3.1, mat(roof, 0.9)); rf.position.y = hgt; rf.rotation.y = Math.PI / 2; g.add(rf);
  const winM = mat("#2c4256", 0.25, { metalness: 0.25 }), frameM = mat("#f6efdc", 0.85);
  const win = (x: number, y: number, z: number, ry = 0) => {
    const wg = new THREE.Group(); wg.position.set(x, y, z); wg.rotation.y = ry;
    wg.add(mesh(new THREE.BoxGeometry(0.62, 0.78, 0.06), frameM, 0, 0, 0));
    wg.add(mesh(new THREE.BoxGeometry(0.5, 0.66, 0.07), winM, 0, 0, 0.01, false));
    wg.add(mesh(new THREE.BoxGeometry(0.05, 0.66, 0.08), frameM, 0, 0, 0.02, false));
    wg.add(mesh(new THREE.BoxGeometry(0.5, 0.05, 0.08), frameM, 0, 0, 0.02, false));
    g.add(wg);
  };
  win(-0.85, 1.35, 1.26); win(0.85, 1.35, 1.26); win(1.46, 1.35, 0, Math.PI / 2);
  if (opts.twoStory) { win(-0.85, 2.75, 1.26); win(0.85, 2.75, 1.26); }
  const door = mesh(new THREE.BoxGeometry(0.66, 1.5, 0.07), mat("#6b4426", 0.85), 0, 0.75, 1.27); g.add(door);
  g.add(blob(0.035, "#c8a83c", 0.22, 0.78, 1.33, 1));
  if (opts.porch) {
    const awn = mesh(new THREE.BoxGeometry(3.1, 0.06, 1.15), mat("#2e7d6b", 0.85), 0, 2.05, 1.75);
    awn.rotation.x = 0.28; g.add(awn);
    for (const sx of [-1.4, 1.4]) g.add(mesh(new THREE.CylinderGeometry(0.045, 0.05, 1.95, 8), mat("#7a5636", 0.9), sx, 0.97, 2.2));
    g.add(mesh(new THREE.BoxGeometry(3.1, 0.1, 1.3), mat("#b09a76", 0.95), 0, 0.05, 1.8, false, true));
  }
  if (opts.laundry) {
    const line = tube(0.012, mat("#555c63", 0.7)); limbBetween(line, V3(-1.9, 1.85, 1.9), V3(0.4, 1.95, 2.5)); g.add(line);
    const cols = ["#e87ab0", "#4a90d9", "#f0c94a", "#e8e4da", "#2e9e4f"];
    cols.forEach((col, i) => {
      const cloth = mesh(new THREE.BoxGeometry(0.42, 0.55, 0.03), mat(col, 0.95), -1.65 + i * 0.48, 1.55, 1.98 + i * 0.12, false);
      cloth.rotation.y = 0.25; g.add(cloth);
    });
  }
  return g;
}
function warung() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(3.2, 2.3, 2.2), mat("#f2e3c2", 0.92), 0, 1.15, -0.5, true, true));
  const rf = prismRoof(3.8, 0.9, 3.2, mat("#a84a38", 0.9)); rf.position.set(0, 2.3, -0.3); rf.rotation.y = Math.PI / 2; g.add(rf);
  const awn = mesh(new THREE.BoxGeometry(3.5, 0.06, 1.5), matTex(canvasTex("awn-warung", 256, 64, (c, w, h) => {
    for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? "#f6f2e8" : "#c0392b"; c.fillRect(i * 32, 0, 32, h); }
  }, 2, 1)), 0, 2.12, 1.25);
  awn.rotation.x = 0.30; g.add(awn);
  for (const sx of [-1.6, 1.6]) g.add(mesh(new THREE.CylinderGeometry(0.045, 0.05, 2.0, 8), mat("#7a5636", 0.9), sx, 1.0, 1.85));
  const sign = signBoard("WARUNG", "#fdf6e3", "#c0392b", 2.1); sign.position.set(0, 2.62, 0.85); g.add(sign);
  // etalase kaca + rak toples warna + meja counter + bangku + peti
  g.add(mesh(new THREE.BoxGeometry(2.2, 0.85, 0.55), mat("#8a6a42", 0.85), -0.3, 0.55, 1.05, true, true));
  g.add(mesh(new THREE.BoxGeometry(2.2, 0.62, 0.5), mat("#cfe4ea", 0.15, { transparent: true, opacity: 0.4 }), -0.3, 1.28, 1.05, false));
  const jarCols = ["#e8b13c", "#c0392b", "#2e9e4f", "#e87ab0", "#4a90d9", "#f28c28"];
  jarCols.forEach((col, i) => {
    g.add(mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.3, 10), mat(col, 0.5), -1.15 + i * 0.34, 1.15, 1.05, false));
    g.add(mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.05, 10), mat("#f6f2e8", 0.6), -1.15 + i * 0.34, 1.33, 1.05, false));
  });
  for (let i = 0; i < 3; i++) {
    const crate = mesh(new THREE.BoxGeometry(0.52, 0.36, 0.42), mat(["#2e7d6b", "#31517d", "#c0392b"][i], 0.8), 1.35, 0.18 + i * 0.37, 1.2);
    crate.rotation.y = i * 0.18; g.add(crate);
  }
  const bench = benchProp(); bench.position.set(-0.5, 0, 2.15); g.add(bench);
  return g;
}
function toko() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(3.4, 3.5, 2.6), mat("#dce8ee", 0.9), 0, 1.75, 0, true, true));
  g.add(mesh(new THREE.BoxGeometry(3.6, 0.22, 2.8), mat("#31517d", 0.85), 0, 3.6, 0));
  const sign = signBoard("TOKO KELONTONG", "#31517d", "#ffffff", 3.0); sign.position.set(0, 3.05, 1.36); g.add(sign);
  const shutter = mesh(new THREE.BoxGeometry(1.7, 2.0, 0.07), matTex(canvasTex("shutter", 128, 256, (c, w, h) => {
    c.fillStyle = "#9aa4ac"; c.fillRect(0, 0, w, h);
    c.fillStyle = "rgba(0,0,0,0.22)"; for (let y = 0; y < h; y += 16) c.fillRect(0, y, w, 4);
  })), -0.7, 1.0, 1.32);
  g.add(shutter);
  g.add(mesh(new THREE.BoxGeometry(0.95, 1.5, 0.07), mat("#2c4256", 0.25), 1.05, 1.35, 1.32, false));
  g.add(mesh(new THREE.BoxGeometry(1.05, 0.08, 0.5), mat("#c0392b", 0.85), 1.05, 2.2, 1.5));
  for (let i = 0; i < 4; i++) g.add(mesh(new THREE.BoxGeometry(0.4, 0.3, 0.35), mat(["#e8b13c", "#2e9e4f", "#e87ab0", "#4a90d9"][i], 0.8), -1.25 + i * 0.45, 0.15, 1.75));
  return g;
}
function masjid() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(3.4, 2.4, 3.0), mat("#f4f6f2", 0.9), 0, 1.2, 0, true, true));
  g.add(mesh(new THREE.BoxGeometry(3.7, 0.18, 3.3), mat("#2e7d6b", 0.85), 0, 2.48, 0));
  const dome = mesh(new THREE.SphereGeometry(1.25, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.55), mat("#2e9e7d", 0.45, { metalness: 0.25 }), 0, 2.55, 0);
  g.add(dome);
  g.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.55, 8), mat("#c8a83c", 0.4, { metalness: 0.6 }), 0, 3.95, 0, false));
  g.add(blob(0.09, "#e8c94a", 0, 4.28, 0, 1));
  for (const sx of [-1.05, 0, 1.05]) {
    g.add(mesh(new THREE.BoxGeometry(0.55, 1.25, 0.07), mat("#2e7d6b", 0.7), sx, 1.25, 1.52, false));
    const arch = mesh(new THREE.CylinderGeometry(0.275, 0.275, 0.07, 16, 1, false, 0, Math.PI), mat("#2e7d6b", 0.7), sx, 1.87, 1.52, false);
    arch.rotation.x = Math.PI / 2; arch.rotation.z = Math.PI / 2; g.add(arch);
  }
  const minaret = new THREE.Group(); minaret.position.set(2.3, 0, 0.6);
  minaret.add(mesh(new THREE.CylinderGeometry(0.30, 0.38, 3.6, 14), mat("#f4f6f2", 0.9), 0, 1.8, 0));
  minaret.add(mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.16, 14), mat("#2e7d6b", 0.85), 0, 3.15, 0));
  minaret.add(mesh(new THREE.ConeGeometry(0.45, 0.95, 14), mat("#2e9e7d", 0.5), 0, 3.95, 0));
  g.add(minaret);
  return g;
}
function sawah(cx: number) {
  const g = new THREE.Group();
  const greens = ["#6fb34e", "#5da243", "#7fbf5a", "#4c9440"];
  for (let i = 0; i < 4; i++) {
    const step = mesh(new THREE.BoxGeometry(15, 0.34, 2.1), mat(greens[i], 0.95), cx, 0.17 + i * 0.34, -4.6 - i * 1.95, false, true);
    g.add(step);
    const water = mesh(new THREE.BoxGeometry(15, 0.05, 0.55), mat("#a8d4e8", 0.18, { metalness: 0.35 }), cx, 0.36 + i * 0.34, -3.85 - i * 1.95, false);
    g.add(water);
  }
  // rumpun padi berbaris perspektif
  const tuftGeo = new THREE.ConeGeometry(0.09, 0.34, 6);
  const tufts = new THREE.InstancedMesh(tuftGeo, mat("#5da243", 0.95), 260);
  const dummy = new THREE.Object3D(); let n = 0;
  for (let row = 0; row < 4; row++) for (let i = 0; i < 65; i++) {
    dummy.position.set(cx - 7.2 + i * 0.225 + ((i * 37 + row * 11) % 10) / 90, 0.52 + row * 0.34, -4.15 - row * 1.95 - ((i * 53) % 10) / 14);
    dummy.rotation.set(((i * 29) % 10) / 40 - 0.12, 0, ((i * 43) % 10) / 40 - 0.12);
    dummy.updateMatrix(); tufts.setMatrixAt(n++, dummy.matrix);
  }
  g.add(tufts);
  // saung + orang-orangan sawah
  const saung = new THREE.Group(); saung.position.set(cx - 3.6, 0.68, -6.4);
  for (const sx of [-0.55, 0.55]) for (const sz of [-0.45, 0.45])
    saung.add(mesh(new THREE.CylinderGeometry(0.04, 0.045, 1.1, 8), mat("#7a5636", 0.9), sx, 0.55, sz));
  saung.add(mesh(new THREE.BoxGeometry(1.5, 0.08, 1.2), mat("#a8895a", 0.95), 0, 1.12, 0));
  const srf = prismRoof(1.9, 0.62, 1.7, mat("#b89a62", 0.98)); srf.position.y = 1.85; srf.rotation.y = Math.PI / 2; saung.add(srf);
  g.add(saung);
  const scare = new THREE.Group(); scare.position.set(cx + 2.8, 0.34, -4.7);
  scare.add(mesh(new THREE.CylinderGeometry(0.035, 0.04, 1.7, 8), mat("#7a5636", 0.9), 0, 0.85, 0));
  const arms = mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.25, 8), mat("#7a5636", 0.9), 0, 1.32, 0);
  arms.rotation.z = Math.PI / 2; scare.add(arms);
  scare.add(mesh(new THREE.BoxGeometry(0.55, 0.7, 0.16), mat("#c0392b", 0.95), 0, 1.05, 0));
  scare.add(blob(0.17, "#e8d8a8", 0, 1.62, 0, 1));
  const hat = mesh(new THREE.ConeGeometry(0.34, 0.2, 14), mat("#d8bc7a", 0.95), 0, 1.82, 0); scare.add(hat);
  g.add(scare);
  return g;
}
function motor2(color = "#2e9e4f") {
  const g = new THREE.Group(); const wheels: THREE.Mesh[] = [];
  const bodyM = mat(color, 0.38, { metalness: 0.22 }), dark = mat("#22252a", 0.8);
  const chrome = mat("#c8ccd2", 0.3, { metalness: 0.7 });
  for (const wx of [0.54, -0.54]) {
    const w = mesh(new THREE.TorusGeometry(0.26, 0.088, 12, 26), dark, wx, 0.30, 0);
    const hub = mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.07, 16), mat("#8a929c", 0.4, { metalness: 0.6 }), wx, 0.30, 0);
    hub.rotation.x = Math.PI / 2; g.add(w, hub); wheels.push(w);
    for (let i = 0; i < 3; i++) { const sp = mesh(new THREE.BoxGeometry(0.46, 0.05, 0.035), chrome, 0, 0, 0, false); sp.rotation.z = i * Math.PI / 3; w.add(sp); }
    const fender = mesh(new THREE.TorusGeometry(0.36, 0.045, 8, 18, Math.PI * 0.85), bodyM, wx, 0.32, 0);
    fender.rotation.z = Math.PI * 0.08; fender.scale.z = 1.9; g.add(fender);
  }
  const belly = mesh(new THREE.CapsuleGeometry(0.20, 0.62, 6, 14), bodyM, -0.08, 0.52, 0);
  belly.rotation.z = Math.PI / 2; belly.scale.set(1, 1, 0.92); g.add(belly);
  const shield = mesh(new THREE.CylinderGeometry(0.34, 0.38, 0.62, 16, 1, false, -0.75, 1.5), bodyM, 0.34, 0.72, 0);
  shield.rotation.y = Math.PI / 2 - 0.0; shield.rotation.z = -0.22; shield.scale.set(1, 1, 1); g.add(shield);
  const nose = blob(0.17, color, 0.52, 0.78, 0, 1.25); nose.scale.x = 0.75; g.add(nose);
  const floor = mesh(new THREE.BoxGeometry(0.55, 0.07, 0.40), dark, 0.08, 0.40, 0); g.add(floor);
  const seat = mesh(new THREE.CapsuleGeometry(0.17, 0.52, 6, 14), dark, -0.30, 0.84, 0);
  seat.rotation.z = Math.PI / 2; seat.scale.set(0.62, 1, 1.12); g.add(seat);
  const tail = blob(0.19, color, -0.68, 0.70, 0, 0.95); tail.scale.x = 1.25; g.add(tail);
  g.add(mesh(new THREE.BoxGeometry(0.34, 0.05, 0.36), chrome, -0.78, 0.92, 0));
  g.add(mesh(new THREE.BoxGeometry(0.10, 0.09, 0.16), mat("#d63a2e", 0.4, { emissive: 0xa02020, emissiveIntensity: 0.5 }), -0.88, 0.72, 0, false));
  const engine = mesh(new THREE.BoxGeometry(0.42, 0.26, 0.30), mat("#3a3f46", 0.55, { metalness: 0.45 }), -0.22, 0.30, 0); g.add(engine);
  const exhaust = mesh(new THREE.CapsuleGeometry(0.055, 0.42, 5, 10), chrome, -0.48, 0.30, 0.20);
  exhaust.rotation.z = Math.PI / 2 - 0.12; g.add(exhaust);
  const fork = tube(0.028, chrome); limbBetween(fork, V3(0.54, 0.30, 0.07), V3(0.42, 1.02, 0.05)); g.add(fork);
  const fork2 = tube(0.028, chrome); limbBetween(fork2, V3(0.54, 0.30, -0.07), V3(0.42, 1.02, -0.05)); g.add(fork2);
  const bar = mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.62, 8), dark, 0.40, 1.08, 0);
  bar.rotation.x = Math.PI / 2; g.add(bar);
  for (const sz of [-1, 1]) {
    g.add(mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.13, 8), dark, 0.40, 1.08, sz * 0.30)).children;
    const grip = g.children[g.children.length - 1] as THREE.Mesh; grip.rotation.x = Math.PI / 2;
    const armM = tube(0.014, dark); limbBetween(armM, V3(0.40, 1.08, sz * 0.24), V3(0.34, 1.30, sz * 0.34)); g.add(armM);
    const mir = mesh(new THREE.SphereGeometry(0.075, 12, 10), dark, 0.34, 1.33, sz * 0.36, false);
    mir.scale.set(0.45, 1.05, 1.25); g.add(mir);
  }
  const lampHousing = blob(0.105, color, 0.56, 0.98, 0, 1); g.add(lampHousing);
  g.add(mesh(new THREE.SphereGeometry(0.082, 14, 12), mat("#fff2c4", 0.25, { emissive: 0xffe9a8, emissiveIntensity: 0.85 }), 0.63, 0.98, 0, false));
  const plate = mesh(new THREE.BoxGeometry(0.03, 0.13, 0.30), mat("#22252a", 0.6), 0.62, 0.55, 0, false); g.add(plate);
  return { group: g, wheels };
}


function car2(color = "#e8b13c") {
  const g = new THREE.Group(); const wheels: THREE.Mesh[] = [];
  const bodyM = mat(color, 0.4, { metalness: 0.2 }), winM = mat("#22384c", 0.2, { metalness: 0.3 });
  const lower = mesh(new THREE.CapsuleGeometry(0.52, 1.9, 6, 16), bodyM, 0, 0.62, 0);
  lower.rotation.z = Math.PI / 2; lower.scale.set(0.78, 1, 1.28); g.add(lower);
  const cabin = mesh(new THREE.CapsuleGeometry(0.48, 1.35, 6, 16), bodyM, -0.18, 1.18, 0);
  cabin.rotation.z = Math.PI / 2; cabin.scale.set(0.72, 1, 1.22); g.add(cabin);
  const winBand = mesh(new THREE.CapsuleGeometry(0.47, 1.30, 6, 16), winM, -0.18, 1.24, 0, false);
  winBand.rotation.z = Math.PI / 2; winBand.scale.set(0.55, 1, 1.24); g.add(winBand);
  g.add(mesh(new THREE.BoxGeometry(2.95, 0.20, 0.04), mat("#2e6da4", 0.5), 0, 0.52, 0.68, false));
  g.add(mesh(new THREE.BoxGeometry(2.95, 0.20, 0.04), mat("#2e6da4", 0.5), 0, 0.52, -0.68, false));
  for (const wx of [1.0, -1.0]) for (const wz of [0.62, -0.62]) {
    const w = mesh(new THREE.TorusGeometry(0.24, 0.10, 10, 22), mat("#22252a", 0.85), wx, 0.32, wz);
    const hub = mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.10, 14), mat("#c8ccd2", 0.35, { metalness: 0.7 }), wx, 0.32, wz, false);
    hub.rotation.x = Math.PI / 2; g.add(w, hub); wheels.push(w);
  }
  for (const sz of [-1, 1]) g.add(mesh(new THREE.SphereGeometry(0.09, 12, 10), mat("#fff2c4", 0.3, { emissive: 0xffe9a8, emissiveIntensity: 0.5 }), 1.48, 0.72, sz * 0.42, false));
  return { group: g, wheels };
}

export class Scene3d {
  root = new THREE.Group();
  hero: Person; pass: Person; elder: Person; woman: Person; man2: Person; kid: Person;
  all: Person[];
  motorA = motor2("#2e9e4f"); motorB = motor2("#c0392b"); carA = car2("#e8b13c");
  cone1 = coneProp(); cone2 = coneProp(); sign = signProp();
  bucket = bucketProp(); bucket2 = bucketProp("#31517d");
  shovel = shovelProp(); tamper = tamperProp(); drum = drumStove();
  sack1 = sackProp(); sack2 = sackProp("#a8b8c8");
  phone1 = phone(); phone2 = phone(); money = moneyStack(9); jarP = jar(); bagP = bag("#2e9e4f");
  helmet = helmetProp(); helmet2 = helmetProp("#e8b13c");
  pothole: THREE.Group; patch: THREE.Mesh; pourStream: THREE.Mesh; glueBlob: THREE.Mesh;
  crackLines: THREE.Group; steam: THREE.Mesh[] = []; chunks: THREE.Mesh[] = [];
  setGroup = new THREE.Group(); zoneGroups: THREE.Group[] = []; bench = benchProp(); table = tableProp();
  patch2: THREE.Mesh; patch3: THREE.Mesh; hole2: THREE.Group; hole3: THREE.Group;
  sun: THREE.DirectionalLight;
  constructor() {
    this.sun = new THREE.DirectionalLight(0xfff2d8, 2.6);
    this.sun.position.set(7, 11, 6); this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    Object.assign(this.sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 2, far: 32 });
    this.sun.shadow.bias = -0.0004; this.sun.shadow.radius = 4;
    this.root.add(new THREE.HemisphereLight(0xbfe0f5, 0x8a7a56, 0.95), this.sun, this.sun.target);
    const sky = new THREE.Mesh(new THREE.SphereGeometry(90, 24, 14), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new THREE.Color(0x4a90d9) }, mid: { value: new THREE.Color(0x9ec9ec) }, bot: { value: new THREE.Color(0xe6f2f8) } },
      vertexShader: "varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
      fragmentShader: "uniform vec3 top; uniform vec3 mid; uniform vec3 bot; varying vec3 vP; void main(){ float h=normalize(vP).y; vec3 c=h>0.25?mix(mid,top,smoothstep(0.25,0.75,h)):mix(bot,mid,smoothstep(-0.05,0.25,h)); gl_FragColor=vec4(c,1.0); }",
    }));
    this.root.add(sky);
    this.buildSet();
    // tokoh: hero jaket ojol hijau motif garis, helm terpisah
    this.hero = new Person({ hair: "rambut", shirt: "#1f8a4c", accent: "#f6f2e8", cloth: "stripes", pants: "#2b2e33" });
    this.pass = new Person({ hair: "kerudung", hairColor: "#31517d", shirt: "#b84a6e", accent: "#ffffff", cloth: "dots", pants: "#31435c", scale: 0.94 });
    this.elder = new Person({ hair: "peci", shirt: "#7a5a34", accent: "#e8c98a", cloth: "batik", pants: "#4a4238", scale: 0.95, belly: 1.05, glasses: true });
    this.woman = new Person({ hair: "kerudung", hairColor: "#e87ab0", shirt: "#7d4a9e", accent: "#ffffff", cloth: "dots", pants: "#5a3a5e", scale: 0.93 });
    this.man2 = new Person({ hair: "topi", hairColor: "#c0392b", shirt: "#31517d", accent: "#f0c94a", cloth: "stripes", pants: "#3c3a34", scale: 0.98 });
    this.kid = new Person({ hair: "rambut", shirt: "#f0c94a", accent: "#c0392b", cloth: "stripes", pants: "#31517d", scale: 0.62 });
    this.all = [this.hero, this.pass, this.elder, this.woman, this.man2, this.kid];
    for (const p of this.all) this.root.add(p.group);
    this.root.add(this.motorA.group, this.motorB.group, this.carA.group, this.cone1, this.cone2, this.sign,
      this.bucket, this.bucket2, this.shovel, this.tamper, this.drum, this.sack1, this.sack2,
      this.phone1, this.phone2, this.money, this.jarP.group, this.bagP, this.helmet, this.helmet2,
      this.bench, this.table);
    // lubang jalan: cekungan gelap + bibir retak + kerikil
    this.pothole = new THREE.Group();
    const pit = mesh(new THREE.CylinderGeometry(0.46, 0.34, 0.09, 22), mat("#242428", 0.98), 0, 0.012, 0, false, true);
    pit.scale.set(1.25, 1, 0.9); this.pothole.add(pit);
    const inner = mesh(new THREE.CylinderGeometry(0.34, 0.26, 0.05, 20), mat("#141416", 1), 0, 0.03, 0, false);
    inner.scale.set(1.25, 1, 0.9); this.pothole.add(inner);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2, r = 0.52 + ((i * 37) % 10) / 60;
      const rock = mesh(new THREE.IcosahedronGeometry(0.045 + ((i * 13) % 5) * 0.012, 0), mat(i % 2 ? "#4c4c50" : "#6a6a66", 0.95, { flatShading: true }),
        Math.cos(a) * r * 1.2, 0.035, Math.sin(a) * r * 0.88, false);
      this.pothole.add(rock);
      const crack = mesh(new THREE.BoxGeometry(0.30, 0.012, 0.028), mat("#1c1c1f", 1), Math.cos(a) * 0.72, 0.008, Math.sin(a) * 0.55, false);
      crack.rotation.y = -a; this.pothole.add(crack);
    }
    this.root.add(this.pothole);
    this.patch = mesh(new THREE.CylinderGeometry(0.50, 0.52, 0.055, 24), mat("#2e2e33", 0.92), 0, 0.028, 0, false, true);
    this.patch.scale.set(1.22, 1, 0.9); this.root.add(this.patch);
    const mkPatch = () => { const m = mesh(new THREE.CylinderGeometry(0.50, 0.52, 0.055, 24), mat("#2e2e33", 0.92), 0, 0.028, 0, false, true); m.scale.set(1.22, 1, 0.9); this.root.add(m); return m; };
    this.patch2 = mkPatch(); this.patch3 = mkPatch();
    const mkHole = () => { const h = this.pothole.clone(true); this.root.add(h); return h; };
    this.hole2 = mkHole(); this.hole3 = mkHole();
    this.glueBlob = mesh(new THREE.CylinderGeometry(0.40, 0.44, 0.03, 22), mat("#17181c", 0.25), 0, 0.045, 0, false);
    this.glueBlob.scale.set(1.2, 1, 0.9); this.root.add(this.glueBlob);
    this.pourStream = mesh(new THREE.CylinderGeometry(0.045, 0.065, 1, 10), mat("#17181c", 0.3), 0, -5, 0, false);
    this.root.add(this.pourStream);
    // retak layar handphone (garis putih di atas layar)
    this.crackLines = new THREE.Group();
    for (let i = 0; i < 6; i++) {
      const l = mesh(new THREE.BoxGeometry(0.008, 0.10 + (i % 3) * 0.04, 0.004), mat("#23262c", 0.4), 0, 0, 0.022, false);
      l.rotation.z = i * 1.05 + 0.35; l.position.x = Math.cos(i * 1.05 + 0.35) * 0.028; l.position.y = Math.sin(i * 1.05 + 0.35) * 0.028;
      this.crackLines.add(l);
    }
    this.root.add(this.crackLines);
    for (let i = 0; i < 8; i++) {
      const s = mesh(new THREE.SphereGeometry(0.09, 10, 8), mat("#eef4f8", 1, { transparent: true, opacity: 0.45 }), 0, -5, 0, false);
      this.steam.push(s); this.root.add(s);
      const ch = mesh(new THREE.IcosahedronGeometry(0.07, 0), mat("#333338", 0.95, { flatShading: true }), 0, -5, 0, false);
      this.chunks.push(ch); this.root.add(ch);
    }
  }
  private buildSet() {
    const g = this.setGroup;
    const grass = mesh(new THREE.PlaneGeometry(110, 52), matTex(canvasTex("rumput42", 256, 256, (c, w, h) => {
      c.fillStyle = "#6da34e"; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 2600; i++) { c.fillStyle = ["#5d9440", "#7db35c", "#8fae56", "#a8a86a"][(i * 7) % 4]; c.fillRect((i * 53) % w, (i * 97) % h, 3, 5); }
    }, 20, 10)), 16, -0.02, -7, false, true);
    grass.rotation.x = -Math.PI / 2; g.add(grass);
    const roadG = new THREE.Group(); roadG.rotation.y = 0.10; roadG.position.set(16, 0, 0.55);
    const road = mesh(new THREE.PlaneGeometry(84, 3.6), matTex(canvasTex("aspal42", 256, 256, (c, w, h) => {
      c.fillStyle = "#43464c"; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 3200; i++) { c.fillStyle = ["#3a3d43", "#4e5158", "#5a5d63", "#33363c"][(i * 11) % 4]; c.fillRect((i * 41) % w, (i * 83) % h, 2, 2); }
      for (let i = 0; i < 14; i++) { c.fillStyle = "rgba(20,20,24,0.35)"; c.beginPath(); c.ellipse((i * 67) % w, (i * 89) % h, 16, 7, i, 0, 7); c.fill(); }
    }, 28, 2)), 0, 0, 0, false, true);
    road.rotation.x = -Math.PI / 2; roadG.add(road);
    for (let i = -24; i <= 24; i++)
      roadG.add(mesh(new THREE.BoxGeometry(0.85, 0.012, 0.13), mat("#e8e2cc", 0.85), i * 1.7, 0.008, -0.55, false));
    for (const sz of [-1.72, 1.72]) {
      roadG.add(mesh(new THREE.BoxGeometry(84, 0.014, 0.11), mat("#ddd6c2", 0.85), 0, 0.008, sz, false));
      roadG.add(mesh(new THREE.BoxGeometry(84, 0.05, 0.55), mat("#9a8a6e", 0.98), 0, -0.015, sz * 1.18, false, true));
    }
    g.add(roadG);
    // parit + trotoar sisi belakang jalan (foreground tak kosong)
    g.add(mesh(new THREE.BoxGeometry(84, 0.09, 0.5), mat("#b8ab90", 0.95), 16, 0.045, -1.85, false, true));
    const ditch = mesh(new THREE.BoxGeometry(84, 0.04, 0.42), mat("#7d9a72", 0.6), 16, 0.01, 2.75, false, true);
    g.add(ditch);
    // gunung berlapis jauh + awan
    for (const [x, z, r, c] of [[-6, -26, 13, "#7fa8c8"], [10, -30, 17, "#8fb4d2"], [26, -25, 12, "#759fc4"], [42, -28, 15, "#84aed0"]] as [number, number, number, string][]) {
      const hill = mesh(new THREE.SphereGeometry(r, 20, 12), mat(c, 1), x, -r * 0.70, z, false);
      hill.scale.y = 0.55; g.add(hill);
    }
    for (const [x, y, z, sc] of [[-4, 7.8, -15, 1.3], [6, 8.8, -17, 1.7], [15, 7.6, -14, 1.2], [24, 9.0, -18, 1.8], [34, 8.0, -15, 1.4]] as [number, number, number, number][]) {
      const cl = new THREE.Group();
      for (let i = 0; i < 6; i++) {
        const b = blob(0.65 + (i % 3) * 0.3, "#f6fafc", (i - 2.5) * 0.72, (i % 2) * 0.24, (i % 3) * 0.2 - 0.2, 0.6);
        b.castShadow = false; cl.add(b);
      }
      cl.position.set(x, y, z); cl.scale.setScalar(sc); g.add(cl);
    }
    let zg = new THREE.Group(); g.add(zg); this.zoneGroups.push(zg);
    const newZone = () => { zg = new THREE.Group(); g.add(zg); this.zoneGroups.push(zg); };
    const put = (o: THREE.Object3D, x: number, z: number, ry = 0) => { o.position.set(x, 0, z); o.rotation.y = ry; zg.add(o); return o; };
    const fence = (cx: number, z: number, n = 11) => {
      for (let i = 0; i < n; i++)
        zg.add(mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.95, 8), mat("#b89a62", 0.95), cx - (n - 1) * 0.21 + i * 0.42, 0.47, z + Math.sin(i * 1.3) * 0.03));
      for (const y of [0.45, 0.82]) {
        const rail = mesh(new THREE.CylinderGeometry(0.028, 0.028, n * 0.42, 8), mat("#a8895a", 0.95), cx, y, z);
        rail.rotation.z = Math.PI / 2; zg.add(rail);
      }
    };
    const pole = (x: number, z: number) => {
      zg.add(mesh(new THREE.CylinderGeometry(0.07, 0.09, 5.4, 10), mat("#6a625a", 0.9), x, 2.7, z));
      zg.add(mesh(new THREE.BoxGeometry(1.4, 0.08, 0.08), mat("#6a625a", 0.9), x, 5.05, z));
      const wire = tube(0.014, mat("#33373d", 0.8));
      limbBetween(wire, V3(x - 0.65, 5.02, z), V3(x + 3.4, 4.72, z - 0.4)); zg.add(wire);
      const wire2 = tube(0.014, mat("#33373d", 0.8));
      limbBetween(wire2, V3(x + 0.65, 5.02, z), V3(x + 4.6, 4.78, z - 0.3)); zg.add(wire2);
    };
    const flowers = (cx: number, z: number) => { put(bush2(1.05, true), cx, z); put(bush2(0.8, true), cx + 1.1, z + 0.25); };

    // ZONA 0 — Pasirjambu: rumah warna-warni + warung kecil + jemuran
    put(house2("#f2e3c2", "#a84a38", { porch: true }), -3.1, -5.4, 0.30);
    put(house2("#cfe0ea", "#7a4a3a", { laundry: true }), 0.4, -6.2, 0.08);
    put(house2("#f6dfc8", "#96503c"), 3.9, -5.6, -0.22);
    put(house2("#e2ecd8", "#a84a38"), -6.2, -6.6, 0.5);
    put(treeRindang(1.0), -1.9, -4.4); put(treeRindang(0.85, true), 2.6, -4.5);
    put(treePisang(1.05), -4.9, -3.6); put(treePalem(0.95), 5.6, -4.2);
    fence(-2.2, -2.85); pole(4.9, -3.2);
    flowers(-3.4, 2.45); put(bush2(0.9), 3.6, 2.5); put(treePisang(0.8), -4.4, 2.9);

    newZone();
    // ZONA 8 — halaman warung bahan + kebun pisang
    put(warung(), 8.6, -5.6, -0.10);
    put(house2("#e8dcc2", "#8c5a34", { porch: true }), 4.9, -6.4, 0.28);
    put(house2("#d8e6d2", "#a84a38"), 12.3, -6.0, -0.3);
    put(treePisang(1.15), 6.1, -3.9); put(treePisang(0.95), 6.9, -4.6); put(treePisang(1.0), 10.9, -4.1);
    put(treeRindang(1.05), 11.6, -4.8); put(treeRindang(0.8, true), 5.2, -4.5);
    fence(10.6, -2.85, 9); pole(12.6, -3.2);
    flowers(5.4, 2.5); put(bush2(1.0, true), 11.4, 2.45); put(treePisang(0.75), 12.2, 3.0);

    newZone();
    // ZONA 16 — tepi sawah + gunung + pinus (lokasi tambal utama)
    zg.add(sawah(16));
    put(treePinus(1.15), 11.8, -5.2); put(treePinus(0.9), 20.6, -5.6); put(treePinus(1.3), 22.2, -7.5);
    put(treeRindang(1.1), 12.9, -4.3); put(treePalem(1.0), 19.8, -4.0);
    put(house2("#f2e3c2", "#96503c"), 21.5, -8.6, -0.35);
    pole(20.9, -3.1);
    flowers(12.8, 2.5); put(bush2(0.95), 19.6, 2.5); put(treePisang(0.8), 20.5, 3.0);

    newZone();
    // ZONA 24 — toko + masjid + rumah dua lantai
    put(toko(), 21.6, -5.8, 0.22);
    put(masjid(), 25.6, -6.4, -0.12);
    put(house2("#f6e8cc", "#a84a38", { twoStory: true, porch: true }), 29.2, -6.2, -0.3);
    put(treeRindang(1.0), 23.2, -4.4); put(treePalem(0.9), 28.1, -4.3); put(treeRindang(0.85, true), 20.4, -4.6);
    fence(27.6, -2.85, 9); pole(20.2, -3.2);
    flowers(21.2, 2.5); put(bush2(1.0), 27.8, 2.45);

    newZone();
    // ZONA 32 — Soreang: rumah beda warna + warung + palem
    put(house2("#f6d8d8", "#8c4a5a", { porch: true, laundry: true }), 29.4, -5.8, 0.26);
    put(warung(), 32.8, -6.0, -0.08);
    put(house2("#d2e4f0", "#96503c", { twoStory: true }), 36.3, -6.4, -0.28);
    put(treePalem(1.05), 30.9, -4.2); put(treeRindang(1.05), 34.9, -4.6); put(treePisang(1.0), 37.6, -4.0);
    fence(30.6, -2.85, 9); pole(36.8, -3.2);
    flowers(29.2, 2.5); put(bush2(0.95, true), 35.4, 2.5); put(treePisang(0.8), 28.4, 3.0);
    this.root.add(g);
  }
  private hideAll() {
    for (const p of this.all) p.group.visible = false;
    for (const o of [this.motorA.group, this.motorB.group, this.carA.group, this.cone1, this.cone2, this.sign,
      this.bucket, this.bucket2, this.shovel, this.tamper, this.drum, this.sack1, this.sack2,
      this.phone1, this.phone2, this.money, this.jarP.group, this.bagP, this.helmet, this.helmet2,
      this.pothole, this.patch, this.patch2, this.patch3, this.hole2, this.hole3, this.bench, this.table, this.glueBlob, this.pourStream, this.crackLines]) o.visible = false;
    for (const s of this.steam) s.visible = false;
    for (const c of this.chunks) c.visible = false;
  }
  private show(...ps: Person[]) { for (const p of ps) p.group.visible = true; }
  private attach(obj: THREE.Object3D, person: Person, side: "L" | "R", rx = 0, ry = 0, rz = 0, dy = 0) {
    obj.visible = true; person.group.updateMatrixWorld(true);
    (side === "R" ? person.handRObj : person.handLObj).getWorldPosition(obj.position);
    obj.position.y += dy; obj.rotation.set(rx, person.group.rotation.y + ry, rz);
  }
  private helmetOn(person: Person, helm: THREE.Group = this.helmet) {
    helm.visible = true; person.group.updateMatrixWorld(true);
    person.head.getWorldPosition(helm.position); helm.position.y += 0.17; helm.scale.setScalar(0.90);
    helm.rotation.set(person.head.rotation.x, person.group.rotation.y + person.head.rotation.y, 0);
  }
  private walk(person: Person, u: number, a: number, b: number, fx: number, fz: number, tx: number, tz: number, rotY: number, extra: Pose = {}) {
    this.show(person);
    const t = seg(u, a, b);
    const x = lerp(fx, tx, t), z = lerp(fz, tz, t);
    const phase = t * Math.hypot(tx - fx, tz - fz) * 8.5;
    const base: Pose = { x, z, rotY, expr: "serius", ...extra };
    const amp = Math.min(1, Math.sin(Math.PI * Math.max(0.015, Math.min(0.985, t))) * 2.4);
    person.pose(person.walkPose(base, phase, amp));
  }
  private ride(person: Person, motorG: THREE.Group, x: number, z: number, rotY: number, expr: Pose["expr"] = "serius", lean = 0.12, y = 0) {
    this.show(person); motorG.visible = true;
    motorG.position.set(x, y, z); motorG.rotation.set(0, rotY, 0);
    const back = 0.18;
    person.pose({
      x: x - Math.sin(rotY) * 0 - Math.cos(rotY) * 0 + Math.sin(rotY + Math.PI / 2) * -back * 0 - Math.sin(rotY) * back * 0,
      z, y: y + 0.52, rotY: rotY + Math.PI / 2, lean, expr, sit: 1,
      legL: [-1.15, 1.55], legR: [-1.15, 1.55],
      handLTarget: [-0.30, 0.80, 0.42], handRTarget: [0.30, 0.80, 0.42],
    });
    // geser tokoh ke jok (belakang dari arah hadap motor)
    person.group.position.x = x - Math.cos(rotY) * back;
    person.group.position.z = z + Math.sin(rotY) * back;
  }
  private kneel(person: Person, x: number, z: number, rotY: number, expr: Pose["expr"], armR: [number, number, number], armL: [number, number, number] = [-0.5, 0.3, 0.4], lean = 0.38) {
    // BERLUTUT BETULAN: lutut kiri menapak tanah (paha tegak, betis ke belakang
    // rata tanah), kaki kanan telapak rata di depan (paha mendatar, betis tegak).
    this.show(person);
    person.pose({ x, z, y: -0.30, rotY, lean, expr, headPitch: 0.38, legL: [0, 1.52], legR: [-1.45, 1.45], armL, armR });
  }
  // Pose padatkan: berdiri di barat lubang menghadap lubang, dua tangan
  // MENGGENGGAM palang tamper yang menekan tambalan (tamp 0=menekan, 1=terangkat).
  private tampPose(H: Person, hx: number, hz: number, tx: number, tz: number, tamp: number) {
    this.show(H);
    const lift = tamp * 0.18;
    H.pose({ x: hx, z: hz, rotY: 1.35, lean: 0.34 + tamp * 0.08, expr: "serius", headPitch: 0.4,
      legL: [-0.2, 0.24], legR: [0.16, 0.02],
      handLTarget: [-0.15, 0.99 + lift, 0.47], handRTarget: [0.15, 0.99 + lift, 0.47] });
    this.tamper.visible = true;
    this.tamper.position.set(tx, lift - 0.02, tz);
    this.tamper.rotation.set(0, Math.PI / 2, 0);
    this.tamper.scale.setScalar(1);
  }
  // Pose tuang: berlutut di barat lubang, dua tangan memegang ember miring
  // di atas lubang, aliran aspal masuk lubang.
  private pourPose(H: Person, u: number, tilt: number, holeX: number, holeZ: number) {
    this.show(H);
    H.pose({ x: -0.42, z: 0.55, y: -0.30, rotY: 1.35, lean: 0.42, expr: "serius", headPitch: 0.4,
      legL: [0, 1.52], legR: [-1.45, 1.45],
      handLTarget: [-0.16, 0.96, 0.48], handRTarget: [0.16, 1.02, 0.52] });
    this.bucket.visible = true;
    this.bucket.position.set(holeX - 0.36, 0.52, holeZ);
    this.bucket.rotation.set(0, 0, -tilt);
    if (tilt > 0.35) {
      this.pourStream.visible = true;
      this.pourStream.position.set(holeX - 0.04, 0.38, holeZ);
      this.pourStream.scale.set(1.15, 0.62, 1.15);
      this.pourStream.rotation.z = 0.10;
      this.steamAt(holeX, 0.12, holeZ, u, 4);
    }
  }
  private steamAt(x: number, y: number, z: number, u: number, n = 6) {
    for (let i = 0; i < n; i++) {
      const s = this.steam[i]; const ph = (u * 1.6 + i / n) % 1;
      s.visible = true;
      s.position.set(x + Math.sin(i * 2.4 + ph * 5) * 0.09, y + ph * 0.75, z + Math.cos(i * 1.7) * 0.06);
      const sc = 0.55 + ph * 1.5; s.scale.set(sc, sc * 0.8, sc);
      (s.material as THREE.MeshStandardMaterial).opacity = 0.42 * (1 - ph);
    }
  }
  private snapList: THREE.Object3D[] | null = null;
  private snapshot() {
    if (!this.snapList) { this.snapList = []; this.root.traverse((o) => this.snapList!.push(o)); }
    return this.snapList.map((o) => ({ o, p: o.position.clone(), q: o.quaternion.clone(), s: o.scale.clone(), v: o.visible }));
  }
  private slideSet: Set<THREE.Object3D> | null = null;
  update(frame: number, cam: THREE.PerspectiveCamera) {
    // JEMBATAN antar-beat 15 frame (B-7..B+7): pose/posisi/kamera diinterpolasi
    // easeInOut dari beat lama ke beat baru — nol teleport/pop/kamera lompat.
    let B = -1;
    for (let i = 1; i < BEAT_START.length; i++) if (Math.abs(frame - BEAT_START[i]) <= 7) B = i;
    if (B < 0) {
      const { beat, u, lf } = beatLocal(frame);
      const c = this.updateBeat(frame, beat, u, lf);
      this.applyCam(cam, c); return;
    }
    const startPrev = BEAT_START[B - 1], startCurr = BEAT_START[B];
    const uPrev = (frame - startPrev) / Math.max(1, BEAT_FRAMES[B - 1] - 1);
    const uCurr = (frame - startCurr) / Math.max(1, BEAT_FRAMES[B] - 1);
    const cA = this.updateBeat(frame, B, uPrev, frame - startPrev);
    const A = this.snapshot();
    const cB = this.updateBeat(frame, B + 1, uCurr, frame - startCurr);
    const Bs = this.snapshot();
    const heroA = A[this.snapList!.indexOf(this.hero.group)], heroB = Bs[this.snapList!.indexOf(this.hero.group)];
    const disp = heroA.p.distanceTo(heroB.p);
    const half = disp > 1.5 ? 1 : 4; // jembatan pendek: cut bersih, bukan morph
    const w = ease(Math.max(0, Math.min(1, (frame - (startCurr - half)) / (2 * half))));
    if (!this.slideSet) this.slideSet = new Set([...this.all.map((p) => p.group), this.motorA.group, this.motorB.group, this.carA.group]);
    for (let i = 0; i < A.length; i++) {
      const a = A[i], b = Bs[i], o = a.o;
      if (!a.v && !b.v) { o.visible = false; continue; }
      const slide = this.slideSet.has(o);
      if (!slide && o !== this.setGroup && a.v !== b.v) {
        o.visible = b.v ? w >= 0.5 : w < 0.5;
        const src = (w < 0.5 ? a : b);
        o.position.copy(src.p); o.quaternion.copy(src.q); o.scale.copy(src.s);
        continue;
      }
      o.visible = true;
      let pa = a.p, pb = b.p, sa = a.s, sb = b.s;
      const helm = o === this.helmet || o === this.helmet2;
      if (!a.v) { // muncul: tokoh/kendaraan masuk dari samping, prop membesar, helm turun ke kepala
        if (slide) { pa = b.p.clone(); pa.x += (b.p.x >= 0 ? 2.1 : -2.1); }
        else { pa = b.p; sa = b.s; }
      }
      if (!b.v) {
        if (slide) { pb = a.p.clone(); pb.x += (a.p.x >= 0 ? 2.1 : -2.1); }
        else { pb = a.p; sb = a.s; }
      }
      if (o === this.setGroup) o.position.copy(w < 0.5 ? pa : pb);
      else o.position.lerpVectors(pa, pb, w);
      o.quaternion.slerpQuaternions(a.q, b.q, w);
      o.scale.set(lerp(sa.x, sb.x, w), lerp(sa.y, sb.y, w), lerp(sa.z, sb.z, w));
    }
    const c = { side: lerp(cA.side, cB.side, w), dist: lerp(cA.dist, cB.dist, w), camY: lerp(cA.camY, cB.camY, w),
      lookX: lerp(cA.lookX, cB.lookX, w), lookY: lerp(cA.lookY, cB.lookY, w), lookZ: lerp(cA.lookZ, cB.lookZ, w), drift: lerp(cA.drift, cB.drift, w) };
    this.applyCam(cam, c);
  }
  private applyCam(cam: THREE.PerspectiveCamera, c: { side: number; dist: number; camY: number; lookX: number; lookY: number; lookZ: number; drift: number }) {
    cam.position.set(c.lookX + c.side + c.drift, c.camY + 0.25, c.lookZ + c.dist + 0.85);
    cam.lookAt(c.lookX, c.lookY, c.lookZ);
    cam.fov = 46; cam.updateProjectionMatrix();
  }
  private updateBeat(frame: number, beat: number, u: number, lf: number) {
    this.hideAll();
    const blink = (frame % 78) < 4 ? 1 : 0;
    const mouth = 0.25 + 0.3 * Math.abs(Math.sin(frame * 0.55));
    // kamera: side = offset menyamping 3/4, dist = jarak, look tetap dekat tengah
    let side = 1.55, dist = 4.35, camY = 1.95, lookX = 0, lookY = 0.88, lookZ = 0;
    const H = this.hero;
    const holeX = 0.42, holeZ = 0.55;
    const ZONE = [0,0,16,0,0,0,0,0,8,8,8,8,16,8,16,8,16,16,24,16,16,16,16,24,24,16,32,32,32,32,0,32,32];
    this.setGroup.position.x = -ZONE[beat - 1];
    this.zoneGroups.forEach((zg2, i) => { zg2.visible = Math.abs(i * 8 - ZONE[beat - 1]) <= 8; });
    const hole = (patchT = 0, glueT = 0) => {
      this.pothole.visible = patchT < 0.98; this.pothole.position.set(holeX, 0.01, holeZ); this.pothole.scale.set(0.72, 0.72 * Math.max(0.06, 1 - patchT * 1.15), 0.72);
      if (glueT > 0) { this.glueBlob.visible = true; this.glueBlob.position.set(holeX, 0.045, holeZ); this.glueBlob.scale.set(0.86 * glueT, 1, 0.65 * glueT); }
      if (patchT > 0) { this.patch.visible = true; this.patch.position.set(holeX, 0.028, holeZ); this.patch.scale.set(0.88 * patchT, 1, 0.65 * patchT); }
    };
    switch (beat) {
      case 1: { // HOOK: berhenti, turun, angkat ember ke lubang (kata: menambal)
        hole(); this.motorA.group.visible = true;
        const rx = lerp(-2.5, -0.95, seg(u, 0, 0.38));
        this.ride(H, this.motorA.group, rx, 0.95, 0, "serius"); this.helmetOn(H);
        if (u > 0.38) {
          const t = seg(u, 0.38, 0.62);
          H.pose({ x: lerp(-0.95, -0.45, t), z: 0.95, y: lerp(0.52, 0, t), rotY: lerp(Math.PI / 2, 0.5, t), expr: "serius", sit: 1 - t, legL: [-1.15 + t * 1.1, 1.55 - t * 1.4], legR: [-1.15 + t * 1.1, 1.55 - t * 1.4], armR: [-0.4, 0.3, 0.4], armL: [-0.4, 0.3, 0.4] });
          this.helmetOn(H);
        }
        this.bucket.visible = true;
        if (u <= 0.62) { this.bucket.position.set(rx - 0.76, 0.94, 0.95); this.bucket.rotation.set(0, 0, 0); }
        if (u > 0.62) {
          this.walk(H, u, 0.62, 0.92, -0.45, 0.95, -0.28, 0.72, 1.05, { expr: "serius", armR: [-0.75, 0.25, 0.25] });
          this.helmetOn(H);
          const pick = seg(u, 0.62, 0.78);
          H.group.updateMatrixWorld(true);
          const hp = V3(); H.handRObj.getWorldPosition(hp); hp.y -= 0.38;
          this.bucket.position.lerpVectors(V3(-1.71, 0.94, 0.95), hp, pick);
        }
        side = 1.7; dist = 4.6; lookX = rx * 0.72 - 0.18; break;
      }
      case 2: { // perkenalkan: berdiri samping motor, lepas helm, senyum ke kamera
        this.motorA.group.visible = true; this.motorA.group.position.set(-0.85, 0, 0.55); this.motorA.group.rotation.y = 0.25;
        this.show(H);
        const lift = seg(u, 0.25, 0.6);
        H.pose({ x: 0.28, z: 0.35, rotY: 0.28, expr: u > 0.6 ? "senyum" : "serius", blink, mouth,
          armL: [-0.3 - lift * 0.55, 0.35, 0.3 + lift * 0.35], armR: [-0.3 - lift * 0.85, 0.35, 0.3 + lift * 0.45], headPitch: -lift * 0.15 });
        this.helmet.visible = true;
        H.group.updateMatrixWorld(true);
        const hp = V3(); H.head.getWorldPosition(hp);
        this.helmet.position.set(hp.x + lift * 0.42, hp.y + 0.17 - lift * 0.88, hp.z + lift * 0.22); this.helmet.scale.setScalar(0.90);
        this.helmet.rotation.set(lift * 0.4, 0.28 - lift * 1.1, lift * 0.3);
        if (lift > 0.4) { // helm mendarat ke tangan berfase, nempel tangan di akhir
          const hp2 = V3(); H.handRObj.getWorldPosition(hp2); hp2.y -= 0.05;
          this.helmet.position.lerp(hp2, seg(u, 0.42, 0.72));
        }
        side = -1.5; dist = 4.0; break;
      }
      case 3: { // narik penumpang keliling: motor jalan + penumpang, latar paralaks
        const x = lerp(-1.55, 1.15, seg(u, 0.05, 0.95));
        this.ride(H, this.motorA.group, x, 0.85, 0, "senyum"); this.helmetOn(H);
        this.show(this.pass);
        this.pass.pose({ x: x - 0.62, z: 0.85, y: 0.52, rotY: Math.PI / 2, expr: "senyum", sit: 1, legL: [-1.15, 1.55], legR: [-1.15, 1.55], handLTarget: [-0.24, 0.72, 0.30], handRTarget: [0.24, 0.72, 0.30] });
        this.helmetOn(this.pass, this.helmet2);
        side = 1.3; dist = 4.95; lookX = x * 0.88 - 0.18; break;
      }
      case 4: { // menghantam lubang -> terjatuh (fase: jalan, hantam, jatuh)
        hole();
        const t = seg(u, 0.05, 0.55);
        const x = lerp(-1.05, holeX - 0.55, t);
        const fall = seg(u, 0.55, 0.8);
        this.motorA.group.visible = true;
        this.motorA.group.position.set(x + fall * 0.35, fall * 0.02, 0.72);
        this.motorA.group.rotation.set(fall * 1.25, 0.1 * fall, fall * 0.15);
        this.show(H);
        if (fall < 0.05) { this.ride(H, this.motorA.group, x, 0.72, 0, u > 0.4 ? "kaget" : "serius"); this.motorA.group.rotation.set(0, 0, 0); }
        else {
          H.pose({ x: x + fall * 0.10, z: 0.95 + fall * 0.35, y: lerp(0.52, -0.30, fall), rotY: Math.PI / 2, roll: fall * 0.38, lean: fall * 0.4,
            expr: "kaget", mouth: 0.9, legL: [lerp(-1.15, 0, fall), lerp(1.55, 1.52, fall)], legR: [lerp(-1.15, -0.9, fall), lerp(1.55, 1.2, fall)],
            armL: [-0.4 - fall * 1.8, 0.3 + fall * 0.4, 0.4 - fall * 0.1], armR: [-0.4 - fall * 1.0, 0.3 + fall * 0.6, 0.4 + fall * 0.1] });
        }
        this.helmetOn(H);
        side = -1.6; dist = 4.5; lookX = -0.15; break;
      }
      case 5: { // handphone retak: bangun, pungut, lihat layar retak (CU)
        hole(); this.motorA.group.visible = true;
        this.motorA.group.position.set(0.95, 0.02, 0.35); this.motorA.group.rotation.set(1.25, 0.1, 0.15); this.motorA.group.scale.setScalar(0.88);
        const rise = seg(u, 0.1, 0.45);
        this.show(H);
        H.pose({ x: 0.02, z: 0.75, y: lerp(-0.30, 0, rise), rotY: 0.45, roll: (1 - rise) * 0.22, lean: 0.38 - rise * 0.2,
          expr: "sedih", headPitch: 0.35, legL: [lerp(0, -0.05, rise), lerp(1.52, 0.08, rise)], legR: [lerp(-1.45, 0.05, rise), lerp(1.45, 0.08, rise)],
          handRTarget: [0.14, 1.00, 0.36], armL: [-0.4, 0.3, 0.4] });
        this.helmetOn(H);
        this.attach(this.phone1, H, "R", -0.5, 0, 0, 0.05); this.phone1.scale.setScalar(1.35);
        this.crackLines.visible = u > 0.45; this.crackLines.scale.setScalar(1.35 * (0.2 + 0.8 * seg(u, 0.45, 0.65)));
        this.crackLines.position.copy(this.phone1.position); this.crackLines.rotation.copy(this.phone1.rotation);
        side = 1.15; dist = 3.65; camY = 1.75; lookY = 0.95; lookX = -0.12; break;
      }
      case 6: { // aplikasi tak bisa dipakai: ketuk layar, geleng, order berhenti
        this.motorA.group.visible = true; this.motorA.group.position.set(-1.05, 0, 0.5); this.motorA.group.rotation.y = 0.2;
        this.show(H);
        const tap = Math.abs(Math.sin(u * Math.PI * 6)) * pulse(u, 0.15, 0.65);
        H.pose({ x: 0.25, z: 0.4, rotY: 0.3, expr: u > 0.65 ? "sedih" : "serius", headPitch: 0.42, headYaw: u > 0.65 ? Math.sin((u - 0.65) * 22) * 0.22 : 0,
          handLTarget: [-0.13, 1.02, 0.34], handRTarget: [0.11, 1.05 + tap * 0.05, 0.36] });
        this.attach(this.phone1, H, "L", -0.55, 0, 0, 0.04);
        this.crackLines.visible = true; this.crackLines.position.copy(this.phone1.position); this.crackLines.rotation.copy(this.phone1.rotation);
        side = -1.25; dist = 3.6; lookY = 0.95; break;
      }
      case 7: { // kesal tapi bukan mengeluh: remas tangan, tatap lubang, bangkit tekad
        hole();
        this.show(H);
        const stand = seg(u, 0.45, 0.75);
        H.pose({ x: -0.5, z: 0.68, y: lerp(-0.30, 0, stand), rotY: 1.25, lean: lerp(0.42, 0.08, stand), expr: u > 0.75 ? "serius" : "sedih",
          headPitch: lerp(0.42, 0.05, stand), legL: [lerp(0, -0.05, stand), lerp(1.52, 0.08, stand)], legR: [lerp(-1.45, 0.05, stand), lerp(1.45, 0.08, stand)],
          armL: [-0.7, 0.25, 0.7], armR: [-1.0, 0.2, 0.55] });
        side = 1.6; dist = 4.1; break;
      }
      case 8: { // jangan sampai orang lain jatuh: tunjuk lubang, motor lain lewat selamat
        hole();
        this.show(H);
        H.pose({ x: -0.55, z: 1.18, rotY: 0.95, lean: 0.18, expr: "serius", headPitch: 0.25,
          armR: [-1.25, 0.15, 0.08], armL: [-0.3, 0.3, 0.4], legL: [-0.12, 0.1], legR: [0.14, 0.12] });
        const mx = lerp(-3.2, 3.2, seg(u, 0.35, 0.98));
        this.ride(this.man2, this.motorB.group, mx, 0.05, 0, "senyum"); this.helmetOn(this.man2, this.helmet2);
        side = -1.7; dist = 4.7; lookX = -0.38; break;
      }
      case 9: { // belajar dari video: duduk teras, scroll handphone, angguk
        this.show(H);
        H.pose({ x: -0.15, z: 0.2, y: 0.10, rotY: 0.35, sit: 1, legL: [-1.35, 1.35], legR: [-1.35, 1.35], expr: u > 0.6 ? "lega" : "serius", headPitch: 0.4 - seg(u, 0.6, 0.85) * 0.25,
          handLTarget: [-0.13, 0.92, 0.36], handRTarget: [0.12, 0.94, 0.37] });
        this.attach(this.phone1, H, "L", -0.55, 0, 0, 0.04);
        this.bench.visible = true; this.bench.position.set(-0.15, 0, 0.02); this.bench.rotation.y = 0.35;
        this.bucket.visible = true; this.bucket.position.set(0.75, 0, 0.45);
        this.shovel.visible = true; this.shovel.position.set(1.0, 0.62, 0.3); this.shovel.rotation.z = 0.35;
        side = 1.35; dist = 3.7; lookY = 0.82; break;
      }
      case 10: { // dua hari pelajari bahan: aduk drum, cium/lihat aspal, catat
        this.drum.visible = true; this.drum.position.set(0.55, 0, 0.1);
        this.steamAt(0.55, 1.0, 0.1, u, 5);
        this.show(H);
        const stir = Math.sin(u * Math.PI * 5) * pulse(u, 0.1, 0.75);
        H.pose({ x: -0.42, z: 0.5, rotY: 1.1, lean: 0.3, expr: "serius", headPitch: 0.35,
          handLTarget: [-0.20, 1.00, 0.30 + stir * 0.03], handRTarget: [0.16 + stir * 0.05, 0.98, 0.34 + stir * 0.04], legL: [-0.2, 0.24], legR: [0.16, 0.02] });
        this.shovel.visible = true;
        this.shovel.position.set(0.10 + stir * 0.05, 0.78, 0.28 + stir * 0.04);
        this.shovel.rotation.set(0.15, 0, 0.68);
        this.sack1.visible = true; this.sack1.position.set(-0.95, 0, 0.75);
        side = -1.6; dist = 4.2; break;
      }
      case 11: { // beli bahan sendiri: serahkan uang, terima karung+ember
        this.show(H, this.woman);
        const give = seg(u, 0.3, 0.6);
        H.pose({ x: -0.55, z: 0.45, rotY: 1.15, expr: "serius", armR: [-1.15 * give - 0.25, 0.2, 0.25], armL: [-0.5, 0.3, 0.5] });
        this.woman.pose({ x: 0.62, z: 0.35, rotY: -1.15, expr: "senyum", armL: [-1.1 * give - 0.25, 0.2, 0.25], armR: [-0.4, 0.3, 0.5] });
        this.money.visible = true;
        H.group.updateMatrixWorld(true); this.woman.group.updateMatrixWorld(true);
        const a = V3(), b = V3(); H.handRObj.getWorldPosition(a); this.woman.handLObj.getWorldPosition(b);
        this.money.position.lerpVectors(a, b, seg(u, 0.45, 0.75)); this.money.position.y += 0.03;
        this.sack1.visible = true; this.sack1.position.set(0.95, 0, 0.85);
        this.bucket2.visible = true; this.bucket2.position.set(0.55, 0, 0.95);
        this.sack2.visible = true; this.sack2.position.set(1.15, 0, 0.35); this.sack2.scale.set(1, 1, 1);
        side = 1.55; dist = 4.15; break;
      }
      case 12: { // lima ratus ribu: hitung uang di meja, tumpukan menyusut ke karung bahan
        this.show(H);
        const count = Math.sin(u * Math.PI * 6) * 0.05 * pulse(u, 0.1, 0.8);
        H.pose({ x: -0.3, z: 0.35, rotY: 0.4, lean: 0.28, expr: "serius", headPitch: 0.42,
          handLTarget: [-0.16, 0.86, 0.42], handRTarget: [0.14 + count, 0.92 + Math.abs(count), 0.44] });
        this.money.visible = true; this.money.position.set(0.22, 0.76, 0.70); this.money.scale.setScalar(1.6 - seg(u, 0.2, 0.85) * 0.7);
        this.table.visible = true; this.table.position.set(0.22, 0, 0.70); this.table.rotation.y = 0.15;
        this.sack1.visible = true; this.sack1.position.set(0.95, 0, 0.25);
        this.bucket.visible = true; this.bucket.position.set(-0.95, 0, 0.8);
        side = -1.3; dist = 3.65; lookY = 0.85; break;
      }
      case 13: { // delapan puluh ribu sehari: terima uang penumpang, lihat receh
        const x = lerp(-1.2, -0.55, seg(u, 0, 0.4));
        this.ride(H, this.motorA.group, x, 0.8, 0, "serius"); this.helmetOn(H);
        this.show(this.pass);
        const off = seg(u, 0.4, 0.65);
        this.pass.pose({ x: x - 0.62 + off * 0.15, z: 0.8 + off * 0.55, y: lerp(0.52, 0, off), rotY: lerp(Math.PI / 2, -0.6, off),
          expr: "senyum", sit: 1 - off, legL: [-1.15 + off * 1.1, 1.55 - off * 1.45], legR: [-1.15 + off * 1.1, 1.55 - off * 1.45],
          armR: [-0.4 - seg(u, 0.65, 0.85) * 0.8, 0.25, 0.3], armL: [-0.4, 0.3, 0.4] });
        this.helmetOn(this.pass, this.helmet2);
        if (u > 0.65) { this.money.visible = true; this.attach(this.money, this.pass, "R", 0, 0, 0, 0.02); this.money.scale.setScalar(0.8 * (0.15 + 0.85 * seg(u, 0.65, 0.8))); }
        side = 1.6; dist = 4.85; lookX = -0.72; break;
      }
      case 14: { // sisihkan uang: masukkan ke toples, toples makin penuh
        this.show(H);
        const drop = Math.sin(u * Math.PI * 4) * 0.06 * pulse(u, 0.1, 0.85);
        H.pose({ x: -0.42, z: 0.4, rotY: 0.55, lean: 0.22, expr: "serius", headPitch: 0.38,
          handLTarget: [-0.18, 0.84, 0.40], handRTarget: [0.34 + drop, 1.28 + Math.abs(drop), 0.46] });
        this.jarP.group.visible = true; this.jarP.group.position.set(0.14, 0.75, 0.62);
        this.jarP.fill.scale.y = 0.35 + seg(u, 0.15, 0.9) * 0.65; this.jarP.fill.position.y = 0.20 * this.jarP.fill.scale.y + 0.02;
        this.table.visible = true; this.table.position.set(0.14, 0, 0.62); this.table.rotation.y = 0.1;
        this.money.visible = u < 0.85; this.money.scale.setScalar(0.9);
        if (this.money.visible) this.attach(this.money, H, "R", 0, 0, 0, 0.02);
        this.drum.visible = true; this.drum.position.set(1.05, 0, -0.15); this.drum.scale.setScalar(0.85);
        side = -1.45; dist = 3.8; lookY = 0.85; break;
      }
      case 15: { // aspal bekas terkelupas: berlutut, pungut serpihan satu-satu masuk karung
        hole();
        this.show(H);
        const cyc = (u * 3) % 1;
        const toSack = seg(cyc, 0.35, 0.65), back = seg(cyc, 0.8, 1);
        const k = toSack * (1 - back);
        H.pose({ x: -0.42, z: 0.92, y: -0.30, rotY: lerp(1.25, 0.55, k), lean: 0.44, expr: "serius", headPitch: 0.42,
          legL: [0, 1.52], legR: [-1.45, 1.45],
          handRTarget: [lerp(0.10, 0.20, k), lerp(0.74, 1.02, seg(cyc, 0.15, 0.65) * (1 - back)), lerp(0.55, 0.10, k)],
          armL: [-0.75, 0.3, 0.55] });
        this.sack1.visible = true; this.sack1.position.set(-0.76, 0, 1.24); this.sack1.scale.setScalar(0.9);
        for (let i = 0; i < 5; i++) {
          const ch = this.chunks[i]; ch.visible = true;
          if (i === 0 && cyc > 0.15 && cyc < 0.72) {
            H.group.updateMatrixWorld(true);
            H.handRObj.getWorldPosition(ch.position); ch.position.y -= 0.05;
          } else if (i < 2) { ch.position.set(-0.76 + (i - 0.5) * 0.12, 0.55, 1.24); }
          else { ch.position.set(0.30 + (i - 3) * 0.16, 0.06, 0.70 + (i % 2) * 0.14); }
          ch.rotation.set(i * 1.3, i * 2.1, 0); ch.scale.setScalar(1.25);
        }
        side = 1.65; dist = 4.4; lookY = 0.75; lookX = -0.22; break;
      }
      case 16: { // cairkan 2-3 jam: drum menyala, aduk, uap, matahari bergeser (cahaya menghangat)
        this.drum.visible = true; this.drum.position.set(0.45, 0, 0.15); this.drum.scale.setScalar(1.1);
        this.steamAt(0.45, 1.08, 0.15, u, 7);
        const flame = this.drum.getObjectByName("flame"); if (flame) flame.scale.set(1, 0.85 + Math.sin(frame * 0.7) * 0.25, 1);
        this.show(H);
        const stir = Math.sin(u * Math.PI * 7);
        H.pose({ x: -0.48, z: 0.55, rotY: 1.1, lean: 0.32, expr: "serius", headPitch: 0.35,
          handLTarget: [-0.20, 1.02, 0.32 + stir * 0.03], handRTarget: [0.16 + stir * 0.05, 1.00, 0.36 + stir * 0.04], legL: [-0.2, 0.24], legR: [0.16, 0.02] });
        this.shovel.visible = true;
        this.shovel.position.set(0.08 + stir * 0.05, 0.84, 0.32 + stir * 0.04);
        this.shovel.rotation.set(0.15, 0, 0.68);
        this.bucket.visible = true; this.bucket.position.set(-1.0, 0, 0.95);
        this.sun.position.set(lerp(7, 2, u), lerp(11, 8, u), 6);
        side = -1.65; dist = 4.3; break;
      }
      case 17: { // tandai+foto lubang sambil narik: berhenti sebentar, foto handphone
        hole();
        this.motorA.group.visible = true; this.motorA.group.position.set(-1.18, 0, 0.78); this.motorA.group.rotation.y = 0.15;
        this.show(H);
        const aim = seg(u, 0.25, 0.55);
        H.pose({ x: -0.38, z: 0.95, rotY: 1.2, lean: 0.12 + aim * 0.22, expr: "serius", headPitch: 0.2 + aim * 0.25,
          legL: [-0.2, 0.24], legR: [0.16, 0.02],
          handLTarget: [-0.13, 1.04, 0.32 + aim * 0.14], handRTarget: [0.13, 1.04, 0.32 + aim * 0.14] });
        this.helmetOn(H);
        this.attach(this.phone1, H, "L", -0.55, 0, 0, 0.03); this.phone1.scale.setScalar(1.3);
        this.cone1.visible = true; this.cone1.position.set(-0.18, 0, 0.28); this.cone1.scale.setScalar(1);
        side = 1.5; dist = 4.0; lookX = -0.12; break;
      }
      case 18: { // kembali bawa peralatan: motor datang bawa ember+sekop+kerucut
        hole();
        const x = lerp(-2.25, -0.85, seg(u, 0.05, 0.75));
        this.ride(H, this.motorA.group, x, 1.15, 0, "serius"); this.helmetOn(H);
        this.bucket.visible = true; this.bucket.position.set(x + 0.02, 0.44, 1.34);
        this.shovel.visible = true; this.shovel.position.set(x - 0.58, 1.02, 1.32); this.shovel.rotation.set(0, 0, 1.18);
        this.cone1.visible = true; this.cone1.position.set(x - 0.80, 0.94, 1.15); this.cone1.scale.setScalar(0.85);
        if (u > 0.75) { const t = seg(u, 0.75, 1); H.pose({ x: lerp(-1.03, -0.7, t), z: 1.15, y: lerp(0.52, 0.1, t), rotY: Math.PI / 2, expr: "serius", sit: 1 - t * 0.8, legL: [-1.15 + t, 1.55 - t * 1.3], legR: [-1.15 + t, 1.55 - t * 1.3], armR: [-0.5, 0.3, 0.4], armL: [-0.5, 0.3, 0.4] }); this.helmetOn(H); }
        side = -1.55; dist = 4.55; lookX = x * 0.82; break;
      }
      case 19: { // izin kepala desa: salaman + angguk
        this.show(H, this.elder);
        const shake = Math.sin(u * Math.PI * 6) * 0.05 * pulse(u, 0.35, 0.8);
        H.pose({ x: -0.58, z: 0.45, rotY: 1.2, lean: 0.14, expr: "senyum", headPitch: 0.18 + pulse(u, 0.55, 0.9) * 0.22,
          armR: [-1.05, 0.15, 0.35 + shake], armL: [-0.35, 0.3, 0.45] });
        this.elder.pose({ x: 0.62, z: 0.35, rotY: -1.2, expr: "senyum", headPitch: pulse(u, 0.6, 0.95) * 0.2,
          armL: [-1.05, 0.15, 0.35 - shake], armR: [-0.35, 0.3, 0.45] });
        this.bucket.visible = true; this.bucket.position.set(-1.0, 0, 0.9);
        this.cone1.visible = true; this.cone1.position.set(-0.95, 0, 0.35);
        side = 1.6; dist = 4.1; break;
      }
      case 20: { // pasang kerucut+papan: jalan pasang satu-satu, mobil melambat lewat
        hole();
        const t1 = seg(u, 0.1, 0.45), t2 = seg(u, 0.5, 0.85);
        this.walk(H, u, 0.05, 0.9, -1.15, 1.38, 1.05, 1.3, Math.PI / 2, { expr: "serius", armR: [-0.45, 0.3, 0.25] });
        this.helmetOn(H);
        this.cone1.visible = true;
        if (t1 < 1) { this.attach(this.cone1, H, "R", 0, 0, 0, -0.54); }
        else this.cone1.position.set(-0.35, 0, 1.18);
        this.cone2.visible = t2 > 0;
        if (t2 > 0 && t2 < 1) this.attach(this.cone2, H, "R", 0, 0, 0, -0.54);
        else if (t2 >= 1) this.cone2.position.set(1.18, 0, 1.22);
        this.sign.visible = true;
        this.sign.position.set(-0.85, 0, -0.05); this.sign.rotation.y = 0.35;
        const cx = lerp(-3.4, 3.4, seg(u, 0.45, 1));
        this.carA.group.visible = true; this.carA.group.position.set(cx, 0, -0.55); this.carA.group.rotation.y = 0;
        side = -1.7; dist = 4.85; camY = 2.1; lookX = lerp(-0.55, 0.4, seg(u, 0.05, 0.9)); break;
      }
      case 21: { // bersihkan -> perekat -> tuang aspal (tiga fase jelas, berlutut di samping lubang)
        const clean = seg(u, 0.05, 0.38), glue = seg(u, 0.42, 0.62), pour = seg(u, 0.66, 0.97);
        hole(pour * 0.55, glue);
        this.cone1.visible = true; this.cone1.position.set(-0.35, 0, 1.18);
        this.sign.visible = true; this.sign.position.set(-0.85, 0, -0.05); this.sign.rotation.y = 0.35;
        if (u < 0.66) {
          // sekop eksplisit: mata sekop DI DALAM lubang menyapu, dua tangan di tongkat
          const sweep = Math.sin(u * Math.PI * (u < 0.42 ? 8 : 6)) * 0.10;
          this.show(H);
          H.pose({ x: -0.48, z: 0.55, y: -0.30, rotY: 1.35, lean: 0.44, expr: "serius", headPitch: 0.42,
            legL: [0, 1.52], legR: [-1.45, 1.45],
            handLTarget: [-0.14, 1.18, 0.30 + sweep * 0.3], handRTarget: [0.14, 0.94, 0.46 + sweep * 0.5] });
          this.shovel.visible = true;
          this.shovel.position.set(0.06, 0.47, holeZ + sweep);
          this.shovel.rotation.set(sweep * 1.4, 0, 0.65);
          if (u < 0.42) {
            for (let i = 0; i < 4; i++) {
              const ch = this.chunks[i]; const ph = (u * 3 + i / 4) % 1;
              ch.visible = clean > 0.1 && clean < 0.95;
              ch.position.set(holeX - ph * 0.9, 0.05 + Math.sin(ph * Math.PI) * 0.3, holeZ + 0.25 + ph * 0.4);
            }
          } else {
            this.bucket2.visible = true; this.bucket2.position.set(-0.78, 0, 1.05);
            this.bucket.visible = true; this.bucket.position.set(-0.95, 0, 0.55); this.bucket.rotation.set(0, 0, 0);
          }
        } else {
          const tilt = seg(u, 0.72, 0.87) * 1.05 - seg(u, 0.94, 1) * 1.05;
          this.pourPose(H, u, tilt, holeX, holeZ);
          const grab = seg(u, 0.66, 0.76);
          if (grab < 1) this.bucket.position.lerpVectors(V3(-0.95, 0, 0.55), V3(holeX - 0.36, 0.52, holeZ), grab);
          this.shovel.visible = true; this.shovel.position.set(-0.80, 0.42, 0.30); this.shovel.rotation.set(0, 0, 0.55);
        }
        this.helmetOn(H);
        side = 1.55; dist = 4.05; lookY = 0.78; break;
      }
      case 22: { // ratakan+padatkan: tamper naik-turun, tambalan sejajar
        const tamp = Math.abs(Math.sin(u * Math.PI * 5)) * pulse(u, 0.08, 0.88);
        hole(0.55 + seg(u, 0.1, 0.9) * 0.45);
        this.cone1.visible = true; this.cone1.position.set(-0.35, 0, 1.18);
        this.cone2.visible = true; this.cone2.position.set(1.25, 0, 1.05);
        this.tampPose(H, -0.10, 0.55, holeX - 0.04, holeZ, tamp);
        this.helmetOn(H);
        if (u > 0.88) this.steamAt(holeX, 0.1, holeZ, u, 3);
        side = -1.6; dist = 4.15; lookY = 0.8; break;
      }
      case 23: { // selesai 20-30 menit: usap keringat, motor lewat mulus di atas tambalan
        hole(1);
        this.cone1.visible = true; this.cone1.position.set(-0.58, 0, 1.12);
        this.show(H);
        const wipe = pulse(u, 0.15, 0.55);
        H.pose({ x: -0.12, z: 1.42, rotY: 0.7, expr: u > 0.3 ? "lega" : "serius", headPitch: -wipe * 0.12,
          armR: [-0.4 - wipe * 2.0, 0.3, 0.4 + wipe * 1.1], armL: [-0.35, 0.35, 0.45], legL: [-0.1, 0.1], legR: [0.14, 0.12] });
        
        const mx = lerp(-3.0, 3.0, seg(u, 0.38, 0.95));
        this.ride(this.woman, this.motorB.group, mx, 0.55, 0, "senyum", 0.08);
        this.helmetOn(this.woman, this.helmet2);
        side = 1.65; dist = 4.6; lookX = 0.12; break;
      }
      case 24: { // bukan petugas, tak digaji: geleng, tunjuk diri, angkat bahu
        hole(1);
        this.show(H, this.man2);
        this.man2.pose({ x: 0.68, z: 0.75, rotY: -1.0, expr: "kaget", mouth: 0.7, armR: [-1.2, 0.2, 0.15], armL: [-0.35, 0.3, 0.4] });
        const shrug = pulse(u, 0.45, 0.85);
        H.pose({ x: -0.45, z: 0.7, rotY: 0.95, expr: "senyum", headYaw: Math.sin(u * Math.PI * 4) * 0.18 * pulse(u, 0.1, 0.45),
          armL: [-0.5 - shrug * 0.7, 0.35 + shrug * 0.55, 0.7], armR: [-0.9, 0.25, 0.9 - shrug * 0.3] });
        this.bucket.visible = true; this.bucket.position.set(-0.85, 0, 1.1);
        this.tamper.visible = true; this.tamper.position.set(-0.15, 0, 1.25); this.tamper.rotation.z = 0.3;
        side = -1.55; dist = 4.1; break;
      }
      case 25: { // biaya dari kantong narik: ambil uang saku -> ember bahan
        this.show(H);
        const move = seg(u, 0.3, 0.75);
        H.pose({ x: -0.4, z: 0.55, rotY: 0.6, lean: 0.2, expr: "serius", headPitch: 0.35,
          armR: [-0.6 - move * 0.65, 0.25, 0.8 - move * 0.5], armL: [-0.45, 0.3, 0.5] });
        this.money.visible = true; this.money.scale.setScalar(0.95);
        H.group.updateMatrixWorld(true);
        const a = V3(); H.handRObj.getWorldPosition(a); a.y += 0.02;
        this.money.position.lerpVectors(a, V3(0.45, 0.40, 0.85), seg(u, 0.78, 0.92));
        this.bucket.visible = true; this.bucket.position.set(0.45, 0, 0.85);
        this.sack1.visible = true; this.sack1.position.set(0.95, 0, 0.35);
        this.motorA.group.visible = true; this.motorA.group.position.set(-1.1, 0, 0.35); this.motorA.group.rotation.y = 0.3;
        side = 1.45; dist = 3.9; break;
      }
      case 26: { // berpindah Ciwidey-Katapang-Soreang: padatkan di tiap tambalan, jalan pindah
        const centers = [-1.5, 0.42, 1.9];
        // jadwal: diam padat / jalan / diam padat / jalan / diam padat
        const segT: [number, number, number][] = [[0, 0.20, 0], [0.20, 0.36, -1], [0.36, 0.56, 1], [0.56, 0.72, -1], [0.72, 1, 2]];
        let cur = 0, walkT = -1, from = 0, to = 0;
        for (let i = 0; i < segT.length; i++) {
          if (u >= segT[i][0] && u <= segT[i][1]) {
            if (segT[i][2] >= 0) cur = segT[i][2];
            else { walkT = seg(u, segT[i][0], segT[i][1]); from = i === 1 ? 0 : 1; to = from + 1; cur = to; }
          }
        }
        for (let i = 0; i < 3; i++) {
          const dwellStart = [0, 0.36, 0.72][i], dwellEnd = [0.20, 0.56, 1][i];
          const done = i < cur || (walkT >= 0 && i <= from) ? 1 : seg(u, dwellStart, dwellEnd);
          const hp = [this.hole2, null, this.hole3][i], pp = [this.patch2, null, this.patch3][i];
          if (i === 1) hole(Math.max(done, 0.25));
          else if (hp && pp) {
            const d = Math.max(done, 0.25);
            hp.visible = d < 0.98; hp.position.set(centers[i], 0.01, 0.55);
            hp.scale.set(0.72, 0.72 * Math.max(0.06, 1 - d * 1.15), 0.72);
            pp.visible = true; pp.position.set(centers[i], 0.028, 0.55); pp.scale.set(0.88 * d, 1, 0.65 * d);
          }
        }
        const tamp = Math.abs(Math.sin(u * Math.PI * 9));
        if (walkT >= 0) {
          const fx = centers[from] - 0.52, tx = centers[to] - 0.52;
          this.walk(H, walkT, 0, 1, fx, 0.72, tx, 0.72, Math.PI / 2, { expr: "serius", armR: [-0.55, 0.3, 0.3] });
          this.tamper.visible = true;
          H.group.updateMatrixWorld(true);
          H.handRObj.getWorldPosition(this.tamper.position);
          this.tamper.position.y -= 1.0; this.tamper.rotation.set(0, Math.PI / 2, 0.1);
        } else {
          this.tampPose(H, centers[cur] - 0.52, 0.55, centers[cur] - 0.04, 0.55, tamp);
        }
        this.helmetOn(H);
        const hx = H.group.position.x;
        const zoneC = walkT >= 0 ? lerp([16, 24, 32][from], [16, 24, 32][to], walkT) : [16, 24, 32][cur];
        this.setGroup.position.x = -zoneC;
        this.zoneGroups.forEach((zg2, i) => { zg2.visible = Math.abs(i * 8 - zoneC) <= 9; });
        side = 1.8; dist = 4.6; camY = 2.05; lookY = 0.8; lookX = hx * 0.72; break;
      }
      case 27: { // orang lewat berhenti heran: dua warga menunjuk, hero tetap kerja
        hole(0.8);
        this.show(H, this.woman, this.kid);
        const tamp = Math.abs(Math.sin(u * Math.PI * 5)) * pulse(u, 0.1, 0.95);
        this.tampPose(H, -0.10, 0.55, holeX - 0.04, holeZ, tamp);
        this.helmetOn(H);
        const arrive = seg(u, 0.1, 0.45);
        const swA = Math.sin(arrive * 9) * 0.5 * Math.min(1, Math.sin(Math.PI * Math.max(0.02, Math.min(0.98, arrive))) * 2.4);
        this.woman.pose({ x: lerp(1.95, 0.95, arrive), z: 1.25, rotY: -1.05, expr: "kaget", mouth: 0.65,
          armR: [-1.25 * seg(u, 0.45, 0.65), 0.15, 0.1], armL: [-0.4, 0.3, 0.45], legL: [swA, 0.3], legR: [-swA, 0.3] });
        this.kid.pose({ x: lerp(2.05, 1.32, arrive), z: 1.45, rotY: -1.0, expr: "kaget", mouth: 0.7,
          armR: [-1.3 * seg(u, 0.5, 0.7), 0.2, 0.08], armL: [-0.4, 0.3, 0.4], legL: [-swA, 0.35], legR: [swA, 0.35] });
        side = -1.7; dist = 4.6; break;
      }
      case 28: { // tidak menyalahkan: geleng tenang, tangan terbuka, lanjut tambal
        hole(0.85);
        this.show(H, this.man2);
        this.man2.pose({ x: 0.9, z: 0.9, rotY: -1.05, expr: "serius", armR: [-0.9, 0.25, 0.5], armL: [-0.4, 0.3, 0.45] });
        const grab28 = seg(u, 0.55, 0.75);
        if (grab28 < 1) {
          H.pose({ x: lerp(-0.45, -0.10, grab28), z: lerp(0.75, 0.55, grab28), rotY: lerp(0.95, 1.35, grab28),
            lean: grab28 * 0.34, expr: "senyum", headYaw: Math.sin(u * Math.PI * 3.5) * 0.2 * pulse(u, 0.1, 0.55),
            headPitch: grab28 * 0.4, legL: [-0.2 * grab28, 0.1 + grab28 * 0.14], legR: [0.16 * grab28, 0.02],
            handLTarget: [lerp(-0.42, -0.15, grab28), lerp(1.02, 0.99, grab28), lerp(0.30, 0.47, grab28)],
            handRTarget: [lerp(0.42, 0.15, grab28), lerp(1.02, 0.99, grab28), lerp(0.30, 0.47, grab28)] });
          this.tamper.visible = true;
          this.tamper.position.lerpVectors(V3(-0.18, 0, 1.08), V3(holeX - 0.04, -0.02, holeZ), grab28);
          this.tamper.rotation.set(0, Math.PI / 2, lerp(0.28, 0, grab28));
        } else {
          const tamp = Math.abs(Math.sin((u - 0.6) * Math.PI * 10));
          this.tampPose(H, -0.10, 0.55, holeX - 0.04, holeZ, tamp);
        }
        this.helmetOn(H);
        side = 1.6; dist = 4.2; break;
      }
      case 29: { // lubang kecil merusak hari: anak motor oleng di lubang, hero tahan bantu
        hole();
        const mx = lerp(-2.8, holeX - 0.75, seg(u, 0.05, 0.55));
        const wob = pulse(u, 0.5, 0.85);
        this.ride(this.kid, this.motorB.group, mx, 0.75, 0, wob > 0.3 ? "kaget" : "serius", 0.1);
        this.motorB.group.rotation.x = Math.sin(u * 40) * 0.16 * wob;
        this.kid.group.rotation.z = Math.sin(u * 40) * 0.13 * wob;
        this.helmetOn(this.kid, this.helmet2);
        this.walk(H, u, 0.45, 0.8, -0.85, 1.35, mx + 0.15, 1.15, 1.2, { expr: "serius", armR: [-1.1, 0.25, 0.25] });
        this.helmetOn(H);
        side = -1.65; dist = 4.85; lookX = -0.55; break;
      }
      case 30: { // alat kerja: tunjuk handphone di holder motor, lalu lubang
        hole();
        this.motorA.group.visible = true; this.motorA.group.position.set(-0.85, 0, 0.65); this.motorA.group.rotation.y = 0.35;
        this.phone1.visible = true; this.phone1.position.set(-0.42, 1.18, 0.72); this.phone1.rotation.set(-0.35, 0.35, 0);
        this.show(H);
        const pointHole = seg(u, 0.5, 0.75);
        H.pose({ x: 0.05, z: 0.85, rotY: lerp(-0.7, 0.95, pointHole), lean: 0.15, expr: "serius",
          headYaw: lerp(-0.3, 0.25, pointHole), headPitch: 0.15 + pointHole * 0.2,
          armR: [-1.3, 0.15, 0.08], armL: [-0.35, 0.3, 0.45] });
        side = 1.5; dist = 4.05; break;
      }
      case 31: { // kilas balik: handphone retak di tangan, order berhenti (cahaya sore)
        this.sun.position.set(2, 6.5, 5);
        this.motorA.group.visible = true; this.motorA.group.position.set(0.78, 0.02, 0.35); this.motorA.group.rotation.set(1.2, 0.15, 0.12); this.motorA.group.scale.setScalar(0.85);
        this.show(H);
        H.pose({ x: -0.28, z: 0.82, y: -0.30, rotY: 0.55, lean: 0.4, expr: "sedih", headPitch: 0.45,
          legL: [0, 1.52], legR: [-1.45, 1.45], handLTarget: [-0.13, 0.98, 0.36], handRTarget: [0.12, 0.99, 0.37] });
        this.helmetOn(H);
        this.attach(this.phone1, H, "L", -0.35, 0, 0, 0.04); this.phone1.scale.setScalar(1.45);
        this.crackLines.visible = true; this.crackLines.scale.setScalar(1.45); this.crackLines.position.copy(this.phone1.position); this.crackLines.rotation.copy(this.phone1.rotation);
        side = -1.2; dist = 3.85; lookY = 0.85; lookX = -0.08; break;
      }
      case 32: { // tangannya menutup lubang: tuang+padat cepat, tambalan penuh
        const pour = seg(u, 0.08, 0.5), tampP = seg(u, 0.55, 0.95);
        hole(0.25 + pour * 0.45 + tampP * 0.3);
        this.cone1.visible = true; this.cone1.position.set(-0.35, 0, 1.18);
        this.cone2.visible = true; this.cone2.position.set(1.25, 0, 1.05);
        if (u < 0.52) {
          const tilt = seg(u, 0.1, 0.3) * 1.05 - seg(u, 0.42, 0.52) * 1.05;
          this.pourPose(H, u, tilt, holeX, holeZ);
          this.tamper.visible = true; this.tamper.position.set(-0.22, 0, 1.12); this.tamper.rotation.set(0, Math.PI / 2, 0.28);
        } else if (u < 0.68) {
          const rise = seg(u, 0.52, 0.68);
          this.show(H);
          H.pose({ x: lerp(-0.42, -0.10, rise), z: 0.55, y: lerp(-0.30, 0, rise), rotY: 1.35,
            lean: lerp(0.42, 0.34, rise), expr: "serius", headPitch: 0.4,
            legL: [lerp(0, -0.2, rise), lerp(1.52, 0.24, rise)], legR: [lerp(-1.45, 0.16, rise), lerp(1.45, 0.02, rise)],
            handLTarget: [lerp(-0.16, -0.15, rise), lerp(0.96, 0.99, rise), lerp(0.48, 0.47, rise)],
            handRTarget: [lerp(0.16, 0.15, rise), lerp(1.02, 0.99, rise), lerp(0.52, 0.47, rise)] });
          this.bucket.visible = true;
          this.bucket.position.lerpVectors(V3(holeX - 0.36, 0.52, holeZ), V3(-0.75, 0, 1.05), rise);
          this.bucket.rotation.set(0, 0, 0);
          this.tamper.visible = true;
          this.tamper.position.lerpVectors(V3(-0.22, 0, 1.12), V3(holeX - 0.04, -0.02, holeZ), rise);
          this.tamper.rotation.set(0, Math.PI / 2, lerp(0.28, 0, rise));
        } else {
          const tamp = Math.abs(Math.sin((u - 0.68) * Math.PI * 12));
          this.tampPose(H, -0.10, 0.55, holeX - 0.04, holeZ, tamp);
          this.bucket.visible = true; this.bucket.position.set(-0.75, 0, 1.05); this.bucket.rotation.set(0, 0, 0);
        }
        this.helmetOn(H);
        side = 1.55; dist = 4.1; lookY = 0.8; break;
      }
      default: { // 33 penutup: berdiri di tambalan, warga lewat mulus, lambaian
        hole(1);
        this.show(H, this.woman, this.elder);
        const wave = Math.sin(u * Math.PI * 6) * 0.35 * pulse(u, 0.35, 0.95);
        H.pose({ x: -0.42, z: 0.95, rotY: 0.45, expr: "senyum", blink, mouth,
          armR: [-2.55, 0.35 + wave, 0.25], armL: [-0.35, 0.3, 0.45], legL: [-0.1, 0.1], legR: [0.14, 0.12] });
        this.helmet.visible = true; this.helmet.position.set(-0.92, 0.02, 1.25); this.helmet.scale.setScalar(0.90); this.helmet.rotation.set(0.2, 0.5, 0);
        this.bucket.visible = true; this.bucket.position.set(-0.15, 0, 1.3);
        this.tamper.visible = true; this.tamper.position.set(0.12, 0, 1.32); this.tamper.rotation.z = 0.28;
        const mx = lerp(-3.2, 3.2, seg(u, 0.15, 0.95));
        this.ride(this.man2, this.motorB.group, mx, 0.55, 0, "senyum", 0.08);
        this.helmetOn(this.man2, this.helmet2);
        this.woman.pose({ x: 0.72, z: 1.35, rotY: -0.55, expr: "senyum", armR: [-2.4, 0.35 - wave, 0.3], armL: [-0.35, 0.3, 0.45] });
        this.elder.pose({ x: 1.18, z: 1.02, rotY: -0.7, expr: "senyum", armR: [-0.9, 0.3, 0.6], armL: [-0.35, 0.3, 0.45] });
        side = -1.75; dist = 5.05; camY = 2.15; lookY = 0.85; lookX = -0.02; break;
      }
    }
    if (beat !== 16 && beat !== 31) this.sun.position.set(7, 11, 6);
    // napas/idle halus tokoh terlihat (pengganti drift ffmpeg v1): bob+sway
    // kecil beda fase per tokoh, pose statis tidak pernah beku total
    this.all.forEach((p, i) => {
      if (!p.group.visible) return;
      p.group.position.y += Math.sin(frame * 0.13 + i * 1.7) * 0.004;
      p.group.rotation.z += Math.sin(frame * 0.09 + i * 2.3) * 0.004;
    });
    // roda berputar mengikuti perpindahan kendaraan (tegak, jalan lurus)
    for (const m of [this.motorA, this.motorB]) for (const wh of m.wheels) wh.rotation.z = -m.group.position.x / 0.345;
    for (const wh of this.carA.wheels) wh.rotation.y = -this.carA.group.position.x / 0.32;
    // sumbu kamera SATU sisi sepanjang episode (dulu tanda side flip tiap beat
    // = background cermin lompat); gerak hanya track halus mengikuti aksi
    const drift = beat === 3 || beat === 26 ? Math.sin(Math.max(0, Math.min(1, u)) * Math.PI) * 0.35 : 0;
    const push = [2, 6, 19, 24, 28, 33].includes(beat) ? seg(u, 0.15, 0.9) * 0.28 : 0;
    return { side: Math.abs(side) * 0.88, dist: dist * 0.93 - push, camY: camY - 0.14, lookX, lookY, lookZ, drift };
  }
}
