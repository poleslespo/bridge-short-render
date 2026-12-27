// Ep.44 Kaki Palsu Paralon & Serabut Kelapa — 3D sungguhan, aksi berfase.
// Framing sedang 45-60%, CU sesekali maks ~65%, wide maks 3 (beat 23/27/33).
import * as THREE from "three";
import { Person, Pose, lerp, seg, pulse, mat, mesh, V3, canvasTex, matTex, limbBetween, tube, clamp01 } from "./people";
import { house, tree, bush, motor, car, wheelchair, moneyStack, jar, bag, certificate, simpleChair } from "./world";
import { beatLocal } from "./timing";
import { LIP_OPEN, LIP_W } from "./lipsync";

const LEAF = ["#3f8434", "#4c9440", "#5aa64a", "#35702c", "#67b356"];
function blob(r: number, color: string, x: number, y: number, z: number, sy = 0.85) {
  const b = mesh(new THREE.SphereGeometry(r, 16, 12), mat(color, 0.95), x, y, z);
  b.scale.y = sy; return b;
}
function kelapaTree(sc = 1) {
  const g = new THREE.Group(); const trunkM = mat("#8a7355", 0.95);
  let x = 0, y = 0;
  for (let i = 0; i < 6; i++) {
    const s = mesh(new THREE.CylinderGeometry(0.10 - i * 0.008, 0.13 - i * 0.008, 0.8, 9), trunkM, x, y + 0.4, 0);
    s.rotation.z = -0.13; g.add(s); x += 0.11; y += 0.78;
  }
  for (let i = 0; i < 9; i++) {
    const fr = mesh(new THREE.SphereGeometry(0.95, 12, 8), mat(i % 2 ? "#3f8434" : "#4c9440", 0.9), 0, 0, 0);
    fr.scale.set(1.3, 0.08, 0.26);
    fr.position.set(x + Math.cos(i * 0.7) * 0.95, y + 0.32 - (i % 3) * 0.15, Math.sin(i * 0.7) * 0.95);
    fr.rotation.y = -i * 0.7; fr.rotation.z = -0.52; g.add(fr);
  }
  for (let i = 0; i < 5; i++) g.add(blob(0.13, i % 2 ? "#6a8a3a" : "#7a9a42", x + (i - 2) * 0.17, y - 0.08, 0.12, 1));
  g.scale.setScalar(sc); return g;
}
function pisangTree(sc = 1) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.09, 0.16, 1.9, 9), mat("#7a9a4a", 0.9), 0, 0.95, 0));
  for (let i = 0; i < 7; i++) {
    const leaf = mesh(new THREE.SphereGeometry(0.85, 12, 8), mat(i % 2 ? "#4c9440" : "#5aa64a", 0.9), 0, 0, 0);
    leaf.scale.set(1.15, 0.10, 0.30);
    leaf.position.set(Math.cos(i * 0.9) * 0.75, 2.05 - (i % 3) * 0.16, Math.sin(i * 0.9) * 0.75);
    leaf.rotation.y = -i * 0.9; leaf.rotation.z = -0.42; g.add(leaf);
  }
  for (let i = 0; i < 6; i++) g.add(blob(0.075, "#f0c94a", 0.22 + (i % 3) * 0.09, 1.62 - Math.floor(i / 3) * 0.14, 0.12, 1.5));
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
function tableProp(w = 1.3) {
  const g = new THREE.Group(); const wood = mat("#966f42", 0.88);
  g.add(mesh(new THREE.BoxGeometry(w, 0.06, 0.68), wood, 0, 0.74, 0, true, true));
  for (const sx of [-1, 1]) for (const sz of [-0.27, 0.27])
    g.add(mesh(new THREE.BoxGeometry(0.07, 0.74, 0.07), mat("#6b4a2e", 0.9), sx * (w / 2 - 0.08), 0.37, sz));
  g.add(mesh(new THREE.BoxGeometry(w - 0.15, 0.05, 0.55), wood, 0, 0.22, 0));
  return g;
}
// Kaki palsu asli: soket kerucut membungkus tungkai + tiang logam + telapak kaki.
function prostheticLeg(socket = "#8a5a33", pylon = "#9aa0a6", foot = "#4a3423") {
  const g = new THREE.Group();
  const sock = mesh(new THREE.CylinderGeometry(0.115, 0.072, 0.42, 16), mat(socket, 0.85), 0, 0.62, 0);
  sock.scale.z = 0.88; g.add(sock);
  const rim = mesh(new THREE.TorusGeometry(0.112, 0.018, 8, 20), mat("#6b4426", 0.85), 0, 0.83, 0, false);
  rim.rotation.x = Math.PI / 2; rim.scale.set(1, 0.88, 1); g.add(rim);
  // serat melilit soket
  for (let i = 0; i < 4; i++) {
    const wrap = mesh(new THREE.TorusGeometry(0.108 - i * 0.010, 0.010, 6, 18), mat("#a8763e", 0.95), 0, 0.72 - i * 0.09, 0, false);
    wrap.rotation.x = Math.PI / 2 + (i % 2 ? 0.10 : -0.10); wrap.scale.set(1, 0.88, 1); g.add(wrap);
  }
  g.add(mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.34, 10), mat(pylon, 0.35, { metalness: 0.65 }), 0, 0.25, 0));
  g.add(mesh(new THREE.SphereGeometry(0.05, 10, 8), mat("#6a7076", 0.4, { metalness: 0.6 }), 0, 0.42, 0, false));
  const ft = mesh(new THREE.BoxGeometry(0.11, 0.07, 0.27), mat(foot, 0.7), 0, 0.035, 0.05);
  g.add(ft);
  const toe = mesh(new THREE.SphereGeometry(0.055, 10, 8), mat(foot, 0.7), 0, 0.04, 0.18, false);
  toe.scale.set(1, 0.65, 1); g.add(toe);
  return g;
}
function pipeProp(color = "#e8e4da", len = 1.1, r = 0.055) {
  const g = new THREE.Group();
  const p = mesh(new THREE.CylinderGeometry(r, r, len, 14, 1, true), mat(color, 0.55, { side: THREE.DoubleSide }), 0, 0, 0);
  g.add(p);
  for (const sy of [-len / 2, len / 2]) {
    const ring = mesh(new THREE.TorusGeometry(r, 0.012, 6, 16), mat("#c9c2b2", 0.6), 0, sy, 0, false);
    ring.rotation.x = Math.PI / 2; g.add(ring);
  }
  return g;
}
function sawProp() {
  const g = new THREE.Group();
  const blade = mesh(new THREE.BoxGeometry(0.52, 0.11, 0.015), mat("#c8ccd2", 0.3, { metalness: 0.7 }), 0.18, 0, 0, false);
  g.add(blade);
  for (let i = 0; i < 9; i++) g.add(mesh(new THREE.ConeGeometry(0.016, 0.035, 4), mat("#aab0b8", 0.35, { metalness: 0.7 }), -0.02 + i * 0.055, -0.07, 0, false));
  const grip = mesh(new THREE.BoxGeometry(0.16, 0.15, 0.05), mat("#8a5a33", 0.85), -0.16, 0.01, 0, false);
  g.add(grip);
  return g;
}
function crutchProp() {
  const g = new THREE.Group(); const m = mat("#9aa0a6", 0.4, { metalness: 0.6 });
  g.add(mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.25, 8), m, 0, 0.62, 0, false));
  g.add(mesh(new THREE.BoxGeometry(0.30, 0.05, 0.07), mat("#6b4426", 0.85), 0, 1.27, 0, false));
  const grip = mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.20, 8), mat("#33373d", 0.8), 0, 0.92, 0, false);
  grip.rotation.z = Math.PI / 2; g.add(grip);
  g.add(mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.08, 8), mat("#22252a", 0.9), 0, 0.04, 0, false));
  return g;
}
function huskPile(sc = 1) {
  const g = new THREE.Group();
  for (let i = 0; i < 16; i++) {
    const a = i * 2.4, r = 0.12 + (i % 5) * 0.09;
    const b = blob(0.16 + (i % 3) * 0.05, ["#8a5a33", "#a8763e", "#75502c", "#96683a"][i % 4],
      Math.cos(a) * r, 0.10 + (i % 4) * 0.07, Math.sin(a) * r * 0.8, 0.62);
    g.add(b);
  }
  for (let i = 0; i < 7; i++) g.add(blob(0.11, "#6a8a3a", (i - 3) * 0.16, 0.09, 0.42 + (i % 2) * 0.12, 0.9));
  g.scale.setScalar(sc); return g;
}
function ayamProp(color = "#e8e2d4") {
  const g = new THREE.Group();
  const body = blob(0.16, color, 0, 0.22, 0, 0.9); body.scale.z = 1.25; g.add(body);
  g.add(blob(0.085, color, 0, 0.40, 0.15, 1));
  g.add(mesh(new THREE.ConeGeometry(0.035, 0.09, 8), mat("#e8a13c", 0.7), 0, 0.39, 0.26, false)).children;
  const beak = g.children[g.children.length - 1] as THREE.Mesh; beak.rotation.x = Math.PI / 2;
  g.add(blob(0.045, "#c0392b", 0, 0.48, 0.14, 1.2));
  const tail = blob(0.11, "#8a6a42", 0, 0.34, -0.18, 1.1); tail.rotation.x = -0.7; g.add(tail);
  for (const sx of [-0.06, 0.06]) g.add(mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.16, 6), mat("#e8a13c", 0.8), sx, 0.08, 0, false));
  return g;
}
function kandangProp() {
  const g = new THREE.Group(); const wood = mat("#7a5a38", 0.92);
  for (const sx of [-0.85, 0.85]) for (const sz of [-0.55, 0.55])
    g.add(mesh(new THREE.CylinderGeometry(0.045, 0.05, 1.5, 8), wood, sx, 0.75, sz));
  const roof = mesh(new THREE.BoxGeometry(2.1, 0.07, 1.5), mat("#a85a3a", 0.9), 0, 1.58, 0);
  roof.rotation.z = 0.10; g.add(roof);
  for (let i = 0; i < 9; i++) g.add(mesh(new THREE.CylinderGeometry(0.016, 0.016, 1.05, 6), mat("#c9b088", 0.9), -0.8 + i * 0.2, 0.62, 0.56, false));
  for (const y of [0.18, 0.62, 1.06]) {
    const rail = mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.75, 6), wood, 0, y, 0.56, false);
    rail.rotation.z = Math.PI / 2; g.add(rail);
  }
  const box = mesh(new THREE.BoxGeometry(1.5, 0.55, 0.9), mat("#966f42", 0.9), 0, 0.42, -0.12, true, true);
  g.add(box);
  return g;
}
function stairsProp() {
  const g = new THREE.Group(); const conc = mat("#b8ab90", 0.95);
  for (let i = 0; i < 5; i++) g.add(mesh(new THREE.BoxGeometry(0.34, 0.17 * (i + 1), 1.05), conc, i * 0.34, 0.085 * (i + 1), 0, true, true));
  const railM = mat("#5d8a4a", 0.5, { metalness: 0.4 });
  const rail = tube(0.028, railM); limbBetween(rail, V3(-0.25, 0.95, 0.58), V3(1.65, 1.80, 0.58)); g.add(rail);
  for (let i = 0; i < 4; i++) g.add(mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.95, 8), railM, i * 0.5 - 0.1, 0.55 + i * 0.14, 0.58, false));
  return g;
}
function parallelBars() {
  const g = new THREE.Group(); const m = mat("#3a6ea5", 0.45, { metalness: 0.5 });
  for (const sz of [-0.42, 0.42]) {
    const bar = mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.6, 10), m, 0, 0.92, sz, false);
    bar.rotation.z = Math.PI / 2; g.add(bar);
    for (const sx of [-1.15, 0, 1.15]) g.add(mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.92, 8), m, sx, 0.46, sz, false));
  }
  const mat1 = mesh(new THREE.BoxGeometry(2.8, 0.05, 1.15), mat("#7d4a9e", 0.9), 0, 0.025, 0, false, true);
  g.add(mat1); return g;
}
function rackLegs(n = 8) {
  const g = new THREE.Group(); const wood = mat("#7a5a38", 0.9);
  for (const sx of [-1.05, 1.05]) g.add(mesh(new THREE.BoxGeometry(0.08, 1.15, 0.08), wood, sx, 0.57, 0));
  const bar = mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.2, 8), wood, 0, 1.08, 0, false);
  bar.rotation.z = Math.PI / 2; g.add(bar);
  const cols = ["#8a5a33", "#75502c", "#96683a", "#6b4a2e"];
  for (let i = 0; i < n; i++) {
    const leg = prostheticLeg(cols[i % 4], i % 3 ? "#9aa0a6" : "#c9b088");
    leg.position.set(-0.92 + i * (1.84 / Math.max(1, n - 1)), 0.06, (i % 2) * 0.10 - 0.05);
    leg.rotation.y = (i % 3 - 1) * 0.25; g.add(leg);
  }
  return g;
}
function bowlProp() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.17, 0.10, 0.10, 16, 1, true), mat("#b8bcc2", 0.35, { metalness: 0.6, side: THREE.DoubleSide }), 0, 0.05, 0, false));
  g.add(mesh(new THREE.CylinderGeometry(0.10, 0.10, 0.02, 14), mat("#9aa0a6", 0.4, { metalness: 0.6 }), 0, 0.01, 0, false));
  for (let i = 0; i < 4; i++) g.add(mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.012, 12), mat("#e8c95a", 0.35, { metalness: 0.7 }), (i - 1.5) * 0.06, 0.085, (i % 2) * 0.05 - 0.02, false));
  return g;
}
function basketProp() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.26, 0.19, 0.34, 14, 1, true), mat("#b08a52", 0.95, { side: THREE.DoubleSide }), 0, 0.17, 0));
  for (let i = 0; i < 3; i++) {
    const ring = mesh(new THREE.TorusGeometry(0.245 - i * 0.02, 0.016, 6, 18), mat("#8a6a3a", 0.95), 0, 0.30 - i * 0.11, 0, false);
    ring.rotation.x = Math.PI / 2; g.add(ring);
  }
  for (let i = 0; i < 12; i++) {
    const ch = mesh(new THREE.ConeGeometry(0.028, 0.13, 8), mat(i % 3 ? "#d63a2e" : "#e86a2a", 0.6),
      Math.cos(i * 2.4) * 0.13, 0.36 + (i % 3) * 0.03, Math.sin(i * 2.4) * 0.13, false);
    ch.rotation.set((i % 3 - 1) * 0.7, 0, (i % 4 - 1.5) * 0.5); g.add(ch);
  }
  return g;
}
function racketProp() {
  const g = new THREE.Group();
  const head = mesh(new THREE.TorusGeometry(0.17, 0.018, 8, 24), mat("#31517d", 0.5), 0, 0.30, 0, false);
  head.scale.y = 1.25; g.add(head);
  for (let i = -2; i <= 2; i++) {
    g.add(mesh(new THREE.BoxGeometry(0.006, 0.40, 0.004), mat("#e8e4da", 0.7), i * 0.06, 0.30, 0, false));
    g.add(mesh(new THREE.BoxGeometry(0.30, 0.006, 0.004), mat("#e8e4da", 0.7), 0, 0.30 + i * 0.075, 0, false));
  }
  g.add(mesh(new THREE.CylinderGeometry(0.02, 0.024, 0.34, 8), mat("#6b4426", 0.85), 0, -0.05, 0, false));
  return g;
}
function shuttleProp() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.SphereGeometry(0.035, 10, 8), mat("#f6f2e8", 0.7), 0, 0, 0, false));
  const skirt = mesh(new THREE.ConeGeometry(0.065, 0.11, 12, 1, true), mat("#ffffff", 0.8, { side: THREE.DoubleSide }), 0, 0.07, 0, false);
  g.add(skirt); return g;
}
function ladderProp() {
  const g = new THREE.Group(); const wood = mat("#966f42", 0.9);
  for (const sx of [-0.24, 0.24]) {
    const side = mesh(new THREE.BoxGeometry(0.06, 2.1, 0.05), wood, sx, 1.05, 0);
    side.rotation.x = 0.16; g.add(side);
  }
  for (let i = 0; i < 6; i++) {
    const rung = mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.48, 8), wood, 0, 0.28 + i * 0.33, 0.16 - i * 0.055, false);
    rung.rotation.z = Math.PI / 2; g.add(rung);
  }
  return g;
}
function trophyProp() {
  const g = new THREE.Group(); const gold = mat("#e8b83c", 0.3, { metalness: 0.75 });
  const cup = mesh(new THREE.CylinderGeometry(0.17, 0.10, 0.26, 18, 1, true), mat("#e8b83c", 0.3, { metalness: 0.75, side: THREE.DoubleSide }), 0, 0.34, 0, false);
  g.add(cup);
  g.add(mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.14, 10), gold, 0, 0.15, 0, false));
  g.add(mesh(new THREE.BoxGeometry(0.24, 0.08, 0.24), mat("#6b4426", 0.8), 0, 0.04, 0, false));
  for (const sx of [-1, 1]) {
    const h = mesh(new THREE.TorusGeometry(0.09, 0.02, 8, 16, Math.PI), gold, sx * 0.17, 0.36, 0, false);
    h.rotation.z = sx > 0 ? -Math.PI / 2 : Math.PI / 2; g.add(h);
  }
  return g;
}
function chiliPlant(sc = 1) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.025, 0.04, 0.55, 7), mat("#4a6b34", 0.95), 0, 0.27, 0, false));
  for (let i = 0; i < 6; i++) g.add(blob(0.20 + (i % 3) * 0.05, LEAF[i % LEAF.length], Math.cos(i * 1.1) * 0.20, 0.55 + (i % 3) * 0.13, Math.sin(i * 1.1) * 0.18, 0.8));
  for (let i = 0; i < 7; i++) {
    const ch = mesh(new THREE.ConeGeometry(0.026, 0.12, 7), mat(i % 3 ? "#d63a2e" : "#f0c94a", 0.55),
      Math.cos(i * 1.7) * 0.30, 0.48 + (i % 4) * 0.11, Math.sin(i * 1.7) * 0.26, false);
    ch.rotation.x = Math.PI; g.add(ch);
  }
  g.scale.setScalar(sc); return g;
}
function fenceRun(n = 11, color = "#a8845a") {
  const g = new THREE.Group(); const m = mat(color, 0.92);
  for (let i = 0; i < n; i++) g.add(mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.95, 7), m, (i - (n - 1) / 2) * 0.42, 0.47, 0));
  for (const y of [0.32, 0.72]) {
    const r = mesh(new THREE.CylinderGeometry(0.028, 0.028, n * 0.42, 7), m, 0, y, 0.05, false);
    r.rotation.z = Math.PI / 2; g.add(r);
  }
  return g;
}

const ZX = [0, 16, 32, 48, 64, 80, 96, 112]; // zona: bengkel, jalan, teras, bengkel-mobil, latihan, sawah, lapangan, listrik
export class Scene3d {
  root = new THREE.Group();
  hero: Person; heroN: Person; ibu: Person; bapak: Person; teman: Person; teman2: Person;
  pasien: Person; pasien2: Person; lelaki: Person; lelaki2: Person; warga: Person;
  all: Person[]; zones: THREE.Group[] = [];
  motorA = motor("#2e7d6b"); carA = car("#c0392b");
  legHero = prostheticLeg(); legPVC = prostheticLeg("#e8e4da", "#e8e4da", "#966f42");
  legGive = prostheticLeg("#96683a"); legCrack = prostheticLeg("#e8e4da", "#e8e4da", "#966f42");
  pipe1 = pipeProp(); pipe2 = pipeProp("#d8d2c2", 0.9); saw = sawProp(); crutch = crutchProp();
  bench = benchProp(); table = tableProp(1.5); table2 = tableProp(1.2);
  chair = simpleChair("#2e7d6b"); wheel = wheelchair(); wheel2 = wheelchair();
  money = moneyStack(12); money2 = moneyStack(7); jarP = jar(); bagP = bag("#d96c27");
  cert = certificate(); trophy = trophyProp(); bowl = bowlProp(); basket = basketProp();
  racket = racketProp(); shuttle = shuttleProp(); ladder = ladderProp();
  rack = rackLegs(8); stairs = stairsProp(); bars = parallelBars();
  husk = huskPile(1.15); sock = blob(0.09, "#f6f2e8", 0, 0, 0, 1.5);
  sheetThin = mesh(new THREE.BoxGeometry(0.55, 0.72, 0.025), mat("#e8e0cc", 0.85), 0, 0, 0, false);
  blockThick = mesh(new THREE.BoxGeometry(0.42, 0.30, 0.30), mat("#c9b088", 0.9), 0, 0, 0, false);
  mixBowl = new THREE.Group(); stir = mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.55, 8), mat("#8a6a42", 0.9), 0, 0, 0, false);
  bumper = mesh(new THREE.BoxGeometry(1.35, 0.34, 0.28), mat("#31517d", 0.4, { metalness: 0.25 }), 0, 0, 0);
  bulb = mesh(new THREE.SphereGeometry(0.09, 14, 10), mat("#fff2c4", 0.3, { emissive: 0xffe9a8, emissiveIntensity: 1.2 }), 0, 0, 0, false);
  ayam1 = ayamProp(); ayam2 = ayamProp("#c98a4a");
  bundles: THREE.Group[] = [];
  crackMark = new THREE.Group();
  props: THREE.Object3D[] = [];
  constructor() {
    const sun = new THREE.DirectionalLight(0xfff2d8, 2.6);
    sun.position.set(7, 11, 6); sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 2, far: 34 });
    sun.shadow.bias = -0.0004; sun.shadow.radius = 4;
    this.root.add(new THREE.HemisphereLight(0xbfe0f5, 0x8a7a56, 0.95), sun, sun.target);
    const sky = new THREE.Mesh(new THREE.SphereGeometry(120, 24, 14), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new THREE.Color(0x4a90d9) }, mid: { value: new THREE.Color(0x9ec9ec) }, bot: { value: new THREE.Color(0xe6f2f8) } },
      vertexShader: "varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
      fragmentShader: "uniform vec3 top; uniform vec3 mid; uniform vec3 bot; varying vec3 vP; void main(){ float h=normalize(vP).y; vec3 c=h>0.25?mix(mid,top,smoothstep(0.25,0.75,h)):mix(bot,mid,smoothstep(-0.05,0.25,h)); gl_FragColor=vec4(c,1.0); }",
    }));
    sky.position.x = 56; this.root.add(sky);
    this.buildZones();
    const heroOpts = { hair: "rambut" as const, shirt: "#2e7d6b", accent: "#f0c94a", cloth: "stripes", pants: "#3c4a63" };
    this.hero = new Person({ ...heroOpts, prosthetic: "L" });
    this.heroN = new Person(heroOpts);
    this.ibu = new Person({ hair: "kerudung", hairColor: "#7d4a9e", shirt: "#b84a6e", accent: "#ffffff", cloth: "dots", pants: "#5a3a5e", scale: 0.94 });
    this.bapak = new Person({ hair: "peci", shirt: "#7a5a34", accent: "#e8c98a", cloth: "batik", pants: "#4a4238", scale: 0.96, belly: 1.06 });
    this.teman = new Person({ hair: "topi", hairColor: "#c0392b", shirt: "#31517d", accent: "#f0c94a", cloth: "stripes", pants: "#3c3a34", scale: 0.98 });
    this.teman2 = new Person({ hair: "rambut", shirt: "#e8b13c", accent: "#31517d", cloth: "plaid", pants: "#4a4238", scale: 0.97 });
    this.pasien = new Person({ hair: "rambut", shirt: "#8a4a7d", accent: "#ffffff", cloth: "dots", pants: "#31435c", scale: 0.97, prosthetic: "R" });
    this.pasien2 = new Person({ hair: "kerudung", hairColor: "#2e7d6b", shirt: "#e87ab0", accent: "#ffffff", cloth: "dots", pants: "#5a3a5e", scale: 0.93, prosthetic: "L" });
    this.lelaki = new Person({ hair: "uban", shirt: "#8a8178", accent: "#5a5248", cloth: "plaid", pants: "#4a4238", scale: 0.95, prosthetic: "R" });
    this.lelaki2 = new Person({ hair: "rambut", shirt: "#1f8a4c", accent: "#f6f2e8", cloth: "stripes", pants: "#2b2e33", scale: 0.96, prosthetic: "R" });
    this.warga = new Person({ hair: "kerudung", hairColor: "#e8b13c", shirt: "#2e6da4", accent: "#ffffff", cloth: "dots", pants: "#31435c", scale: 0.94 });
    this.all = [this.hero, this.heroN, this.ibu, this.bapak, this.teman, this.teman2, this.pasien, this.pasien2, this.lelaki, this.lelaki2, this.warga];
    for (const p of this.all) this.root.add(p.group);
    // mangkuk racikan serabut+resin
    this.mixBowl.add(mesh(new THREE.CylinderGeometry(0.30, 0.20, 0.22, 18, 1, true), mat("#3a6ea5", 0.55, { side: THREE.DoubleSide }), 0, 0.11, 0));
    this.mixBowl.add(mesh(new THREE.CylinderGeometry(0.20, 0.20, 0.03, 16), mat("#2e5a8a", 0.6), 0, 0.015, 0, false));
    const fill = blob(0.24, "#96683a", 0, 0.20, 0, 0.45); this.mixBowl.add(fill);
    // tanda retak zigzag di soket paralon
    for (let i = 0; i < 4; i++) {
      const c = mesh(new THREE.BoxGeometry(0.018, 0.13, 0.01), mat("#2b2b2e", 0.9), (i % 2 ? 0.035 : -0.035), -i * 0.10, 0, false);
      c.rotation.z = i % 2 ? 0.55 : -0.55; this.crackMark.add(c);
    }
    // bundel bahan: daun pisang, bambu, serat kaca
    const b1 = new THREE.Group();
    for (let i = 0; i < 5; i++) { const l = blob(0.30, i % 2 ? "#4c9440" : "#5aa64a", (i - 2) * 0.09, 0.16, 0, 0.35); l.scale.x = 0.45; l.rotation.z = (i - 2) * 0.22; b1.add(l); }
    const b2 = new THREE.Group();
    for (let i = 0; i < 6; i++) { const s = mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.95, 9), mat(i % 2 ? "#c9b06a" : "#a8b85a", 0.85), (i - 2.5) * 0.085, 0.48, (i % 2) * 0.05, false); s.rotation.z = (i - 2.5) * 0.06; b2.add(s); }
    const b3 = new THREE.Group();
    for (let i = 0; i < 4; i++) { const sh = mesh(new THREE.BoxGeometry(0.46, 0.60, 0.03), mat("#f0e8d8", 0.9), (i - 1.5) * 0.05, 0.32, i * 0.035, false); sh.rotation.z = (i - 1.5) * 0.07; b3.add(sh); }
    this.bundles = [b1, b2, b3];
    this.props = [this.motorA.group, this.carA.group, this.legHero, this.legPVC, this.legGive, this.legCrack,
      this.pipe1, this.pipe2, this.saw, this.crutch, this.bench, this.table, this.table2, this.chair,
      this.wheel, this.wheel2, this.money, this.money2, this.jarP.group, this.bagP, this.cert, this.trophy,
      this.bowl, this.basket, this.racket, this.shuttle, this.ladder, this.rack, this.stairs, this.bars,
      this.husk, this.sock, this.sheetThin, this.blockThick, this.mixBowl, this.stir, this.bumper, this.bulb,
      this.ayam1, this.ayam2, this.crackMark, ...this.bundles];
    for (const p of this.props) this.root.add(p);
  }
  private ground(zg: THREE.Group, color: string, accent: string[], dirt = true) {
    const g = mesh(new THREE.PlaneGeometry(30, 34), matTex(canvasTex(`tanah44-${color}`, 256, 256, (c, w, h) => {
      c.fillStyle = color; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 2600; i++) { c.fillStyle = accent[(i * 7) % accent.length]; c.fillRect((i * 53) % w, (i * 97) % h, 3, 5); }
    }, 12, 12)), 0, -0.02, -4, false, true);
    g.rotation.x = -Math.PI / 2; zg.add(g);
    if (dirt) {
      const d = mesh(new THREE.CylinderGeometry(2.0, 2.3, 0.04, 26), mat("#a8845e", 0.98), 0, 0.0, -0.1, false, true);
      d.scale.set(1.25, 1, 0.85); zg.add(d);
    }
    for (const [x, z, r, c] of [[-7, -24, 12, "#7fa8c8"], [5, -28, 16, "#8fb4d2"], [13, -23, 10, "#759fc4"]] as [number, number, number, string][]) {
      const hill = mesh(new THREE.SphereGeometry(r, 20, 12), mat(c, 1), x, -r * 0.70, z, false);
      hill.scale.y = 0.55; zg.add(hill);
    }
    for (const [x, y, z, sc] of [[-4, 7.6, -14, 1.25], [5, 8.6, -16, 1.6], [11, 7.4, -13, 1.1]] as [number, number, number, number][]) {
      const cl = new THREE.Group();
      for (let i = 0; i < 6; i++) { const b = blob(0.65 + (i % 3) * 0.3, "#f6fafc", (i - 2.5) * 0.72, (i % 2) * 0.24, (i % 3) * 0.2 - 0.2, 0.6); b.castShadow = false; cl.add(b); }
      cl.position.set(x, y, z); cl.scale.setScalar(sc); zg.add(cl);
    }
  }
  private buildZones() {
    const mk = (i: number) => { const zg = new THREE.Group(); zg.position.x = ZX[i]; this.root.add(zg); this.zones.push(zg); return zg; };
    const put = (zg: THREE.Group, o: THREE.Object3D, x: number, z: number, ry = 0) => { o.position.set(x, 0, z); o.rotation.y = ry; zg.add(o); return o; };
    // Z0 bengkel halaman rumah: kandang ayam, kelapa, rak kaki, tumpukan paralon
    { const zg = mk(0); this.ground(zg, "#6da34e", ["#5d9440", "#7db35c", "#8fae56"]);
      put(zg, house(3.4, 2.5, 3.0, "#f2e3c2", "#b84a3a"), -1.9, -3.7, 0.30);
      put(zg, house(2.8, 2.2, 2.6, "#cfe0ea", "#7d4a9e"), 2.15, -4.2, -0.28);
      put(zg, kelapaTree(1.05), 1.85, -2.5); put(zg, tree(0.95), -2.5, -1.9);
      put(zg, pisangTree(0.9), -1.5, -3.1); put(zg, bush(1.1), 1.35, -3.3); put(zg, bush(0.85), -1.75, 1.35);
      put(zg, kandangProp(), 1.95, -1.15, -0.25);
      put(zg, fenceRun(9), -1.95, -1.05, 0.15);
      const pipes = new THREE.Group();
      for (let i = 0; i < 5; i++) { const p = pipeProp(i % 2 ? "#e8e4da" : "#d8d2c2", 1.5, 0.06); p.position.set((i % 3) * 0.14, 0.07 + Math.floor(i / 3) * 0.12, (i % 2) * 0.1); p.rotation.z = Math.PI / 2; p.rotation.y = 0.12; pipes.add(p); }
      put(zg, pipes, -1.55, 0.15);
      put(zg, huskPile(0.85), 1.45, -0.15);
      for (let i = 0; i < 10; i++) { const t = blob(0.09, LEAF[i % 5], -2.6 + i * 0.55, 0.08, 2.15 + (i % 3) * 0.22, 0.7); zg.add(t); }
    }
    // Z1 jalan kampung
    { const zg = mk(1); this.ground(zg, "#77a854", ["#679a46", "#86b862", "#97b45e"], false);
      const road = mesh(new THREE.PlaneGeometry(30, 3.4), matTex(canvasTex("aspal44", 256, 256, (c, w, h) => {
        c.fillStyle = "#43464c"; c.fillRect(0, 0, w, h);
        for (let i = 0; i < 3000; i++) { c.fillStyle = ["#3a3d43", "#4e5158", "#5a5d63"][(i * 11) % 3]; c.fillRect((i * 41) % w, (i * 83) % h, 2, 2); }
      }, 16, 2)), 0, 0, 0.45, false, true);
      road.rotation.x = -Math.PI / 2; zg.add(road);
      for (let i = -8; i <= 8; i++) zg.add(mesh(new THREE.BoxGeometry(0.85, 0.012, 0.13), mat("#e8e2cc", 0.85), i * 1.7, 0.01, 0.45, false));
      for (const sz of [-1.18, 2.08]) zg.add(mesh(new THREE.BoxGeometry(30, 0.05, 0.5), mat("#9a8a6e", 0.98), 0, 0.0, sz, false, true));
      put(zg, house(3.2, 2.5, 2.8, "#f6d8b8", "#2e7d6b"), -2.3, -3.9, 0.2);
      put(zg, house(2.9, 2.3, 2.6, "#e8c9d8", "#b84a3a"), 0.4, -4.3, -0.12);
      put(zg, house(3.3, 2.6, 2.9, "#d8ecd2", "#8a5a33"), 2.6, -4.0, -0.32);
      put(zg, tree(1.0), -1.65, -2.6); put(zg, kelapaTree(0.92), 2.05, -2.4); put(zg, pisangTree(0.82), -3.1, -2.3);
      put(zg, bush(1.0), 1.6, -2.2); put(zg, fenceRun(13, "#8a6a42"), 0, -1.95);
      // warung kecil kanan
      const warung = new THREE.Group();
      warung.add(mesh(new THREE.BoxGeometry(1.9, 1.05, 0.8), mat("#966f42", 0.9), 0, 0.55, 0, true, true));
      const awn = mesh(new THREE.BoxGeometry(2.2, 0.06, 1.25), mat("#d96c27", 0.85), 0, 1.72, 0.18); awn.rotation.x = 0.28; warung.add(awn);
      for (const sx of [-0.95, 0.95]) warung.add(mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.75, 8), mat("#6b4a2e", 0.9), sx, 0.87, 0.45, false));
      for (let i = 0; i < 8; i++) warung.add(blob(0.11, ["#e86a2a", "#f0c94a", "#d63a2e", "#5aa64a"][i % 4], -0.7 + (i % 4) * 0.45, 1.16 + Math.floor(i / 4) * 0.16, 0.18, 0.9));
      put(zg, warung, 2.25, -1.65, -0.15);
    }
    // Z2 teras rumah
    { const zg = mk(2); this.ground(zg, "#6da34e", ["#5d9440", "#7db35c", "#a8a86a"]);
      put(zg, house(4.4, 2.9, 3.4, "#f2e3c2", "#a85a3a"), 0, -3.9, 0.06);
      put(zg, house(2.7, 2.2, 2.5, "#cfe0ea", "#31517d"), -3.1, -3.5, 0.4);
      put(zg, house(2.7, 2.2, 2.5, "#f6d8b8", "#2e7d6b"), 3.2, -3.7, -0.4);
      const porch = mesh(new THREE.BoxGeometry(4.6, 0.14, 1.7), mat("#c9b088", 0.95), 0, 0.07, -1.55, false, true); zg.add(porch);
      for (const sx of [-2.05, 2.05]) zg.add(mesh(new THREE.CylinderGeometry(0.07, 0.08, 2.35, 10), mat("#8a6a42", 0.9), sx, 1.17, -0.95));
      const proof = mesh(new THREE.BoxGeometry(4.9, 0.09, 2.0), mat("#a85a3a", 0.9), 0, 2.42, -1.45); proof.rotation.x = 0.16; zg.add(proof);
      put(zg, tree(1.05), -2.45, -1.7); put(zg, kelapaTree(0.88), 2.6, -1.9);
      put(zg, bush(1.15), -2.3, -0.9); put(zg, bush(0.95), 2.45, -0.75); put(zg, pisangTree(0.8), 4.0, -0.6);
      for (let i = 0; i < 8; i++) { const f = blob(0.07, ["#e87ab0", "#f0c94a", "#ffffff"][i % 3], -2.2 + i * 0.62, 0.16, 1.95 + (i % 2) * 0.25, 1); zg.add(f); }
    }
    // Z3 bengkel mobil
    { const zg = mk(3); this.ground(zg, "#8a9a72", ["#7a8a62", "#9aa882", "#a8a86a"]);
      const shed = new THREE.Group();
      shed.add(mesh(new THREE.BoxGeometry(5.6, 2.7, 0.25), mat("#b8c4cc", 0.85), 0, 1.35, -1.5, true, true));
      const sroof = mesh(new THREE.BoxGeometry(6.0, 0.09, 3.2), mat("#5d6a72", 0.7, { metalness: 0.3 }), 0, 2.85, -0.2);
      sroof.rotation.x = 0.10; shed.add(sroof);
      for (const sx of [-2.65, 2.65]) shed.add(mesh(new THREE.CylinderGeometry(0.06, 0.07, 2.8, 10), mat("#46525a", 0.6, { metalness: 0.4 }), sx, 1.4, 1.15));
      for (let i = 0; i < 6; i++) shed.add(mesh(new THREE.BoxGeometry(0.5, 0.65, 0.06), mat(["#31517d", "#c0392b", "#2e7d6b", "#e8b13c"][i % 4], 0.8), -2.2 + i * 0.88, 1.95, -1.34, false));
      put(zg, shed, 0, -2.6);
      put(zg, tree(0.95), -4.0, -1.8); put(zg, kelapaTree(0.85), 4.1, -2.0); put(zg, bush(1.0), 3.2, 0.6);
      const tires = new THREE.Group();
      for (let i = 0; i < 3; i++) { const t = mesh(new THREE.TorusGeometry(0.34, 0.13, 10, 22), mat("#22252a", 0.9), 0, 0.16 + i * 0.27, 0); t.rotation.x = Math.PI / 2; tires.add(t); }
      put(zg, tires, -2.5, -0.7);
    }
    // Z4 halaman latihan (tangga + palang sejajar)
    { const zg = mk(4); this.ground(zg, "#77a854", ["#679a46", "#86b862", "#8fae56"]);
      put(zg, house(4.0, 2.7, 3.2, "#e8f0d8", "#2e6da4"), -1.2, -4.1, 0.18);
      put(zg, house(2.8, 2.3, 2.6, "#f6d8b8", "#b84a3a"), 3.9, -4.0, -0.3);
      put(zg, tree(1.05), 2.9, -2.2); put(zg, kelapaTree(0.95), -3.8, -2.0);
      put(zg, bush(1.1), -2.6, -1.2); put(zg, bush(0.9), 1.8, 1.9); put(zg, fenceRun(11, "#7a9a5a"), 0.4, -2.05);
    }
    // Z5 sawah cabai
    { const zg = mk(5); this.ground(zg, "#5d9440", ["#4c8434", "#6da34e", "#7db35c"], false);
      for (let r = 0; r < 4; r++) {
        const bed = mesh(new THREE.BoxGeometry(9.5, 0.16, 0.85), mat("#7a5a38", 0.98), 0, 0.08, -1.7 + r * 1.15, false, true);
        zg.add(bed);
        for (let i = 0; i < 9; i++) put(zg, chiliPlant(0.68), -3.9 + i * 0.98 + (r % 2) * 0.3, -1.7 + r * 1.15);
      }
      put(zg, kelapaTree(1.0), -4.4, -3.2); put(zg, tree(0.95), 4.5, -3.4);
      put(zg, house(2.6, 2.1, 2.4, "#f2e3c2", "#a85a3a"), 3.4, -4.6, -0.25);
    }
    // Z6 lapangan bulu tangkis kampung
    { const zg = mk(6); this.ground(zg, "#86b862", ["#77a854", "#97c472", "#a8c86a"]);
      const court = mesh(new THREE.BoxGeometry(5.6, 0.04, 3.0), mat("#c9b088", 0.98), 0, 0.02, 0.2, false, true); zg.add(court);
      for (const sz of [-1.28, 1.68]) zg.add(mesh(new THREE.BoxGeometry(5.6, 0.015, 0.09), mat("#f6f2e8", 0.9), 0, 0.05, sz, false));
      for (const sx of [-2.75, 2.75]) zg.add(mesh(new THREE.BoxGeometry(0.09, 0.015, 3.0), mat("#f6f2e8", 0.9), sx, 0.05, 0.2, false));
      for (const sx of [-1.9, 1.9]) zg.add(mesh(new THREE.CylinderGeometry(0.035, 0.04, 1.55, 8), mat("#46525a", 0.6, { metalness: 0.4 }), sx, 0.77, 0.2));
      const net = mesh(new THREE.BoxGeometry(3.8, 0.62, 0.02), mat("#2b3a4a", 0.9, { transparent: true, opacity: 0.55 }), 0, 1.18, 0.2, false);
      zg.add(net);
      put(zg, house(3.0, 2.4, 2.7, "#cfe0ea", "#b84a3a"), -3.8, -3.9, 0.3);
      put(zg, house(3.0, 2.4, 2.7, "#f6d8b8", "#2e7d6b"), 3.9, -4.0, -0.3);
      put(zg, tree(1.1), -3.0, -1.9); put(zg, tree(1.0), 3.2, -1.8); put(zg, bush(1.0), 0, -2.6);
    }
    // Z7 dinding rumah + instalasi listrik
    { const zg = mk(7); this.ground(zg, "#6da34e", ["#5d9440", "#7db35c", "#8fae56"]);
      put(zg, house(4.6, 3.0, 3.4, "#f6ecd4", "#31517d"), 0.3, -3.6, 0.05);
      put(zg, tree(1.05), -3.4, -1.6); put(zg, kelapaTree(0.9), 3.7, -1.9);
      put(zg, bush(1.1), -2.5, -0.8); put(zg, bush(0.95), 2.9, -0.6); put(zg, pisangTree(0.85), -4.2, -0.4);
      const pole = new THREE.Group();
      pole.add(mesh(new THREE.CylinderGeometry(0.07, 0.09, 4.4, 10), mat("#8a8178", 0.9), 0, 2.2, 0));
      pole.add(mesh(new THREE.BoxGeometry(1.5, 0.09, 0.09), mat("#6a6258", 0.9), 0, 4.15, 0, false));
      put(zg, pole, 3.1, -2.9);
    }
  }
  update(frame: number, cam: THREE.PerspectiveCamera) {
    const { beat, u, lf } = beatLocal(frame);
    const f = frame;
    // Lip-sync hero dari envelope RMS narasi asli (lipsync.ts): jeda = tertutup.
    const mouth = LIP_OPEN[f] ?? 0;
    const mouthW = LIP_W[f] ?? 1;
    // Reaksi kaget tokoh pendukung: gasp singkat di awal beat, lalu tertutup.
    const gasp = 0.42 * seg(lf, 2, 8) * (1 - seg(lf, 24, 38));
    const blink = f % 97 < 4 ? 1 : 0;
    for (const p of this.all) p.group.visible = false;
    for (const p of this.props) p.visible = false;
    for (const z of this.zones) z.visible = false;
    const show = (...ps: Person[]) => { for (const p of ps) p.group.visible = true; };
    const prop = (o: THREE.Object3D, zone: number, x: number, y: number, z: number, ry = 0, rx = 0, rz = 0) => {
      o.visible = true; o.position.set(ZX[zone] + x, y, z); o.rotation.set(rx, ry, rz); return o;
    };
    // Hanya hero/heroN (orang yang sama, pembicara narasi) mengikuti envelope;
    // pendukung mulut tertutup berekspresi, kecuali gasp kaget singkat di atas.
    const P = (p: Person, zone: number, pose: Pose) => {
      const isHero = p === this.hero || p === this.heroN;
      p.pose({
        mouth: isHero ? mouth : pose.expr === "kaget" ? gasp : 0,
        mouthW: isHero ? mouthW : 1,
        blink, ...pose, x: ZX[zone] + (pose.x ?? 0),
      });
    };
    const walk = (p: Person, zone: number, pose: Pose, phase: number, amp = 1) => {
      const wp = p.walkPose(pose, phase, amp);
      P(p, zone, wp);
    };
    const camTo = (zone: number, dist: number, xoff = 0, y = 1.62, lookY = 1.02, lookX = 0) => {
      cam.position.set(ZX[zone] + xoff, y + 0.02, dist + 0.45);
      cam.lookAt(ZX[zone] + lookX, lookY + 0.12, 0);
    };
    const zoneOf: Record<number, number> = { 1: 0, 2: 0, 3: 1, 4: 1, 5: 2, 6: 2, 7: 2, 8: 2, 9: 2, 10: 0, 11: 0, 12: 0, 13: 0, 14: 1, 15: 0, 16: 0, 17: 0, 18: 3, 19: 0, 20: 0, 21: 0, 22: 2, 23: 2, 24: 4, 25: 4, 26: 0, 27: 1, 28: 0, 29: 1, 30: 1, 31: 5, 32: 0, 33: 1 };
    let zone = zoneOf[beat] ?? 0;
    if (beat === 31) zone = u < 0.36 ? 5 : u < 0.68 ? 6 : 7;
    this.zones[zone].visible = true;
    const ph = lf * 0.30; // fase langkah
    switch (beat) {
      case 1: { // hook: angkat kaki palsu serabut kelapa ke kamera
        show(this.hero, this.teman);
        const lift = seg(u, 0.05, 0.45);
        P(this.hero, 0, { x: -0.38, rotY: 0.18, expr: "senyum", lean: 0.05,
          handLTarget: [-0.42, 0.92 + lift * 0.22, 0.36], handRTarget: [0.46, 1.02 + lift * 0.34, 0.40], headPitch: -0.05 });
        prop(this.legHero, 0, 0.14, 0.38 + lift * 0.34, 0.52, 0.25, 0, -0.08 + Math.sin(f * 0.05) * 0.03);
        prop(this.table, 0, 0.72, 0, -0.75, 0.1);
        prop(this.pipe1, 0, 0.45, 0.86, -0.75, 0, 0, Math.PI / 2);
        prop(this.husk, 0, 1.30, 0, -0.35);
        P(this.teman, 0, { x: 1.02, z: -0.85, rotY: -0.5, expr: "kaget", armL: [-0.7, 0.3, 0.4], armR: [-0.7, 0.3, 0.4] });
        prop(this.ayam1, 0, 1.55, 0, 0.35, -0.7); prop(this.ayam2, 0, 1.85, 0, -0.45, 0.9);
        camTo(0, lerp(4.15, 3.85, u), 0.1);
        break; }
      case 2: { // perkenalan: berjalan masuk, melambai
        show(this.hero, this.ibu);
        const x = lerp(-1.45, -0.30, seg(u, 0, 0.62));
        if (u < 0.62) walk(this.hero, 0, { x, rotY: 1.25, expr: "senyum" }, ph);
        else P(this.hero, 0, { x, rotY: 0.15, expr: "senyum", armR: [-2.5 + Math.sin(f * 0.35) * 0.35, 0.35, 0.25], armL: [0.15, 0.22, 0.3] });
        P(this.ibu, 0, { x: 0.92, z: -0.75, rotY: -0.45, expr: "senyum", armR: [-0.5, 0.25, 0.6] });
        prop(this.legHero, 0, 0.42, 0, -0.35, 0.4);
        prop(this.ayam1, 0, -1.35, 0, 0.75, 2.2);
        camTo(0, 4.0, 0);
        break; }
      case 3: { // berangkat kuliah naik motor lurus tegak
        show(this.heroN);
        const x = lerp(-2.1, 2.1, seg(u, 0, 1));
        prop(this.motorA.group, 1, x, 0.02, 0.45, 0);
        for (const w of this.motorA.wheels) w.rotation.z = -lf * 0.32;
        P(this.heroN, 1, { x: x - 0.18, y: 0.62, z: 0.45, rotY: Math.PI / 2, sit: 1, expr: "senyum", lean: 0.16,
          handLTarget: [-0.30, 0.98, 0.58], handRTarget: [0.30, 0.98, 0.58],
          legL: [-0.85, 1.15], legR: [-0.85, 1.15], headYaw: -0.15 });
        prop(this.bagP, 1, x - 0.62, 1.05, 0.45, Math.PI / 2);
        camTo(1, 4.05, x * 0.86, 1.7, 1.05, x * 0.86);
        break; }
      case 4: { // motor jatuh miring, hero terduduk di jalan (tanpa grafis)
        show(this.heroN, this.teman);
        const fall = seg(u, 0.08, 0.42);
        prop(this.motorA.group, 1, 0.72, 0.02 + fall * 0.05, -0.35, 0.35, fall * 1.25, 0);
        const hx = lerp(-0.05, -0.62, fall);
        P(this.heroN, 1, { x: hx, y: -0.28 * fall, z: 0.55, rotY: 0.5, sit: fall, expr: fall > 0.5 ? "sedih" : "kaget",
          lean: 0.22 * fall, headPitch: 0.35 * fall, armL: [-0.4, 0.5, 0.5], armR: [-0.2, 0.55, 0.7],
          legL: [-1.2, 0.35], legR: [-0.9, 0.9] });
        const tx = lerp(2.0, 1.08, seg(u, 0.45, 0.9));
        if (u > 0.45 && u < 0.9) walk(this.teman, 1, { x: tx, z: -0.3, rotY: -1.25, expr: "kaget" }, ph);
        else P(this.teman, 1, { x: tx, z: -0.3, rotY: -0.7, expr: "kaget", lean: 0.25, armR: [-0.9, 0.3, 0.3] });
        camTo(1, lerp(4.3, 3.95, u), 0.15);
        break; }
      case 5: { // pulang kursi roda, ibu menenangkan
        show(this.heroN, this.ibu);
        prop(this.wheel, 2, -0.35, 0, 0.15, 0.15);
        P(this.heroN, 2, { x: -0.35, z: 0.15, rotY: 0.15, sit: 1, expr: "sedih", headPitch: 0.42, lean: 0.14,
          armL: [0.25, 0.3, 0.9], armR: [0.25, 0.3, 0.9] });
        P(this.ibu, 2, { x: 0.40, z: 0.05, rotY: -0.55, expr: "sedih", lean: 0.18,
          handRTarget: [-0.68, 1.00, 0.22], armL: [0.15, 0.25, 0.5], headPitch: 0.22 });
        prop(this.crutch, 2, -1.15, 0, -0.25, 0, 0, 0.22);
        camTo(2, lerp(4.0, 3.7, u), -0.1);
        break; }
      case 6: { // ibu mendorong kursi roda pelan
        show(this.heroN, this.ibu);
        const x = lerp(-1.7, 0.55, seg(u, 0, 1));
        prop(this.wheel, 2, x, 0, 0.3, Math.PI / 2);
        P(this.heroN, 2, { x, z: 0.3, rotY: Math.PI / 2, sit: 1, expr: "sedih", headPitch: 0.38, lean: 0.12,
          armL: [0.25, 0.3, 0.9], armR: [0.25, 0.3, 0.9] });
        walk(this.ibu, 2, { x: x - 0.78, z: 0.3, rotY: Math.PI / 2, expr: "serius", lean: 0.14,
          handLTarget: [0.42, 0.92, -0.30], handRTarget: [0.42, 0.92, 0.30] }, ph * 0.8, 0.8);
        camTo(2, 3.95, x - 0.25, 1.62, 1.0, x - 0.25);
        break; }
      case 7: { // terasing: teman menjauh, hero sendiri di bangku
        show(this.heroN, this.teman, this.teman2);
        prop(this.bench, 2, -0.75, 0, -0.15, 0.12);
        prop(this.crutch, 2, -1.55, 0, 0.25, 0, 0, 0.28);
        const reach = pulse(u, 0.1, 0.55);
        P(this.heroN, 2, { x: -0.75, y: -0.10, z: -0.05, rotY: 0.35, sit: 1, expr: "sedih", headPitch: 0.30 - reach * 0.18, lean: 0.16,
          armR: [-0.25 - reach * 0.95, 0.25, 0.25], armL: [0.25, 0.3, 0.9], headYaw: 0.45 });
        const tx = lerp(0.45, 1.95, seg(u, 0.05, 0.95));
        walk(this.teman, 2, { x: tx, z: -0.55, rotY: Math.PI / 2 + 0.25, expr: "netral" }, ph);
        walk(this.teman2, 2, { x: tx - 0.55, z: 0.35, rotY: Math.PI / 2 + 0.2, expr: "netral" }, ph + 2.2);
        camTo(2, 4.25, 0.1);
        break; }
      case 8: { // orang tua tak mampu: toples kecil di meja
        show(this.heroN, this.ibu, this.bapak);
        prop(this.table2, 2, 0.35, 0, 0.35, -0.08);
        prop(this.jarP.group, 2, 0.15, 0.77, 0.35);
        this.jarP.fill.scale.y = 0.32; this.jarP.fill.position.y = 0.075;
        prop(this.money2, 2, 0.62, 0.78, 0.42, 0.4);
        prop(this.wheel, 2, -0.82, 0, 0.25, 0.3);
        P(this.heroN, 2, { x: -0.82, z: 0.25, rotY: 0.55, sit: 1, expr: "sedih", headPitch: 0.3, headYaw: 0.4,
          armL: [0.25, 0.3, 0.9], armR: [0.25, 0.3, 0.9] });
        const shake = Math.sin(f * 0.22) * 0.22 * pulse(u, 0.25, 0.8);
        P(this.ibu, 2, { x: 0.82, z: -0.25, rotY: -0.5, expr: "sedih", headYaw: shake, headPitch: 0.25,
          handLTarget: [-0.35, 0.82, 0.42], armR: [0.2, 0.25, 0.7] });
        P(this.bapak, 2, { x: 1.28, z: 0.55, rotY: -0.85, expr: "sedih", headYaw: -shake, headPitch: 0.28,
          armL: [0.2, 0.3, 0.8], armR: [0.2, 0.3, 0.8] });
        camTo(2, 4.05, 0.15);
        break; }
      case 9: { // harga mahal: tumpukan uang besar vs kaki palsu di meja
        show(this.heroN, this.bapak);
        prop(this.table, 2, 0.1, 0, 0.15, 0.05);
        prop(this.legHero, 2, -0.42, 0.77, 0.18, 0.5);
        prop(this.money, 2, 0.48, 0.78, 0.28, 0.3);
        prop(this.money2, 2, 0.72, 0.78, -0.02, -0.4);
        prop(this.wheel, 2, -0.92, 0, 0.55, 0.65);
        P(this.heroN, 2, { x: -0.92, z: 0.55, rotY: 0.95, sit: 1, expr: "kaget", headYaw: 0.35, lean: 0.18,
          handRTarget: [0.48, 0.88, 0.10], armL: [0.25, 0.3, 0.9] });
        P(this.bapak, 2, { x: 1.02, z: -0.35, rotY: -0.75, expr: "sedih", headPitch: 0.3,
          armL: [-0.55, 0.35, 0.9], armR: [-0.55, 0.35, 0.9] });
        camTo(2, lerp(4.0, 3.55, u), 0);
        break; }
      case 10: { // menolak menunggu: meraih pipa paralon dari kursi roda
        show(this.heroN);
        prop(this.wheel, 0, -0.55, 0, 0.25, 0.35);
        const grab = seg(u, 0.15, 0.55);
        P(this.heroN, 0, { x: -0.55, z: 0.25, rotY: 0.55, sit: 1, expr: "serius", lean: 0.10 + grab * 0.16, headPitch: 0.12,
          handRTarget: [lerp(0.30, 0.50, grab), lerp(0.85, 0.80, grab), 0.44], armL: [0.2, 0.3, 0.8] });
        prop(this.pipe1, 0, lerp(0.35, 0.10, grab), lerp(0.10, 0.58, grab), 0.72, 0.4, 0, lerp(Math.PI / 2, 0.42, grab));
        prop(this.husk, 0, 1.45, 0, 0.55);
        prop(this.ayam1, 0, 1.9, 0, -0.5, -1.2);
        camTo(0, lerp(4.1, 3.8, u), -0.1);
        break; }
      case 11: { // menggergaji pipa paralon di meja (tangan kiri pegang pipa, kanan gergaji)
        show(this.heroN);
        prop(this.table, 0, 0.15, 0, 0.05, 0.03);
        prop(this.chair, 0, -0.82, 0, 0.12, 0.85);
        const sawX = Math.sin(f * 0.42) * 0.13;
        P(this.heroN, 0, { x: -0.78, z: 0.28, rotY: 0.85, sit: 1, expr: "serius", lean: 0.24, headPitch: 0.34, headYaw: 0.25,
          handLTarget: [-0.30, 0.88, 0.50], handRTarget: [0.28 + sawX, 0.96, 0.52] });
        prop(this.pipe1, 0, 0.10, 0.84, 0.18, 0, 0, Math.PI / 2);
        prop(this.saw, 0, -0.05 + sawX, 0.98, 0.42, 0.5, 0, -0.08);
        prop(this.pipe2, 0, 0.85, 0.84, -0.18, 0, 0, Math.PI / 2);
        prop(this.ayam2, 0, 1.75, 0, 0.7, 2.6);
        camTo(0, lerp(4.05, 3.65, u), 0);
        break; }
      case 12: { // merangkai kaki paralon + telapak kayu, diangkat
        show(this.heroN);
        prop(this.table, 0, 0.45, 0, -0.35, 0.08);
        const lift = seg(u, 0.3, 0.75);
        P(this.heroN, 0, { x: -0.45, z: 0.15, rotY: 0.35, sit: 1, expr: lift > 0.6 ? "senyum" : "serius", lean: 0.18, headPitch: 0.22,
          handLTarget: [-0.12, 0.92 + lift * 0.36, 0.48], handRTarget: [0.42, 0.78 + lift * 0.36, 0.48] });
        prop(this.chair, 0, -0.45, 0, -0.05, 0.35);
        prop(this.legPVC, 0, -0.02, 0.30 + lift * 0.40, 0.62, 0.3, 0, -0.06);
        prop(this.pipe2, 0, 0.85, 0.84, -0.30, 0, 0, Math.PI / 2);
        camTo(0, 3.95, 0);
        break; }
      case 13: { // lecet: duduk mengusap kaki, kaus kaki di tangan
        show(this.hero);
        prop(this.bench, 0, -0.2, 0, -0.25, 0.1);
        const rub = Math.sin(f * 0.30) * 0.09;
        P(this.hero, 0, { x: -0.2, z: -0.05, rotY: 0.3, sit: 1, expr: "sedih", lean: 0.30, headPitch: 0.48,
          handLTarget: [-0.30, 0.52 + rub, 0.48], handRTarget: [0.22, 0.72, 0.42],
          legL: [-1.15, 0.55], legR: [-1.45, 1.45] });
        this.sock.scale.setScalar(0.62); prop(this.sock, 0, 0.02, 0.74, 0.42, 0.4, 0.5, 0.3);
        prop(this.legPVC, 0, 0.78, 0, 0.30, -0.4, 0, 0.12);
        camTo(0, lerp(4.0, 3.6, u), -0.05);
        break; }
      case 14: { // berjalan lagi dengan kaki pipa, teman takjub
        show(this.hero, this.teman);
        const x = lerp(-2.1, 1.15, seg(u, 0, 1));
        walk(this.hero, 1, { x, z: 0.15, rotY: Math.PI / 2 - 0.35, expr: "senyum", lean: 0.08 }, ph);
        P(this.teman, 1, { x: 1.55, z: -0.95, rotY: -0.8, expr: "kaget",
          armL: [-1.5 + Math.sin(f * 0.4) * 0.25, 0.3, 0.3], armR: [-1.5 - Math.sin(f * 0.4) * 0.25, 0.3, 0.3] });
        camTo(1, 4.05, x * 0.72, 1.62, 1.0, x * 0.72);
        break; }
      case 15: { // paralon retak: hero menunjukkan retakan
        show(this.hero);
        const bend = seg(u, 0.1, 0.5);
        P(this.hero, 0, { x: -0.55, rotY: 0.35, expr: "sedih", lean: 0.12 + bend * 0.22, headPitch: 0.38,
          handLTarget: [-0.02, 1.00, 0.45], handRTarget: [0.48, 0.82, 0.45] });
        prop(this.legCrack, 0, 0.02, 0.40, 0.58, 0.3, 0, 0.08);
        prop(this.crackMark, 0, -0.04, 1.00, 0.70, 0.3);
        prop(this.table, 0, 1.05, 0, -0.45, 0.1);
        prop(this.pipe2, 0, 1.05, 0.86, -0.45, 0, 0, Math.PI / 2);
        camTo(0, lerp(4.05, 3.6, u), 0);
        break; }
      case 16: { // mencoba tiga bahan bergantian disentuh
        show(this.hero);
        prop(this.table, 0, 0.1, 0, 0.02, 0.02);
        const idx = Math.min(2, Math.floor(u * 3));
        const hx = [-0.52, 0.02, 0.56][idx];
        P(this.hero, 0, { x: -0.15, z: -0.78, rotY: 0.18, expr: "serius", lean: 0.20, headPitch: 0.32, headYaw: (idx - 1) * 0.35,
          handRTarget: [hx + 0.15, 0.98, 0.72], handLTarget: [-0.42, 0.82, 0.55] });
        for (let i = 0; i < 3; i++) {
          const b = this.bundles[i];
          b.scale.setScalar(0.60); prop(b, 0, -0.66 + i * 0.66, 0.77 + (i === idx ? Math.sin(f * 0.2) * 0.015 + 0.02 : 0), 0.02, (i - 1) * 0.15);
        }
        camTo(0, 3.95, 0);
        break; }
      case 17: { // tipis retak vs tebal berat
        show(this.hero);
        if (u < 0.52) {
          const bend = pulse(u, 0.05, 0.5);
          P(this.hero, 0, { x: -0.3, rotY: 0.3, expr: "serius", lean: 0.14, headPitch: 0.25,
            handLTarget: [-0.42, 1.05, 0.42], handRTarget: [0.42, 1.05 - bend * 0.18, 0.42] });
          prop(this.sheetThin, 0, -0.02, 1.00, 0.55, 0.25, bend * 0.35, bend * 0.28);
          prop(this.crackMark, 0, 0.04, 1.10, 0.60, 0.25);
        } else {
          const lift = seg(u, 0.55, 0.9);
          P(this.hero, 0, { x: -0.3, rotY: 0.3, expr: "serius", lean: 0.30 - lift * 0.12, headPitch: 0.3,
            handLTarget: [-0.30, 0.62 + lift * 0.30, 0.45], handRTarget: [0.32, 0.62 + lift * 0.30, 0.45] });
          prop(this.blockThick, 0, -0.02, 0.58 + lift * 0.32, 0.58, 0.25, 0, Math.sin(f * 0.3) * 0.02 * lift);
        }
        prop(this.table, 0, 1.0, 0, -0.5, 0.1);
        camTo(0, 3.9, 0);
        break; }
      case 18: { // bengkel mobil: mengamplas bemper
        show(this.hero, this.teman);
        prop(this.carA.group, 3, 1.85, 0.02, -1.45, -0.22);
        prop(this.table2, 3, -0.35, 0, 0.25, 0.06);
        this.bumper.scale.set(0.78, 0.85, 1); prop(this.bumper, 3, -0.25, 0.95, 0.25, 0.06);
        const rub = Math.sin(f * 0.38) * 0.16;
        P(this.hero, 3, { x: -0.92, z: -0.28, rotY: 0.75, expr: "serius", lean: 0.26, headPitch: 0.36, headYaw: 0.3,
          handRTarget: [0.42 + rub, 1.02, 0.48], handLTarget: [-0.05, 0.92, 0.42] });
        P(this.teman, 3, { x: 0.85, z: -0.85, rotY: -0.6, expr: "netral", armL: [-0.5, 0.3, 0.9], armR: [-0.5, 0.3, 0.9] });
        camTo(3, 4.15, 0.1);
        break; }
      case 19: { // meracik serabut kelapa + resin
        show(this.hero);
        prop(this.table, 0, 0.25, 0, 0.10, 0.04);
        prop(this.mixBowl, 0, 0.30, 0.77, 0.18);
        const a = f * 0.22;
        P(this.hero, 0, { x: -0.38, z: -0.35, rotY: 0.55, expr: "senyum", lean: 0.24, headPitch: 0.38, headYaw: 0.3,
          handRTarget: [0.58 + Math.cos(a) * 0.12, 1.10, 0.52 + Math.sin(a) * 0.09], handLTarget: [0.22, 0.86, 0.52] });
        prop(this.stir, 0, 0.30 + Math.cos(a) * 0.13, 1.02, 0.30 + Math.sin(a) * 0.10, 0, 0.35, 0.25);
        prop(this.husk, 0, 1.35, 0, 0.70);
        prop(this.legHero, 0, -1.15, 0, 0.45, 0.5);
        camTo(0, lerp(4.05, 3.7, u), 0);
        break; }
      case 20: { // kaki serabut kelapa ringan & pegas: ditekuk pelan
        show(this.hero);
        const flex = Math.sin(f * 0.16) * 0.10;
        P(this.hero, 0, { x: -0.45, rotY: 0.3, expr: "senyum", lean: 0.10, headPitch: 0.18,
          handLTarget: [0.02, 1.16, 0.45], handRTarget: [0.48, 0.82 + flex, 0.45] });
        prop(this.legHero, 0, 0.02, 0.50, 0.58, 0.3, flex * 0.6, -0.05);
        prop(this.husk, 0, 1.30, 0, 0.80);
        prop(this.table, 0, -1.25, 0, -0.55, 0.12);
        camTo(0, lerp(3.95, 3.55, u), 0);
        break; }
      case 21: { // melompat-lompat membuktikan
        show(this.hero, this.teman, this.ibu);
        const hop = Math.abs(Math.sin(u * Math.PI * 3.2)) * 0.30 * seg(u, 0.08, 0.25);
        P(this.hero, 0, { x: -0.25, y: hop, rotY: 0.2, expr: "senyum", lean: 0.06,
          armL: [-2.4 + hop, 0.4, 0.3], armR: [-2.4 + hop, 0.4, 0.3],
          legL: [-0.35 + hop, 0.7], legR: [0.25, 0.5] });
        const clap = Math.sin(f * 0.45) * 0.18;
        P(this.teman, 0, { x: 1.05, z: -0.45, rotY: -0.55, expr: "kaget", armL: [-1.3, 0.15 + clap, 0.5], armR: [-1.3, 0.15 - clap, 0.5] });
        P(this.ibu, 0, { x: -1.22, z: -0.55, rotY: 0.6, expr: "senyum", armL: [-1.2, 0.2 - clap, 0.5], armR: [-1.2, 0.2 + clap, 0.5] });
        prop(this.legGive, 0, 0.62, 0, 0.55, -0.4);
        camTo(0, 4.1, 0);
        break; }
      case 22: { // teringat yang masih terbaring: pasien kursi roda
        show(this.hero, this.pasien);
        prop(this.wheel2, 2, 0.68, 0, 0.15, -0.35);
        P(this.pasien, 2, { x: 0.68, z: 0.15, rotY: -0.35, sit: 1, expr: "sedih", headPitch: 0.45, lean: 0.16,
          armL: [0.25, 0.3, 0.9], armR: [0.25, 0.3, 0.9] });
        const x = lerp(-1.85, -0.15, seg(u, 0, 0.7));
        if (u < 0.7) walk(this.hero, 2, { x, z: 0.1, rotY: Math.PI / 2 - 0.3, expr: "serius" }, ph);
        else P(this.hero, 2, { x, z: 0.1, rotY: 0.85, expr: "lega", lean: 0.16,
          handRTarget: [0.62, 1.08, 0.28], armL: [0.15, 0.25, 0.4], headYaw: 0.3 });
        camTo(2, 4.15, 0);
        break; }
      case 23: { // WIDE rumah singgah: pengguna datang
        show(this.hero, this.pasien, this.pasien2, this.ibu);
        P(this.hero, 2, { x: -0.9, z: -0.75, rotY: 0.45, expr: "senyum", armR: [-1.6 + Math.sin(f * 0.3) * 0.25, 0.35, 0.3], armL: [0.15, 0.25, 0.4] });
        const x1 = lerp(2.5, 0.72, seg(u, 0, 0.95));
        walk(this.pasien, 2, { x: x1, z: 0.55, rotY: -Math.PI / 2 + 0.3, expr: "lega" }, ph);
        const x2 = lerp(-2.7, -1.72, seg(u, 0.1, 1));
        walk(this.pasien2, 2, { x: x2, z: 0.85, rotY: Math.PI / 2 - 0.25, expr: "senyum" }, ph + 1.8);
        P(this.ibu, 2, { x: 0.15, z: -0.95, rotY: 0.2, expr: "senyum", armL: [-0.6, 0.3, 0.6], armR: [-0.6, 0.3, 0.6] });
        prop(this.rack, 2, 1.85, 0, -0.95, -0.25);
        camTo(2, 5.45, 0, 1.95, 1.05);
        break; }
      case 24: { // latihan jalan di palang sejajar, hero mendampingi
        show(this.hero, this.pasien);
        prop(this.bars, 4, 0.15, 0, 0.1, 0.06);
        const x = lerp(-1.05, 1.05, seg(u, 0.05, 0.95));
        walk(this.pasien, 4, { x, z: 0.1, rotY: Math.PI / 2 - 0.22, expr: u > 0.75 ? "senyum" : "serius", lean: 0.10,
          handLTarget: [-0.44, 0.92, 0.06], handRTarget: [0.44, 0.92, 0.06] }, ph * 0.75, 0.75);
        walk(this.hero, 4, { x: x - 0.40, z: -0.78, rotY: Math.PI / 2 - 0.45, expr: "senyum", lean: 0.08,
          handLTarget: [0.35, 0.95, -0.30], armR: [-0.4, 0.25, 0.5] }, ph * 0.75 + 0.8, 0.8);
        camTo(4, 4.35, lerp(-0.45, 0.45, u), 1.65, 1.0, lerp(-0.45, 0.45, u));
        break; }
      case 25: { // tangga: naik kaki asli dulu, turun kaki palsu dulu
        show(this.hero, this.pasien);
        prop(this.stairs, 4, 0.15, 0, -0.15, 0.05);
        let px: number, py: number, ry: number;
        if (u < 0.48) { const t = seg(u, 0.03, 0.48); px = lerp(-1.15, 1.55, t); py = Math.floor(t * 5) / 5 * 0.85 * seg(t, 0.25, 1); ry = Math.PI / 2 - 0.3; }
        else if (u < 0.58) { const t = seg(u, 0.48, 0.58); px = 1.55; py = 0.85; ry = lerp(Math.PI / 2 - 0.3, -Math.PI / 2 + 0.3, t); }
        else { const t = seg(u, 0.58, 0.98); px = lerp(1.55, -1.0, t); py = 0.85 * (1 - Math.floor(t * 5) / 5 * seg(t, 0, 0.8)); ry = -Math.PI / 2 + 0.3; }
        walk(this.pasien, 4, { x: px, y: Math.max(0, py), z: -0.05, rotY: ry, expr: "serius", lean: 0.12,
          handRTarget: [0.15, 0.95, 0.42], armL: [-0.3, 0.3, 0.5] }, ph * 0.7, 0.7);
        P(this.hero, 4, { x: -1.02, z: 0.75, rotY: 0.85, expr: "senyum", lean: 0.08,
          armR: [-1.15 + Math.sin(f * 0.18) * 0.15, 0.3, 0.25], armL: [0.15, 0.25, 0.4], headYaw: 0.35 });
        camTo(4, 4.35, 0.0, 1.75, 1.08);
        break; }
      case 26: { // rak seratus kaki: sapuan tangan hero
        show(this.hero, this.pasien2);
        prop(this.rack, 0, 0.42, 0, -0.55, 0.08);
        const sweep = Math.sin(u * Math.PI * 1.6) * 0.5;
        P(this.hero, 0, { x: -0.92, z: 0.25, rotY: 0.75, expr: "senyum", lean: 0.06,
          armR: [-1.25, 0.55 + sweep, 0.2], armL: [0.15, 0.25, 0.4], headYaw: 0.4 });
        const x = lerp(2.2, 1.28, seg(u, 0, 0.9));
        if (u < 0.9) walk(this.pasien2, 0, { x, z: 0.65, rotY: -Math.PI / 2 + 0.3, expr: "senyum" }, ph);
        else P(this.pasien2, 0, { x, z: 0.65, rotY: -0.5, expr: "senyum", armR: [-1.4 + Math.sin(f * 0.35) * 0.3, 0.35, 0.3] });
        prop(this.legHero, 0, -0.25, 0, 0.85, 0.4);
        camTo(0, 4.35, 0.1);
        break; }
      case 27: { // WIDE pengguna dari berbagai daerah berkumpul
        show(this.hero, this.pasien, this.pasien2, this.lelaki2, this.warga);
        P(this.hero, 1, { x: 0, z: -0.75, rotY: 0.15, expr: "senyum", armL: [-1.1, 0.55, 0.3], armR: [-1.1, 0.55, 0.3] });
        const t = seg(u, 0, 0.95);
        walk(this.pasien, 1, { x: lerp(-2.9, -1.45, t), z: 0.55, rotY: Math.PI / 2 - 0.3, expr: "senyum" }, ph);
        walk(this.pasien2, 1, { x: lerp(3.0, 1.5, t), z: 0.6, rotY: -Math.PI / 2 + 0.3, expr: "senyum" }, ph + 1.5);
        walk(this.lelaki2, 1, { x: lerp(-2.4, -0.78, t), z: 1.25, rotY: Math.PI / 2 - 0.45, expr: "lega" }, ph + 3.0);
        walk(this.warga, 1, { x: lerp(2.5, 0.82, t), z: 1.3, rotY: -Math.PI / 2 + 0.45, expr: "senyum" }, ph + 4.2);
        camTo(1, 5.55, 0, 2.0, 1.05);
        break; }
      case 28: { // yang mampu membayar, yang tidak mampu tetap dibantu
        show(this.hero, this.pasien, this.pasien2);
        prop(this.table, 0, 0.1, 0, 0.05, 0.03);
        if (u < 0.52) {
          const give = pulse(u, 0.08, 0.5);
          P(this.hero, 0, { x: -0.85, z: -0.35, rotY: 0.65, expr: "senyum", lean: 0.12,
            handRTarget: [0.45, 0.92, 0.42], armL: [0.15, 0.25, 0.4] });
          P(this.pasien, 0, { x: 1.05, z: 0.35, rotY: -0.85, expr: "lega", lean: 0.14,
            handLTarget: [-0.48 - give * 0.1, 0.92, 0.35], armR: [0.15, 0.25, 0.4] });
          prop(this.money2, 0, lerp(0.62, 0.08, give), 0.90, 0.28, 0.3);
          prop(this.legGive, 0, -0.25, 0.77, -0.12, 0.4);
        } else {
          const give = seg(u, 0.58, 0.92);
          P(this.hero, 0, { x: -0.85, z: -0.35, rotY: 0.65, expr: "senyum", lean: 0.14,
            handLTarget: [-0.25, 0.95, 0.45], handRTarget: [0.38, 0.85, 0.45] });
          P(this.pasien2, 0, { x: 1.05, z: 0.35, rotY: -0.85, expr: give > 0.7 ? "senyum" : "kaget", lean: 0.16,
            handLTarget: [-0.45, 0.92, 0.30], handRTarget: [-0.30, 0.80, 0.38] });
          prop(this.legGive, 0, lerp(-0.25, 0.55, give), lerp(0.77, 0.55, give), 0.30, 0.4);
          prop(this.bowl, 0, 0.45, 0.77, -0.22);
        }
        camTo(0, 4.15, 0.05);
        break; }
      case 29: { // lelaki mengemis dibuatkan kaki gratis
        show(this.hero, this.lelaki);
        prop(this.bowl, 1, 0.62, 0.02, 0.15);
        P(this.lelaki, 1, { x: 0.78, z: -0.20, rotY: -0.55, sit: 1, y: -0.02, expr: u > 0.6 ? "kaget" : "sedih", lean: 0.22, headPitch: 0.35,
          armL: [-0.55, 0.3, 0.5], armR: [-0.55, 0.3, 0.5], legL: [-1.3, 0.5], legR: [-1.1, 0.8] });
        const x = lerp(-2.2, -0.35, seg(u, 0, 0.62));
        if (u < 0.62) walk(this.hero, 1, { x, z: -0.05, rotY: Math.PI / 2 - 0.3, expr: "serius",
          handRTarget: [0.30, 0.78, 0.30], armL: [-0.3, 0.25, 0.5] }, ph, 0.9);
        else P(this.hero, 1, { x, z: -0.05, rotY: 0.85, expr: "senyum", lean: 0.30,
          handLTarget: [-0.22, 0.72, 0.45], handRTarget: [0.42, 0.60, 0.45], headYaw: 0.3, headPitch: 0.3 });
        prop(this.legGive, 1, u < 0.62 ? x + 0.42 : 0.22, u < 0.62 ? 0.42 : 0.28, 0.25, 0.4, 0, -0.06);
        camTo(1, lerp(4.3, 3.95, u), 0.1);
        break; }
      case 30: { // lelaki itu bekerja jadi pengusaha di warung
        show(this.hero, this.lelaki2, this.warga);
        const x = lerp(-1.9, 0.55, seg(u, 0, 0.85));
        walk(this.lelaki2, 1, { x, z: 0.15, rotY: Math.PI / 2 - 0.3, expr: "senyum",
          handRTarget: [0.32, 0.85, 0.28], armL: [-0.35, 0.25, 0.55] }, ph);
        this.bagP.scale.setScalar(0.72); prop(this.bagP, 1, x + 0.42, 0.88, 0.42, 0.3);
        P(this.hero, 1, { x: -1.02, z: -0.75, rotY: 0.7, expr: "senyum",
          armR: [-1.7 + Math.sin(f * 0.35) * 0.3, 0.35, 0.3], armL: [0.15, 0.25, 0.4] });
        P(this.warga, 1, { x: 1.32, z: -0.55, rotY: -0.7, expr: "senyum", armL: [-0.7, 0.3, 0.6], armR: [-0.7, 0.3, 0.6] });
        camTo(1, 4.25, lerp(-0.4, 0.3, u), 1.62, 1.0, lerp(-0.4, 0.3, u));
        break; }
      case 31: { // bertani cabai / bulu tangkis / pasang listrik (3 sub-shot)
        if (u < 0.36) {
          show(this.hero);
          const t = u / 0.36;
          const x = lerp(-1.7, 0.9, seg(t, 0, 1));
          walk(this.hero, 5, { x, z: 1.30, rotY: Math.PI / 2 - 0.4, expr: "senyum", lean: 0.16,
            handRTarget: [0.38, 0.72 + Math.sin(f * 0.3) * 0.10, 0.30], handLTarget: [-0.35, 0.68, 0.35] }, ph * 0.8, 0.8);
          prop(this.basket, 5, x - 0.58, 0.02, 1.62);
          camTo(5, 4.15, x * 0.72, 1.7, 1.0, x * 0.72);
        } else if (u < 0.68) {
          show(this.hero, this.teman);
          const t = (u - 0.36) / 0.32;
          const jump = Math.abs(Math.sin(t * Math.PI * 2)) * 0.22;
          P(this.hero, 6, { x: -1.25, y: jump, z: 0.85, rotY: 0.9, expr: "senyum", lean: 0.10,
            handRTarget: [0.42, 1.45 + jump * 0.5, 0.25], armL: [-0.6, 0.4, 0.5], legL: [-0.3, 0.6], legR: [0.3, 0.4] });
          prop(this.racket, 6, -0.72, 1.55 + jump * 0.5, 1.05, 0.6, -0.5, -0.7 + Math.sin(f * 0.3) * 0.25);
          const sx = lerp(-0.6, 1.15, Math.abs(Math.sin(t * Math.PI)));
          prop(this.shuttle, 6, sx, 1.95 + Math.sin(t * Math.PI * 2) * 0.25, 0.55, 0, 0.8, 0);
          P(this.teman, 6, { x: 1.45, z: -0.35, rotY: -0.9, expr: "serius", lean: 0.14,
            handRTarget: [0.40, 1.30, 0.25], armL: [-0.5, 0.35, 0.5] });
          camTo(6, 4.45, 0, 1.75, 1.08);
        } else {
          show(this.hero, this.teman2);
          const t = (u - 0.68) / 0.32;
          prop(this.ladder, 7, 0.55, 0, -1.15, 0.05);
          const screw = Math.sin(f * 0.55) * 0.07;
          P(this.hero, 7, { x: 0.55, y: 0.95 + Math.sin(f * 0.28) * 0.012, z: -0.82, rotY: 0.25, expr: "serius", lean: 0.14 + screw * 0.4, headPitch: -0.18,
            handRTarget: [0.42 + screw, 1.66 + Math.cos(f * 0.55) * 0.05, 0.30], handLTarget: [-0.32, 1.15, 0.32],
            legL: [-0.55, 0.75], legR: [-0.15, 0.35] });
          this.bulb.scale.setScalar(1.7 + (t > 0.55 ? Math.sin(f * 0.9) * 0.35 + 0.35 : 0));
          prop(this.bulb, 7, 1.08, 2.52, -1.20);
          P(this.teman2, 7, { x: -0.75, y: Math.abs(Math.sin(f * 0.22)) * 0.03, z: -0.35, rotY: 0.75, expr: t > 0.7 ? "senyum" : "netral", headPitch: -0.25,
            handLTarget: [0.30, 0.95 + Math.sin(f * 0.4) * 0.06, 0.30], armR: [-0.5, 0.3, 0.6] });
          camTo(7, 4.2, 0.1, 1.9, 1.38);
        }
        break; }
      case 32: { // juara tiga inovasi nasional: piala + sertifikat
        show(this.hero, this.teman, this.ibu, this.pasien);
        const lift = seg(u, 0.1, 0.5);
        P(this.hero, 0, { x: -0.25, rotY: 0.2, expr: "senyum", lean: 0.05,
          handRTarget: [0.38, 1.05 + lift * 0.55, 0.35], handLTarget: [-0.42, 0.95 + lift * 0.25, 0.42] });
        prop(this.trophy, 0, 0.20, 1.02 + lift * 0.55, 0.48, 0.3);
        prop(this.cert, 0, -0.60, 1.18 + lift * 0.25, 0.52, 0.25, -0.08, 0.05);
        const clap = Math.sin(f * 0.45) * 0.18;
        P(this.teman, 0, { x: 1.08, z: -0.5, rotY: -0.6, expr: "senyum", armL: [-1.25, 0.18 + clap, 0.5], armR: [-1.25, 0.18 - clap, 0.5] });
        P(this.ibu, 0, { x: -1.12, z: -0.55, rotY: 0.65, expr: "senyum", armL: [-1.2, 0.2 - clap, 0.5], armR: [-1.2, 0.2 + clap, 0.5] });
        P(this.pasien, 0, { x: 1.62, z: 0.45, rotY: -0.85, expr: "senyum", armL: [-1.2, 0.2 + clap, 0.5], armR: [-1.2, 0.2 - clap, 0.5] });
        prop(this.rack, 0, 0.15, 0, -1.35, 0.05);
        camTo(0, lerp(4.25, 3.95, u), 0);
        break; }
      case 33: { // WIDE penutup: langkah banyak orang kembali
        show(this.hero, this.pasien, this.pasien2, this.lelaki2);
        const t = seg(u, 0, 1);
        walk(this.hero, 1, { x: lerp(-0.4, -0.15, t), z: lerp(-0.9, 0.75, t), rotY: 0.12, expr: "senyum" }, ph);
        walk(this.pasien, 1, { x: lerp(-1.85, -1.12, t), z: lerp(-0.7, 0.85, t), rotY: 0.3, expr: "senyum" }, ph + 1.6);
        walk(this.pasien2, 1, { x: lerp(1.8, 1.08, t), z: lerp(-0.75, 0.8, t), rotY: -0.28, expr: "senyum" }, ph + 3.1);
        walk(this.lelaki2, 1, { x: lerp(0.9, 0.62, t), z: lerp(-1.15, 0.55, t), rotY: -0.1, expr: "lega" }, ph + 4.4);
        prop(this.legHero, 1, -2.15, 0, -0.35, 0.5);
        camTo(1, lerp(5.7, 5.35, u), 0, 2.0, 1.02);
        break; }
      default: {
        show(this.hero);
        P(this.hero, zone, { expr: "netral" });
        camTo(zone, 4.1, 0);
      }
    }
    // ayam mematuk halus di bengkel
    if (this.ayam1.visible) this.ayam1.rotation.x = Math.max(0, Math.sin(f * 0.16)) * 0.18;
    if (this.ayam2.visible) this.ayam2.rotation.x = Math.max(0, Math.sin(f * 0.16 + 2)) * 0.18;
  }
}
export { clamp01 };
