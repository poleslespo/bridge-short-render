// Tokoh 3D SUNGGUHAN: Group geometri three.js.
// Kepala SphereGeometry (gradasi cahaya nyata), wajah menempel permukaan bola,
// peci CylinderGeometry (permukaan atas elips terlihat), rambut tudung bola parsial,
// torso CapsuleGeometry tekstur kain MEMBUNGKUS, sarung silinder, lengan/kaki
// tabung silinder antar sendi (bahu-siku-pergelangan, pinggul-lutut-pergelangan),
// tangan sfera, outline inverted-hull tipis pada kepala+torso saja.
import * as THREE from "three";
import { mat, matTex, batikTex, sarungTex, stripeTex } from "./tex";

export type V3 = [number, number, number];
export type Expr = "netral" | "senyum" | "sedih" | "kaget" | "marah" | "tidur" | "doa" | "tawa";
export type Pose = {
  x: number; z: number; y?: number; ry?: number; scale?: number; visible?: boolean;
  hipY?: number; lean?: number; leanZ?: number; headPitch?: number; headYaw?: number; headRoll?: number;
  handL?: V3; handR?: V3; footL?: V3; footR?: V3; expr?: Expr; lie?: number; // lie 0..1 rebah ke belakang
};
export type CharCfg = {
  skin: string; shirt: THREE.Material; sleeve: string; lower: "sarung" | "celana";
  sarung?: THREE.Material; pants?: string; hat: "peci" | "rambut" | "topi" | "kerudung" | "uban" | "botak";
  hatColor?: string; hairColor?: string; beard?: boolean; shoes?: string; scale?: number;
};

const UP = new THREE.Vector3(0, 1, 0);
const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), tmpM = new THREE.Vector3();
function limb(mesh: THREE.Mesh, a: V3, b: V3) {
  tmpA.set(...a); tmpB.set(...b); tmpM.addVectors(tmpA, tmpB).multiplyScalar(0.5);
  mesh.position.copy(tmpM);
  const len = Math.max(0.01, tmpA.distanceTo(tmpB));
  mesh.scale.set(1, len, 1);
  mesh.quaternion.setFromUnitVectors(UP, tmpB.sub(tmpA).normalize());
}
const tube = (r: number, m: THREE.Material) => {
  const ms = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.88, 1, 10), m);
  ms.castShadow = true; return ms;
};
const ball = (r: number, m: THREE.Material, sx = 1, sy = 1, sz = 1) => {
  const ms = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 18), m);
  ms.scale.set(sx, sy, sz); ms.castShadow = true; return ms;
};
const hull = (geo: THREE.BufferGeometry, s: number) => {
  const ms = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: "#2a1c12", side: THREE.BackSide }));
  ms.scale.setScalar(s); return ms;
};

export class Char {
  group = new THREE.Group();
  private hips = new THREE.Group();
  private headG = new THREE.Group();
  private torsoG = new THREE.Group();
  private armLU: THREE.Mesh; private armLF: THREE.Mesh; private armRU: THREE.Mesh; private armRF: THREE.Mesh;
  private legLT: THREE.Mesh; private legLS: THREE.Mesh; private legRT: THREE.Mesh; private legRS: THREE.Mesh;
  private handL: THREE.Mesh; private handR: THREE.Mesh; private footL: THREE.Mesh; private footR: THREE.Mesh;
  private eyeL: THREE.Mesh; private eyeR: THREE.Mesh; private browL: THREE.Mesh; private browR: THREE.Mesh;
  private mouth: THREE.Mesh; private sarungMesh: THREE.Mesh | null = null;
  cfg: CharCfg;
  pose: Pose = { x: 0, z: 0 };

  constructor(cfg: CharCfg) {
    this.cfg = cfg;
    const skin = mat(cfg.skin, 0.65);
    // --- torso kapsul bertekstur membungkus ---
    const torsoGeo = new THREE.CapsuleGeometry(0.265, 0.34, 8, 24);
    const torso = new THREE.Mesh(torsoGeo, cfg.shirt);
    torso.scale.set(1.08, 1, 0.88); torso.castShadow = true;
    torso.position.y = 0.24;
    const torsoHull = hull(torsoGeo, 1.035); torsoHull.scale.set(1.08 * 1.035, 1.035, 0.88 * 1.035); torsoHull.position.y = 0.24;
    this.torsoG.add(torsoHull, torso);
    // kancing
    for (let i = 0; i < 3; i++) { const b = ball(0.022, mat("#2b2b2b", 0.4)); b.position.set(0, 0.38 - i * 0.15, 0.245); this.torsoG.add(b); }
    this.hips.add(this.torsoG);
    // --- sarung silinder membungkus ---
    if (cfg.lower === "sarung" && cfg.sarung) {
      const sg = new THREE.CylinderGeometry(0.275, 0.30, 0.46, 24, 1, true);
      this.sarungMesh = new THREE.Mesh(sg, cfg.sarung);
      (this.sarungMesh.material as THREE.Material).side = THREE.DoubleSide;
      this.sarungMesh.scale.set(1.05, 1, 0.9); this.sarungMesh.position.y = -0.16; this.sarungMesh.castShadow = true;
      this.hips.add(this.sarungMesh);
    }
    // --- kepala bola ---
    const headGeo = new THREE.SphereGeometry(0.31, 36, 28);
    const head = new THREE.Mesh(headGeo, skin); head.scale.set(0.96, 1.02, 0.98); head.castShadow = true;
    const headHull = hull(headGeo, 1.03); headHull.scale.set(0.96 * 1.03, 1.02 * 1.03, 0.98 * 1.03);
    this.headG.add(headHull, head);
    // telinga
    for (const s of [-1, 1]) { const e = ball(0.055, skin, 0.5, 1, 0.8); e.position.set(s * 0.295, -0.02, 0); this.headG.add(e); }
    // wajah menempel permukaan bola
    const dark = mat("#201612", 0.35);
    this.eyeL = ball(0.034, dark, 0.85, 1.25, 0.45); this.eyeL.position.set(-0.115, 0.035, 0.285);
    this.eyeR = ball(0.034, dark, 0.85, 1.25, 0.45); this.eyeR.position.set(0.115, 0.035, 0.285);
    const glint = mat("#ffffff", 0.2);
    for (const s of [-1, 1]) { const gl = ball(0.011, glint); gl.position.set(s * 0.115 + 0.012, 0.055, 0.305); this.headG.add(gl); }
    const browGeo = new THREE.BoxGeometry(0.11, 0.022, 0.02);
    this.browL = new THREE.Mesh(browGeo, dark); this.browL.position.set(-0.115, 0.125, 0.285);
    this.browR = new THREE.Mesh(browGeo, dark); this.browR.position.set(0.115, 0.125, 0.285);
    const nose = ball(0.032, skin, 0.8, 1.1, 0.9); nose.position.set(0, -0.045, 0.305);
    const cheekM = new THREE.MeshStandardMaterial({ color: "#e8907a", roughness: 1, transparent: true, opacity: 0.45 });
    for (const s of [-1, 1]) { const ch = ball(0.05, cheekM, 1, 0.7, 0.35); ch.position.set(s * 0.185, -0.085, 0.235); this.headG.add(ch); }
    // mulut: torus arc menempel
    this.mouth = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.014, 8, 20, Math.PI), mat("#7a3b2e", 0.5));
    this.mouth.position.set(0, -0.115, 0.29); this.mouth.rotation.z = Math.PI;
    this.headG.add(this.eyeL, this.eyeR, this.browL, this.browR, nose, this.mouth);
    if (cfg.beard) {
      const bd = new THREE.Mesh(new THREE.SphereGeometry(0.30, 24, 16, 0, Math.PI * 2, Math.PI * 0.64, Math.PI * 0.26), mat("#3a3a3a", 0.95));
      bd.scale.set(0.90, 0.95, 0.92); bd.position.set(0, -0.03, 0.045); this.headG.add(bd);
    }
    // --- penutup kepala ---
    const hc = cfg.hatColor ?? "#1c1c22";
    if (cfg.hat === "peci") {
      const peci = new THREE.Mesh(new THREE.CylinderGeometry(0.285, 0.315, 0.21, 28), mat(hc, 0.92));
      peci.scale.set(0.97, 1, 1.0); peci.position.set(0, 0.265, -0.015); peci.rotation.x = -0.06; peci.castShadow = true;
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.30, 0.016, 8, 28), mat("#33333d", 0.9));
      rim.rotation.x = Math.PI / 2; rim.position.set(0, 0.165, -0.01); rim.scale.set(0.97, 1, 1);
      this.headG.add(peci, rim);
    } else if (cfg.hat === "rambut" || cfg.hat === "uban") {
      const hair = new THREE.Mesh(
        new THREE.SphereGeometry(0.325, 28, 20, 0, Math.PI * 2, 0, Math.PI * 0.58),
        mat(cfg.hairColor ?? "#241a12", 0.95));
      hair.scale.set(0.98, 1.02, 1.0); hair.position.set(0, 0.03, -0.045); hair.rotation.x = -0.38; hair.castShadow = true;
      this.headG.add(hair);
    } else if (cfg.hat === "topi") {
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.32, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.5), mat(hc, 0.9));
      dome.position.y = 0.07; dome.castShadow = true;
      const brim = ball(0.23, mat(hc, 0.9), 1.05, 0.16, 0.85);
      brim.position.set(0, 0.085, 0.27);
      this.headG.add(dome, brim);
    } else if (cfg.hat === "kerudung") {
      const k = new THREE.Mesh(new THREE.SphereGeometry(0.35, 28, 20, 0, Math.PI * 2, 0, Math.PI * 0.56), mat(hc, 0.95));
      k.scale.set(1, 1.08, 1); k.position.set(0, 0.06, -0.10); k.rotation.x = -0.52; k.castShadow = true;
      const drape = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.40, 0.42, 24, 1, true), mat(hc, 0.95));
      drape.material.side = THREE.DoubleSide; drape.position.set(0, -0.36, -0.10);
      this.headG.add(k, drape);
    }
    this.headG.position.y = 0.74;
    this.hips.add(this.headG);
    this.group.add(this.hips);
    // --- lengan/kaki tabung antar sendi ---
    const sleeveM = mat(cfg.sleeve, 0.9);
    const pantsM = mat(cfg.pants ?? "#4a4238", 0.92);
    this.armLU = tube(0.062, sleeveM); this.armRU = tube(0.062, sleeveM);
    this.armLF = tube(0.048, skin); this.armRF = tube(0.048, skin);
    this.legLT = tube(0.082, cfg.lower === "sarung" ? skin : pantsM);
    this.legRT = tube(0.082, cfg.lower === "sarung" ? skin : pantsM);
    this.legLS = tube(0.058, cfg.lower === "sarung" ? skin : pantsM);
    this.legRS = tube(0.058, cfg.lower === "sarung" ? skin : pantsM);
    this.handL = ball(0.07, skin, 0.9, 1.05, 0.95); this.handR = ball(0.07, skin, 0.9, 1.05, 0.95);
    const shoeM = mat(cfg.shoes ?? "#3a2c20", 0.7);
    this.footL = ball(0.075, shoeM, 0.95, 0.55, 1.7); this.footR = ball(0.075, shoeM, 0.95, 0.55, 1.7);
    this.group.add(this.armLU, this.armLF, this.armRU, this.armRF, this.legLT, this.legLS, this.legRT, this.legRS,
      this.handL, this.handR, this.footL, this.footR);
    this.group.traverse((o) => { if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).castShadow = true; });
  }

  update(p: Pose, t: number) {
    this.pose = p;
    const s = (p.scale ?? 1) * (this.cfg.scale ?? 1);
    this.group.visible = p.visible !== false;
    if (!this.group.visible) return;
    this.group.position.set(p.x, p.y ?? 0, p.z);
    this.group.rotation.set(0, p.ry ?? 0, 0);
    this.group.scale.setScalar(s);
    const lie = p.lie ?? 0;
    const hipY = p.hipY ?? 0.72;
    this.hips.position.y = hipY * (1 - lie) + 0.20 * lie;
    this.hips.rotation.x = (p.lean ?? 0) * (1 - lie) - lie * 1.45;
    this.hips.rotation.z = p.leanZ ?? 0;
    this.headG.rotation.set(p.headPitch ?? 0, p.headYaw ?? 0, p.headRoll ?? 0);
    // titik bahu/pinggul dalam ruang root (lean diterapkan)
    const lean = (p.lean ?? 0) * (1 - lie) - lie * 1.45;
    const rotX = (v: V3): V3 => {
      const c = Math.cos(lean), sn = Math.sin(lean);
      return [v[0], this.hips.position.y + v[1] * c - v[2] * sn, v[1] * sn + v[2] * c];
    };
    const shL = rotX([-0.27, 0.40, 0]), shR = rotX([0.27, 0.40, 0]);
    const hipL: V3 = [-0.14, this.hips.position.y - 0.02, 0], hipR: V3 = [0.14, this.hips.position.y - 0.02, 0];
    const hL = p.handL ?? [-0.40, 0.74, 0.06], hR = p.handR ?? [0.40, 0.74, 0.06];
    const fL = p.footL ?? [-0.16, 0.045, 0.02], fR = p.footR ?? [0.16, 0.045, 0.02];
    const elbow = (sh: V3, hd: V3, side: number): V3 => [
      (sh[0] + hd[0]) / 2 + side * 0.10, (sh[1] + hd[1]) / 2 - 0.07, (sh[2] + hd[2]) / 2 - 0.06];
    const knee = (hp: V3, ft: V3): V3 => [(hp[0] + ft[0]) / 2, (hp[1] + ft[1]) / 2 + 0.02, (hp[2] + ft[2]) / 2 + 0.10];
    limb(this.armLU, shL, elbow(shL, hL, -1)); limb(this.armLF, elbow(shL, hL, -1), hL);
    limb(this.armRU, shR, elbow(shR, hR, 1)); limb(this.armRF, elbow(shR, hR, 1), hR);
    limb(this.legLT, hipL, knee(hipL, fL)); limb(this.legLS, knee(hipL, fL), fL);
    limb(this.legRT, hipR, knee(hipR, fR)); limb(this.legRS, knee(hipR, fR), fR);
    this.handL.position.set(...hL); this.handR.position.set(...hR);
    this.footL.position.set(fL[0], Math.max(0.04, fL[1]), fL[2] + 0.05);
    this.footR.position.set(fR[0], Math.max(0.04, fR[1]), fR[2] + 0.05);
    // ekspresi + kedip
    const blink = (t % 3.1) > 2.96 || p.expr === "tidur" || p.expr === "doa";
    const eyeSY = blink ? 0.12 : p.expr === "kaget" ? 1.7 : p.expr === "sedih" ? 0.8 : 1.25;
    this.eyeL.scale.set(0.85, eyeSY, 0.45); this.eyeR.scale.set(0.85, eyeSY, 0.45);
    const browA = p.expr === "marah" ? 0.5 : p.expr === "sedih" ? -0.45 : p.expr === "kaget" ? 0.15 : 0.05;
    this.browL.rotation.z = browA; this.browR.rotation.z = -browA;
    const browY = p.expr === "kaget" ? 0.165 : 0.125;
    this.browL.position.y = browY; this.browR.position.y = browY;
    if (p.expr === "senyum" || p.expr === "tawa") { this.mouth.rotation.z = Math.PI; this.mouth.scale.set(p.expr === "tawa" ? 1.35 : 1.1, 1, 1); }
    else if (p.expr === "sedih" || p.expr === "marah") { this.mouth.rotation.z = 0; this.mouth.scale.set(0.9, 0.8, 1); }
    else if (p.expr === "kaget") { this.mouth.rotation.z = Math.PI; this.mouth.scale.set(0.45, 1.5, 1); }
    else { this.mouth.rotation.z = Math.PI; this.mouth.scale.set(0.75, 0.45, 1); }
    this.mouth.position.y = (p.expr === "sedih" || p.expr === "marah") ? -0.17 : -0.115;
  }
  handWorld(side: "L" | "R"): THREE.Vector3 {
    const h = side === "L" ? this.pose.handL ?? [-0.4, 0.74, 0.06] : this.pose.handR ?? [0.4, 0.74, 0.06];
    const s = (this.pose.scale ?? 1) * (this.cfg.scale ?? 1);
    const v = new THREE.Vector3(h[0] * s, h[1] * s, h[2] * s);
    v.applyAxisAngle(UP, this.pose.ry ?? 0);
    return v.add(new THREE.Vector3(this.pose.x, this.pose.y ?? 0, this.pose.z));
  }
}

// --- pemeran ---
export const makeCast = () => {
  const habib = new Char({
    skin: "#e8b98d", shirt: matTex(batikTex("#6d4c2f", "#e8d5a8", "#b03a2e"), 2, 1.4), sleeve: "#6d4c2f",
    lower: "sarung", sarung: matTex(sarungTex("#274156", "#3d6b8a", "#d9c27a"), 2, 1),
    hat: "peci", hatColor: "#191922", beard: true,
  });
  const habibMuda = new Char({
    skin: "#e8b98d", shirt: matTex(stripeTex("#2e7d74", "#25665e"), 1, 2), sleeve: "#2e7d74",
    lower: "celana", pants: "#4c4438", hat: "rambut", hairColor: "#1e140c",
  });
  const relawan = new Char({
    skin: "#d9a06f", shirt: matTex(stripeTex("#2f5d8a", "#274e73"), 1, 2), sleeve: "#2f5d8a",
    lower: "celana", pants: "#3c3a36", hat: "topi", hatColor: "#274e73",
  });
  const warga1 = new Char({
    skin: "#d9a06f", shirt: matTex(batikTex("#7a3b2e", "#e8c9a0", "#2e5d4c"), 2, 1.4), sleeve: "#7a3b2e",
    lower: "sarung", sarung: matTex(sarungTex("#5d2e35", "#8a4a52", "#e0d0a0"), 2, 1), hat: "peci", hatColor: "#3a2c20",
  });
  const warga2 = new Char({
    skin: "#c98d5a", shirt: matTex(stripeTex("#c9a227", "#b08d1e"), 1, 2), sleeve: "#c9a227",
    lower: "celana", pants: "#54483a", hat: "rambut",
  });
  const ibu = new Char({
    skin: "#eec39a", shirt: matTex(batikTex("#8e2f4f", "#f0d0b8", "#2e7d74"), 2, 1.4), sleeve: "#8e2f4f",
    lower: "sarung", sarung: matTex(sarungTex("#2e5d4c", "#47806a", "#e8d5a8"), 2, 1),
    hat: "kerudung", hatColor: "#2e7d74",
  });
  const petugas = new Char({
    skin: "#d9a06f", shirt: matTex(stripeTex("#3d5a80", "#324c6c"), 1, 2), sleeve: "#3d5a80",
    lower: "celana", pants: "#2c3440", hat: "topi", hatColor: "#22334a",
  });
  const anak = new Char({
    skin: "#e8b98d", shirt: matTex(stripeTex("#d1603d", "#b85232"), 1, 2), sleeve: "#d1603d",
    lower: "celana", pants: "#3d5a80", hat: "rambut", scale: 0.68,
  });
  const lansia = new Char({
    skin: "#e0aa7e", shirt: matTex(batikTex("#5d6b54", "#d8dcb8", "#7a3b2e"), 2, 1.4), sleeve: "#5d6b54",
    lower: "sarung", sarung: matTex(sarungTex("#4a3b2c", "#6b563e", "#cbb98a"), 2, 1),
    hat: "uban", hairColor: "#d8d8d8", beard: true,
  });
  const pejabat = new Char({
    skin: "#eec39a", shirt: matTex(stripeTex("#2c3440", "#232a35"), 1, 2), sleeve: "#2c3440",
    lower: "celana", pants: "#232a35", hat: "rambut", hairColor: "#2a2a2a",
  });
  const penghuniA = new Char({
    skin: "#d9a06f", shirt: matTex(stripeTex("#7d5ba6", "#6a4c8f"), 1, 2), sleeve: "#7d5ba6",
    lower: "celana", pants: "#4c4438", hat: "rambut",
  });
  const penghuniB = new Char({
    skin: "#c98d5a", shirt: matTex(stripeTex("#4c956c", "#3f7f5a"), 1, 2), sleeve: "#4c956c",
    lower: "sarung", sarung: matTex(sarungTex("#6b4a2c", "#8f663c", "#e0d0a0"), 2, 1), hat: "peci", hatColor: "#2c2c34",
  });
  return { habib, habibMuda, relawan, warga1, warga2, ibu, petugas, anak, lansia, pejabat, penghuniA, penghuniB };
};
export type Cast = ReturnType<typeof makeCast>;
