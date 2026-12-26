// Ep.39 Pak Habib — versi 3D SUNGGUHAN (26 Des 2026).
// Tokoh geometri three.js (chars.ts) di dunia geometri (world.ts), bukan kartu
// billboard, bukan gambar flat. Framing SEDANG: aktor 45-60% tinggi frame,
// kepala-kaki utuh, CU sesekali maks ~62%, wide maks 3 beat. Hard cut antar
// beat, aksi nyata berfase mulai kata kunci, kamera 3/4 mengikuti aksi saja.
// Caption karaoke bawah dibakar dari audio/caption-ep39.ass saat mux.
import React, { useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { TOTAL, beatLocal } from "./timing";
import { makeCast, Char, Pose, V3 } from "./chars";
import { makeSets, SetName, makeKeranda, makeAmbulance, makeMotor, makeBoard, makePhone, makeNisanProp, box, cyl, sph } from "./world";
import { mat, matTex, woodTex, groundTex } from "./tex";

export const EP39HABIB3D_FRAMES = TOTAL;
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
const seg = (u: number, a: number, b: number) => smooth((u - a) / (b - a));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const key = (u: number, pts: [number, number][]): number => {
  if (u <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (u <= pts[i][0]) {
    const [u0, v0] = pts[i - 1], [u1, v1] = pts[i];
    return lerp(v0, v1, smooth((u - u0) / Math.max(1e-6, u1 - u0)));
  }
  return pts[pts.length - 1][1];
};
const keyV = (u: number, pts: [number, V3][]): V3 => [
  key(u, pts.map((p) => [p[0], p[1][0]] as [number, number])),
  key(u, pts.map((p) => [p[0], p[1][1]] as [number, number])),
  key(u, pts.map((p) => [p[0], p[1][2]] as [number, number])),
];

type Light = "day" | "golden" | "night";
const BEAT_META: { set: SetName; light: Light; dist: number; side: number; lookY: number }[] = [
  { set: "ruang", light: "night", dist: 3.73, side: -1, lookY: 0.82 },     // 1
  { set: "gang", light: "day", dist: 4.48, side: 1, lookY: 0.88 },        // 2
  { set: "makam", light: "golden", dist: 4.73, side: -1, lookY: 0.88 },   // 3
  { set: "malioboro", light: "day", dist: 4.28, side: 1, lookY: 0.84 },   // 4
  { set: "malioboro", light: "day", dist: 4.53, side: -1, lookY: 0.88 },  // 5
  { set: "emperan", light: "night", dist: 4.03, side: 1, lookY: 0.70 },   // 6
  { set: "rumah", light: "day", dist: 4.38, side: -1, lookY: 0.90 },      // 7
  { set: "rumah", light: "day", dist: 4.53, side: 1, lookY: 0.86 },       // 8
  { set: "emperan", light: "night", dist: 4.33, side: -1, lookY: 0.86 },  // 9
  { set: "kali", light: "day", dist: 4.73, side: 1, lookY: 0.88 },       // 10
  { set: "emperan", light: "golden", dist: 5.38, side: -1, lookY: 0.95 },  // 11 wide
  { set: "rumah", light: "day", dist: 4.13, side: 1, lookY: 0.82 },       // 12
  { set: "masjid", light: "day", dist: 4.28, side: -1, lookY: 0.84 },     // 13
  { set: "masjid", light: "day", dist: 4.58, side: 1, lookY: 0.86 },      // 14
  { set: "makam", light: "golden", dist: 4.63, side: -1, lookY: 0.88 },   // 15
  { set: "makam", light: "day", dist: 4.23, side: 1, lookY: 0.84 },       // 16
  { set: "gang", light: "day", dist: 4.43, side: -1, lookY: 0.88 },       // 17
  { set: "gang", light: "day", dist: 4.73, side: 1, lookY: 0.88 },        // 18
  { set: "panti", light: "day", dist: 4.43, side: -1, lookY: 0.86 },      // 19
  { set: "ruangPanti", light: "day", dist: 4.48, side: 1, lookY: 0.84 },   // 20
  { set: "ruangPanti", light: "day", dist: 3.78, side: -1, lookY: 0.78 },  // 21 CU
  { set: "panti", light: "day", dist: 3.83, side: 1, lookY: 0.84 },       // 22 CU
  { set: "panti", light: "day", dist: 5.18, side: -1, lookY: 0.92 },      // 23 wide
  { set: "panti", light: "day", dist: 5.48, side: 1, lookY: 0.95 },       // 24 wide
  { set: "gang", light: "day", dist: 4.53, side: -1, lookY: 0.88 },       // 25
  { set: "malioboro", light: "golden", dist: 4.53, side: 1, lookY: 0.88 },// 26
  { set: "gang", light: "day", dist: 4.73, side: -1, lookY: 0.88 },       // 27
  { set: "makam", light: "golden", dist: 3.83, side: 1, lookY: 0.80 },    // 28 CU
  { set: "emperan", light: "golden", dist: 4.08, side: -1, lookY: 0.78 }, // 29
  { set: "panti", light: "day", dist: 4.63, side: 1, lookY: 0.88 },       // 30
  { set: "ruangPanti", light: "day", dist: 4.48, side: -1, lookY: 0.84 }, // 31
  { set: "ruang", light: "night", dist: 4.08, side: 1, lookY: 0.84 },     // 32
  { set: "makam", light: "golden", dist: 4.43, side: -1, lookY: 0.88 },   // 33
];

// ---------- prop pool ----------
function makeProps() {
  const keranda = makeKeranda();
  const ambulance = makeAmbulance();
  const motor = makeMotor();
  const board = makeBoard();
  const phone = makePhone(); phone.scale.setScalar(1.35);
  const nisanProp = makeNisanProp();
  const ember = new THREE.Group();
  ember.add(cyl(0.21, 0.16, 0.34, mat("#2f5d8a", 0.6), 0, 0.17, 0, 18));
  const ewater = cyl(0.19, 0.19, 0.03, new THREE.MeshStandardMaterial({ color: "#7fc4de", roughness: 0.15 }), 0, 0.31, 0, 18);
  ember.add(ewater);
  const gayung = new THREE.Group();
  gayung.add(cyl(0.085, 0.065, 0.11, mat("#d1603d", 0.55), 0, 0, 0, 16));
  const ghandle = cyl(0.016, 0.016, 0.24, mat("#b85232", 0.55), 0.14, 0.05, 0); ghandle.rotation.z = 1.1; gayung.add(ghandle);
  const stream = new THREE.Mesh(new THREE.CylinderGeometry(0.040, 0.062, 1, 10),
    new THREE.MeshStandardMaterial({ color: "#9fd8ee", transparent: true, opacity: 0.75, roughness: 0.1 }));
  stream.castShadow = false;
  const splash = new THREE.Group();
  for (let i = 0; i < 10; i++) splash.add(sph(0.022, new THREE.MeshBasicMaterial({ color: "#cdeffb" }), (Math.sin(i * 2.4)) * 0.13, 0.02 + (i % 3) * 0.03, Math.cos(i * 2.4) * 0.09));
  splash.traverse((o) => { (o as THREE.Mesh).castShadow = false; });
  const cangkul = new THREE.Group();
  const ch = cyl(0.028, 0.028, 1.05, matTex(woodTex()), 0, 0, 0); cangkul.add(ch);
  const blade = box(0.26, 0.20, 0.035, mat("#6a7076", 0.4), 0, -0.56, 0.07); blade.rotation.x = 0.5; cangkul.add(blade);
  const sapu = new THREE.Group();
  sapu.add(cyl(0.024, 0.024, 1.25, matTex(woodTex()), 0, 0, 0));
  const bristle = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.42, 12), mat("#c9a85c", 1));
  bristle.position.y = -0.82; bristle.rotation.x = Math.PI; bristle.scale.z = 0.45; bristle.castShadow = true; sapu.add(bristle);
  const hammer = new THREE.Group();
  hammer.add(cyl(0.022, 0.022, 0.34, matTex(woodTex()), 0, 0, 0));
  hammer.add(box(0.16, 0.07, 0.07, mat("#5a6066", 0.4), 0, 0.19, 0));
  const piring = new THREE.Group();
  piring.add(cyl(0.17, 0.11, 0.035, mat("#f2f0e8", 0.35), 0, 0, 0, 22));
  piring.add(sph(0.11, mat("#f7f3e4", 0.9), 0, 0.035, 0, 1, 0.45, 1));
  piring.add(sph(0.055, mat("#7a4a2c", 0.9), 0.07, 0.045, 0.04, 1, 0.6, 1));
  const sendok = new THREE.Group();
  sendok.add(box(0.025, 0.16, 0.012, mat("#c8ccd0", 0.3)));
  sendok.add(sph(0.035, mat("#c8ccd0", 0.3), 0, 0.11, 0, 0.8, 1.2, 0.35));
  const medali = new THREE.Group();
  const ribbon = box(0.09, 0.30, 0.015, mat("#b03a2e", 0.8), 0, 0.10, 0); medali.add(ribbon);
  const disc = cyl(0.085, 0.085, 0.022, new THREE.MeshStandardMaterial({ color: "#e8c84a", roughness: 0.25, metalness: 0.75 }), 0, -0.10, 0, 24);
  disc.rotation.x = Math.PI / 2; medali.add(disc);
  const star = sph(0.04, new THREE.MeshStandardMaterial({ color: "#fff2b8", roughness: 0.3, metalness: 0.6 }), 0, -0.10, 0.02, 1, 1, 0.4);
  medali.add(star);
  const basket = new THREE.Group();
  basket.add(cyl(0.24, 0.18, 0.30, mat("#b0894f", 0.95), 0, 0, 0, 14));
  basket.add(sph(0.13, mat("#e8dcc0"), -0.08, 0.17, 0.03), sph(0.11, mat("#7db35c"), 0.10, 0.16, -0.04), box(0.2, 0.14, 0.14, mat("#d1603d"), 0.02, 0.18, 0.10));
  const karton = box(1.5, 0.035, 0.85, mat("#b0895a", 1));
  const selimut = box(0.95, 0.09, 0.62, mat("#7a3b4f", 1));
  const bola = sph(0.17, mat("#e8e2d2", 0.6));
  const hole = new THREE.Mesh(new THREE.CircleGeometry(0.58, 24), mat("#2e2118", 1));
  hole.rotation.x = -Math.PI / 2; hole.scale.set(0.85, 1.7, 1); hole.receiveShadow = true;
  const mound = sph(0.55, matTex(groundTex("dirt"), 2, 2), 0, 0, 0, 1, 0.55, 1);
  const leafPile = new THREE.Group();
  for (let i = 0; i < 16; i++) {
    const lf = sph(0.055, mat(["#8a9c3f", "#a86b24", "#5d7d35"][i % 3], 1), Math.sin(i * 2.7) * 0.30, 0.02 + (i % 4) * 0.018, Math.cos(i * 2.7) * 0.22, 1.5, 0.28, 1);
    leafPile.add(lf);
  }
  const petals = new THREE.Group();
  const petalMeshes: THREE.Mesh[] = [];
  for (let i = 0; i < 26; i++) {
    const p = sph(0.048, mat(["#f2d06b", "#e88bb0", "#f6f0dc", "#d1603d"][i % 4], 0.9), 0, 0, 0, 1.25, 0.45, 1);
    p.castShadow = false; petals.add(p); petalMeshes.push(p);
  }
  const clods = new THREE.Group(); const clodMeshes: THREE.Mesh[] = [];
  for (let i = 0; i < 8; i++) { const c = sph(0.045, mat("#5d4630", 1)); clods.add(c); clodMeshes.push(c); }
  const ropeL = cyl(0.016, 0.016, 1, mat("#c9b183", 1)); const ropeR = cyl(0.016, 0.016, 1, mat("#c9b183", 1));
  const kursi = new THREE.Group();
  kursi.add(box(0.52, 0.06, 0.5, matTex(woodTex()), 0, 0.46, 0));
  kursi.add(box(0.52, 0.55, 0.06, matTex(woodTex()), 0, 0.78, -0.24));
  for (const [lx, lz] of [[-0.22, 0.2], [0.22, 0.2], [-0.22, -0.2], [0.22, -0.2]]) kursi.add(cyl(0.03, 0.03, 0.46, mat("#6b4a2c"), lx, 0.23, lz));
  const tas = box(0.34, 0.42, 0.16, mat("#2e6b8a", 0.9));
  return { keranda, ambulance, motor, board, phone, nisanProp, ember, gayung, stream, splash, cangkul, sapu, hammer,
    piring, sendok, medali, basket, karton, selimut, bola, hole, mound, leafPile, petals, petalMeshes,
    clods, clodMeshes, ropeL, ropeR, kursi, tas };
}
type Props = ReturnType<typeof makeProps>;

// ---------- pose helpers ----------
const STAND = { hipY: 0.72 };
function walkPose(x: number, z: number, ry: number, phase: number, amp = 0.30, hold?: { handL: V3; handR: V3 }): Pose {
  const sw = Math.sin(phase), sw2 = Math.cos(phase);
  return {
    x, z, ry, hipY: 0.72 + Math.abs(sw2) * 0.035, lean: 0.07,
    footL: [-0.16, 0.045 + Math.max(0, sw2) * 0.10, sw * amp],
    footR: [0.16, 0.045 + Math.max(0, -sw2) * 0.10, -sw * amp],
    handL: hold?.handL ?? [-0.40, 0.74, -sw * amp * 0.75],
    handR: hold?.handR ?? [0.40, 0.74, sw * amp * 0.75],
  };
}
function walkX(x0: number, x1: number, z: number, u: number, a: number, b: number, hold?: { handL: V3; handR: V3 }, run = false): Pose {
  const k = seg(u, a, b);
  const x = lerp(x0, x1, k);
  const dir = x1 >= x0 ? 1 : -1;
  const dist = Math.abs(x1 - x0) * k;
  const moving = u > a && u < b;
  const phase = dist * (run ? 5.2 : 4.4);
  const p = walkPose(x, z, dir * Math.PI / 2, phase, run ? 0.44 : 0.30, hold);
  if (!moving) { p.footL = [-0.16, 0.045, 0.02]; p.footR = [0.16, 0.045, 0.02]; p.hipY = 0.72; p.lean = run ? 0.12 : 0.03; }
  if (run && moving) p.lean = 0.26;
  return p;
}
const sitPose = (x: number, z: number, ry: number, seatY = 0.46): Pose => ({
  x, z, ry, hipY: seatY + 0.06, lean: 0.10,
  footL: [-0.17, 0.045, 0.42], footR: [0.17, 0.045, 0.42],
  handL: [-0.34, seatY + 0.18, 0.30], handR: [0.34, seatY + 0.18, 0.30],
});
const doaHands = { handL: [-0.14, 1.14, 0.36] as V3, handR: [0.14, 1.14, 0.36] as V3 };
const carryHands = { handL: [-0.20, 0.80, 0.30] as V3, handR: [0.20, 0.80, 0.30] as V3 };

function setProp(g: THREE.Object3D, x: number, y: number, z: number, ry = 0, visible = true) {
  g.position.set(x, y, z); g.rotation.set(0, ry, 0); g.visible = visible;
}
function tubeBetween(mesh: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3) {
  const mid = a.clone().add(b).multiplyScalar(0.5);
  mesh.position.copy(mid);
  mesh.scale.set(1, Math.max(0.01, a.distanceTo(b)), 1);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
}

// ---------- koreografi per beat (aksi mulai kata kunci) ----------
type Ctx = { cast: ReturnType<typeof makeCast>; pr: Props; u: number; t: number };
function stageBeat(beat: number, { cast: C, pr, u, t }: Ctx): number {
  // return lookX
  const H = C.habib, HM = C.habibMuda, R = C.relawan;
  switch (beat) {
    case 1: { // tengah malam telepon -> bangkit -> berangkat
      const rise = seg(u, 0.52, 0.68), go = seg(u, 0.72, 1);
      const sit = sitPose(-0.55, -1.05, 0.25, 0.52);
      const phoneHand: V3 = [0.30, 1.28, 0.22];
      const p: Pose = u < 0.52
        ? { ...sit, lean: 0.22 + Math.sin(t * 1.7) * 0.03, headPitch: 0.35 + Math.sin(t * 2.3) * 0.07, expr: "sedih",
            handR: keyV(u, [[0, [0.34, 0.70, 0.30]], [0.14, phoneHand], [0.5, phoneHand]]),
            handL: [-0.30, 0.68 + Math.abs(Math.sin(t * 3.1)) * 0.07, 0.34] }
        : { x: lerp(-0.55, 0.55, go), z: lerp(-1.05, -0.35, go), ry: lerp(0.25, 1.15, go),
            hipY: lerp(0.58, 0.72, rise), lean: lerp(0.30, 0.08, rise), expr: "netral",
            footL: [-0.16, 0.045, lerp(0.42, 0.02, rise)], footR: [0.16, 0.045, lerp(0.42, 0.02, rise)],
            handR: keyV(u, [[0.52, phoneHand], [0.66, [0.38, 0.78, 0.18]], [1, [0.40, 0.74, -0.15]]]),
            handL: [-0.40, 0.74, lerp(0.1, 0.2, go)] };
      if (u >= 0.72) Object.assign(p, walkPose(p.x, p.z, p.ry!, go * 5.5, 0.3,
        { handL: p.handL!, handR: p.handR! }));
      H.update(p, t);
      const hw = H.handWorld("R");
      setProp(pr.phone, hw.x, hw.y + 0.05, hw.z, p.ry ?? 0); pr.phone.scale.setScalar(1.35);
      pr.phone.rotation.z = u < 0.14 ? Math.sin(t * 40) * 0.12 : 0; // berdering
      return lerp(-0.25, 0.25, go);
    }
    case 2: { // disebut aneh/gila: Habib melintas, tetangga menunjuk+tawa, ibu geleng
      const p = walkX(-0.85, 0.45, -0.10, u, 0.05, 0.95);
      p.expr = "sedih"; p.headPitch = 0.18; H.update(p, t);
      const point = seg(u, 0.18, 0.32);
      C.warga1.update({ x: -0.80, z: -1.55, ry: 0.35, ...STAND, expr: "tawa", headRoll: Math.sin(t * 5) * 0.08 * point,
        handR: keyV(u, [[0, [0.4, 0.74, 0.06]], [0.3, [0.52, 1.18, 0.34]], [0.8, [0.52, 1.14, 0.34]], [1, [0.4, 0.74, 0.06]]]),
        handL: [-0.42, 0.80, 0.02] }, t);
      C.ibu.update({ x: 0.68, z: -1.25, ry: -0.3, ...STAND, expr: "marah",
        headYaw: Math.sin(t * 4.2) * 0.35 * seg(u, 0.4, 0.55),
        handL: [-0.30, 0.86, 0.22], handR: [0.30, 0.86, 0.22] }, t);
      return lerp(-0.3, 0.2, seg(u, 0.05, 0.95));
    }
    case 3: { // mengubur orang tak dikenal diejek: usung keranda melintas makam, warga menunjuk
      const cx = lerp(-0.22, 0.24, seg(u, 0.08, 0.92));
      const ph = seg(u, 0.08, 0.92) * 6.5;
      H.update({ ...walkPose(cx + 0.72, -0.35, Math.PI / 2, ph, 0.28, carryHands), expr: "netral" }, t);
      R.update({ ...walkPose(cx - 0.72, -0.35, Math.PI / 2, ph + 0.4, 0.28, carryHands), expr: "netral" }, t);
      setProp(pr.keranda, cx, 0.88 + Math.abs(Math.sin(ph)) * 0.03, -0.35);
      C.warga2.update({ x: 0.72, z: -1.5, ry: -0.5, ...STAND, expr: "marah",
        handR: keyV(u, [[0, [0.4, 0.74, 0.06]], [0.45, [0.5, 1.15, 0.3]], [1, [0.5, 1.12, 0.3]]]) }, t);
      return cx * 0.55;
    }
    case 4: { // anak jalanan Malioboro: muda jalan -> duduk karton
      const go = seg(u, 0.05, 0.55), sitK = seg(u, 0.58, 0.78);
      const x = lerp(-0.95, 0.15, go);
      if (u < 0.58) HM.update({ ...walkPose(x, -0.5, Math.PI / 2, go * 6, 0.32), expr: "netral" }, t);
      else HM.update({ x: 0.15, z: -0.5, ry: lerp(Math.PI / 2, 0.15, sitK), hipY: lerp(0.72, 0.30, sitK),
        lean: lerp(0.05, 0.28, sitK), expr: "sedih", headPitch: 0.3 * sitK,
        footL: [-0.2, 0.045, lerp(0.02, 0.55, sitK)], footR: [0.2, 0.045, lerp(0.02, 0.5, sitK)],
        handL: [-0.36, lerp(0.74, 0.34, sitK), 0.3], handR: [0.36, lerp(0.74, 0.34, sitK), 0.3] }, t);
      setProp(pr.karton, 0.15, 0.075, -0.55, 0.1);
      C.warga2.update({ ...walkX(0.95, -0.55, -1.7, u, 0.1, 0.95), expr: "netral" }, t);
      return lerp(-0.3, 0.1, go);
    }
    case 5: { // dikejar razia lalu terjaring
      const runK = seg(u, 0.08, 0.62), caught = seg(u, 0.62, 0.74);
      const x = lerp(-0.95, 0.42, runK);
      const p = u < 0.62
        ? walkPose(x, -0.45, Math.PI / 2, runK * 11, 0.46,
            { handL: [-0.36, 0.95, Math.sin(runK * 11) * 0.3], handR: [0.36, 0.95, -Math.sin(runK * 11) * 0.3] })
        : { x: 0.42, z: -0.45, ry: lerp(Math.PI / 2, 0.5, caught), hipY: 0.70, lean: lerp(0.25, 0.12, caught),
            footL: [-0.18, 0.045, 0.22], footR: [0.18, 0.045, -0.14],
            handL: [-0.42, 1.25, 0.25], handR: [0.42, 1.25, 0.25] } as Pose;
      p.expr = u < 0.62 ? "kaget" : "sedih"; HM.update(p, t);
      const px = lerp(-1.25, 0.02, seg(u, 0.14, 0.68));
      const pp = u < 0.68
        ? walkPose(px, -1.05, Math.PI / 2, seg(u, 0.14, 0.68) * 11, 0.46,
            { handL: [-0.36, 0.95, -Math.sin(seg(u, 0.14, 0.68) * 11) * 0.3], handR: [0.36, 0.98, 0.42] })
        : { x: 0.02, z: -0.75, ry: 1.1, ...STAND, lean: 0.12,
            handR: [0.30, 1.12, 0.48], handL: [-0.4, 0.74, 0.06] } as Pose; // tangan menangkap bahu
      pp.expr = "marah"; C.petugas.update(pp, t);
      return lerp(-0.35, 0.2, runK);
    }
    case 6: { // tidur tanpa rumah di emperan, orang lewat tak peduli
      const lie = seg(u, 0.06, 0.3);
      HM.update({ x: -0.25, z: -0.75, ry: 0.35, lie, hipY: 0.30, expr: u > 0.3 ? "tidur" : "sedih",
        footL: [-0.16, 0.045, 0.5], footR: [0.16, 0.045, 0.45],
        handL: [-0.34, 0.4, 0.25], handR: [0.3, 0.42, 0.3] }, t);
      setProp(pr.karton, -0.25, 0.075, -0.85, 0.35 + Math.PI / 2);
      setProp(pr.selimut, -0.22, 0.24, -0.42, 0.35 + Math.PI / 2, u > 0.25); pr.selimut.scale.set(0.85, 0.8, 1.15);
      pr.selimut.rotation.x = -0.12;
      C.warga1.update({ ...walkX(1.0, -0.9, -1.75, u, 0.25, 0.98), expr: "netral", headYaw: -0.5 }, t);
      return -0.1;
    }
    case 7: { // mendirikan Hafara: papan diangkat lalu dipaku
      const lift = seg(u, 0.15, 0.45);
      setProp(pr.board, 0.24, lerp(-0.55, 0.12, lift), -1.45, 0.06); pr.board.scale.setScalar(1.08);
      pr.board.rotation.x = lerp(-0.5, 0, lift);
      const hammerK = u > 0.55 ? Math.abs(Math.sin((u - 0.55) * 28)) : 0;
      H.update({ x: -0.76, z: -0.55, ry: 0.7, ...STAND, lean: 0.12, expr: "senyum",
        handL: keyV(u, [[0, [-0.4, 0.74, 0.06]], [0.3, [-0.3, 1.25, 0.35]], [1, [-0.3, 1.2, 0.35]]]),
        handR: u < 0.5 ? [0.3, 1.25, 0.35] : [0.42, 1.30 - hammerK * 0.22, 0.38] }, t);
      const hw = H.handWorld("R");
      setProp(pr.hammer, hw.x, hw.y + 0.08, hw.z, 0.7, u > 0.45);
      pr.hammer.rotation.z = -0.6 - hammerK * 0.7;
      R.update({ x: 0.78, z: -0.6, ry: -0.7, ...STAND, expr: "senyum",
        handL: keyV(u, [[0, [-0.4, 0.74, 0.06]], [0.3, [-0.32, 1.2, 0.35]], [0.6, [-0.32, 1.15, 0.35]], [1, [-0.4, 0.9, 0.2]]]),
        handR: [0.4, 0.85, 0.15] }, t);
      return 0;
    }
    case 8: { // rumah singgah: sambut anak masuk, duduk makan
      const anakIn = seg(u, 0.1, 0.5), sitK = seg(u, 0.55, 0.72);
      H.update({ x: -0.55, z: -0.7, ry: 0.55, ...STAND, expr: "senyum",
        handR: keyV(u, [[0, [0.4, 0.74, 0.06]], [0.25, [0.55, 1.0, 0.3]], [0.6, [0.45, 0.85, 0.35]], [1, [0.4, 0.8, 0.2]]]),
        handL: [-0.4, 0.8, 0.15] }, t);
      if (u < 0.55) C.anak.update({ ...walkPose(lerp(1.0, 0.35, anakIn), -0.55, -Math.PI / 2, anakIn * 7, 0.34), expr: "sedih" }, t);
      else C.anak.update({ x: 0.35, z: -0.55, ry: lerp(-Math.PI / 2, -0.2, sitK), hipY: lerp(0.72, 0.34, sitK),
        lean: 0.22, expr: "senyum", footL: [-0.18, 0.045, 0.45], footR: [0.18, 0.045, 0.45],
        handL: [-0.3, 0.55, 0.35], handR: keyV(u, [[0.55, [0.3, 0.55, 0.35]], [0.8, [0.18, 0.85, 0.3]], [1, [0.3, 0.55, 0.35]]]) }, t);
      setProp(pr.piring, 0.35, 0.30, -0.12, 0, u > 0.6);
      C.lansia.update({ ...walkX(-0.85, 0.80, -2.35, u, 0.3, 0.95), expr: "netral", lean: 0.22 }, t);
      return 0;
    }
    case 9: { // telepon datang, jenazah di emperan toko: Habib tiba, angkat keranda
      const arrive = seg(u, 0.15, 0.5), lift = seg(u, 0.62, 0.85);
      const p = u < 0.5 ? walkX(-0.9, -0.52, -0.4, u, 0.15, 0.5) :
        { x: -0.52, z: -0.4, ry: lerp(Math.PI / 2, 0.9, seg(u, 0.5, 0.62)), hipY: lerp(0.72, 0.52, seg(u, 0.5, 0.65)) + lift * 0.2,
          lean: lerp(0.05, 0.55, seg(u, 0.5, 0.65)) * (1 - lift * 0.7), expr: "sedih",
          footL: [-0.18, 0.045, 0.15], footR: [0.18, 0.045, -0.1],
          handL: [-0.22, lerp(0.74, 0.42, seg(u, 0.5, 0.65)) + lift * 0.38, 0.38],
          handR: [0.22, lerp(0.74, 0.42, seg(u, 0.5, 0.65)) + lift * 0.38, 0.38] } as Pose;
      p.expr = "sedih"; H.update(p, t);
      R.update({ x: 0.58, z: -0.45, ry: -0.9, hipY: lerp(0.72, 0.52, seg(u, 0.5, 0.65)) + lift * 0.2,
        lean: lerp(0.05, 0.55, seg(u, 0.5, 0.65)) * (1 - lift * 0.7), expr: "sedih",
        handL: [-0.22, lerp(0.74, 0.42, seg(u, 0.5, 0.65)) + lift * 0.38, 0.38],
        handR: [0.22, lerp(0.74, 0.42, seg(u, 0.5, 0.65)) + lift * 0.38, 0.38] }, t);
      setProp(pr.keranda, 0.02, lerp(0.48, 0.88, lift), -0.42, 0.04);
      void arrive;
      return 0;
    }
    case 10: { // pinggir kali: usung keranda melintas
      const cx = lerp(-0.22, 0.24, seg(u, 0.06, 0.94));
      const ph = seg(u, 0.06, 0.94) * 7;
      H.update({ ...walkPose(cx + 0.72, -0.5, Math.PI / 2, ph, 0.28, carryHands), expr: "sedih" }, t);
      R.update({ ...walkPose(cx - 0.72, -0.5, Math.PI / 2, ph + 0.4, 0.28, carryHands), expr: "sedih" }, t);
      setProp(pr.keranda, cx, 0.88 + Math.abs(Math.sin(ph)) * 0.03, -0.5);
      return cx * 0.5;
    }
    case 11: { // orang menjauh, Habib datang membawa ambulans, keranda dimuat
      const ambIn = seg(u, 0.12, 0.48), load = seg(u, 0.62, 0.92);
      const ambX = lerp(2.8, 0.42, ambIn);
      setProp(pr.ambulance, ambX, 0, -2.25, 0.26);
      pr.ambulance.scale.setScalar(0.90);
      const rot = pr.ambulance.userData.rotator as THREE.Mesh;
      (rot.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.6 + Math.abs(Math.sin(t * 9)) * 1.8;
      C.warga1.update({ ...walkX(-0.35, -0.92, -1.05, u, 0.05, 0.4), expr: "kaget", headYaw: 0.6 }, t);
      C.warga2.update({ ...walkX(0.15, 0.95, -0.95, u, 0.08, 0.45), expr: "kaget" }, t);
      const hx = lerp(-0.62, -0.95, load);
      H.update({ x: hx, z: -0.55, ry: 0.9, hipY: 0.72, lean: 0.18 * load, expr: "netral",
        handL: [-0.2, lerp(0.74, 0.95, load), 0.38], handR: [0.2, lerp(0.74, 0.95, load), 0.38] }, t);
      R.update({ x: lerp(0.62, 0.35, load), z: -0.6, ry: -0.9, hipY: 0.72, lean: 0.18 * load, expr: "netral",
        handL: [-0.2, lerp(0.74, 0.95, load), 0.38], handR: [0.2, lerp(0.74, 0.95, load), 0.38] }, t);
      setProp(pr.keranda, lerp(0, -0.35, load), lerp(0.62, 0.82, load), lerp(-0.58, -1.55, load), lerp(0, 0.30, load));
      return 0;
    }
    case 12: { // dimandikan hati-hati: gayung celup ember -> siram kain hijau kena target
      setProp(pr.keranda, 0.18, 0.52, -0.75, 0.10);
      setProp(pr.ember, -0.78, 0, -0.15);
      const cyc = (u * 2) % 1; // dua siraman
      const dip = seg(cyc, 0.05, 0.3) * (1 - seg(cyc, 0.38, 0.55));
      const pour = seg(cyc, 0.55, 0.68) * (1 - seg(cyc, 0.88, 1));
      const handR = keyV(cyc, [[0, [0.34, 0.95, 0.3]], [0.18, [0.05, 0.55, 0.42]], [0.42, [0.05, 0.55, 0.42]],
        [0.62, [0.42, 1.22, 0.38]], [0.9, [0.42, 1.18, 0.38]], [1, [0.34, 0.95, 0.3]]]);
      H.update({ x: -0.48, z: -0.35, ry: 0.55, hipY: 0.70, lean: 0.22 + dip * 0.3, expr: "doa", headPitch: 0.3,
        handR, handL: [-0.28, 0.72, 0.36] }, t);
      const hw = H.handWorld("R");
      setProp(pr.gayung, hw.x + 0.06, hw.y + 0.02, hw.z + 0.04, 0.5);
      pr.gayung.rotation.z = -pour * 1.9;
      const lip = new THREE.Vector3(hw.x + 0.14, hw.y + 0.05, hw.z + 0.06);
      const target = new THREE.Vector3(0.18, 0.82, -0.72);
      pr.stream.visible = pour > 0.25;
      if (pr.stream.visible) tubeBetween(pr.stream, lip, target);
      pr.splash.visible = pour > 0.25;
      setProp(pr.splash, target.x, target.y + 0.02, target.z, 0, pour > 0.25);
      const cloth = pr.keranda.userData.cloth as THREE.Mesh;
      (cloth.material as THREE.MeshStandardMaterial).color.set(u > 0.5 ? "#14532d" : "#1e6b3a");
      R.update({ x: 0.78, z: -0.5, ry: -0.6, ...STAND, lean: 0.15, expr: "doa", headPitch: 0.35,
        handL: [-0.2, 0.8, 0.35], handR: [0.2, 0.8, 0.35] }, t);
      return -0.05;
    }
    case 13: { // disalatkan berdua: berdiri -> rukuk -> sujud -> duduk
      setProp(pr.keranda, 0, 0.50, -1.25, 0.03);
      const rukuk = seg(u, 0.30, 0.45) * (1 - seg(u, 0.55, 0.66));
      const sujud = seg(u, 0.62, 0.76) * (1 - seg(u, 0.88, 0.98));
      const pray = (x: number): Pose => ({
        x, z: -0.35, ry: 0.12, expr: "doa",
        hipY: 0.72 - sujud * 0.24,
        lean: rukuk * 1.12 + sujud * 1.52 + seg(u, 0.02, 0.30) * 0.07 * (1 - rukuk) * (1 - sujud),
        headPitch: -rukuk * 0.5 - sujud * 0.4 + seg(u, 0.02, 0.30) * 0.16 * (1 - rukuk) * (1 - sujud),
        handL: keyV(Math.max(rukuk, sujud), [[0, [-0.14, 0.88 + seg(u, 0.02, 0.30) * 0.20, 0.30]], [0.5, [-0.24, 0.62, 0.34]], [1, [-0.30, 0.14, 0.62]]]),
        handR: keyV(Math.max(rukuk, sujud), [[0, [0.14, 0.88 + seg(u, 0.02, 0.30) * 0.20, 0.30]], [0.5, [0.24, 0.62, 0.34]], [1, [0.30, 0.14, 0.62]]]),
        footL: [-0.16, 0.045, -sujud * 0.38], footR: [0.16, 0.045, -sujud * 0.38],
      });
      H.update(pray(-0.42), t); R.update(pray(0.42), t);
      return 0;
    }
    case 14: { // gali -> keranda turun tali -> timbun
      const dig = seg(u, 0.05, 0.38), lower = seg(u, 0.45, 0.70), fill = seg(u, 0.74, 0.98);
      setProp(pr.hole, 0.30, 0.02, -0.85);
      pr.hole.visible = dig > 0.15;
      pr.hole.scale.set(0.85, 1.7, 1).multiplyScalar(0.4 + dig * 0.6);
      setProp(pr.mound, 0.95, -0.10 + dig * 0.10 - fill * 0.16, -0.95);
      pr.mound.scale.set(1, 0.55, 1).multiplyScalar(0.3 + dig * 0.9 - fill * 0.5);
      const swing = u < 0.4 ? Math.sin(u * 44) : u > 0.74 ? Math.sin((u - 0.74) * 52) : 0;
      const digging = u < 0.4 || u > 0.74;
      H.update({ x: -0.38, z: -0.55, ry: 0.85, hipY: 0.70, lean: digging ? 0.42 + swing * 0.16 : 0.18,
        expr: "netral", headPitch: 0.3,
        handL: digging ? [-0.18, 0.95 + swing * 0.18, 0.42] : [-0.2, 0.85, 0.4],
        handR: digging ? [0.16, 0.72 + swing * 0.26, 0.48] : [0.2, 0.85, 0.4] }, t);
      const hw = H.handWorld("R");
      setProp(pr.cangkul, hw.x + 0.12, hw.y - 0.25, hw.z + 0.10, 0.85, digging);
      pr.cangkul.rotation.x = 0.7 + swing * 0.45;
      // tanah beterbangan saat menggali/menimbun
      pr.clods.visible = digging;
      if (digging) pr.clodMeshes.forEach((c, i) => {
        const ph = ((t * 1.6 + i * 0.17) % 1);
        c.position.set(0.30 + ph * 0.6, 0.15 + Math.sin(ph * Math.PI) * 0.55, -0.85 + (i % 3 - 1) * 0.12);
      });
      const ky = lerp(0.85, 0.12, lower);
      setProp(pr.keranda, lerp(-0.15, 0.30, seg(u, 0.4, 0.5)), ky, lerp(-1.5, -0.85, seg(u, 0.4, 0.5)), 0.05, u > 0.38);
      pr.ropeL.visible = pr.ropeR.visible = u > 0.42 && u < 0.74;
      if (pr.ropeL.visible) {
        tubeBetween(pr.ropeL, new THREE.Vector3(-0.15, 0.95, -0.6), new THREE.Vector3(0.30 - 0.55, ky + 0.1, -0.85));
        tubeBetween(pr.ropeR, new THREE.Vector3(0.80, 0.95, -0.65), new THREE.Vector3(0.30 + 0.55, ky + 0.1, -0.85));
      }
      R.update({ x: 0.82, z: -0.6, ry: -0.85, hipY: 0.70, lean: u > 0.42 && u < 0.74 ? 0.35 : 0.15, expr: "doa", headPitch: 0.3,
        handL: [-0.2, 0.9, 0.4], handR: [0.2, 0.9, 0.4] }, t);
      if (fill > 0.5) setProp(pr.mound, 0.30, -0.28 + fill * 0.10, -0.85); // gundukan di atas makam
      return 0.05;
    }
    case 15: { // hanya berdua tabur bunga, lalu pergi berlawanan
      setProp(pr.nisanProp, 0, 0, -1.15, 0.08);
      setProp(pr.mound, 0, -0.16, -0.55); pr.mound.scale.set(0.8, 0.42, 1.5);
      const tabur = seg(u, 0.15, 0.55), leave = seg(u, 0.68, 1);
      const scatter = (cx: number, dir: number) => {
        pr.petals.visible = tabur > 0 && tabur < 1;
        pr.petalMeshes.forEach((p, i) => {
          const ph = ((u * 2.2 + i * 0.045) % 1);
          p.position.set(cx + dir * ph * 0.35 + Math.sin(i * 3.1) * 0.08, 1.05 - ph * 0.85, -0.75 - ph * 0.3);
        });
      };
      scatter(-0.3, 1);
      if (u < 0.68) {
        H.update({ x: -0.45, z: -0.45, ry: 0.4, ...STAND, lean: 0.28, expr: "doa", headPitch: 0.35,
          handR: [0.3 + Math.sin(t * 3.4) * 0.27, 1.02 + Math.cos(t * 3.4) * 0.08, 0.44], handL: [-0.25, 0.78, 0.3] }, t);
        R.update({ x: 0.48, z: -0.5, ry: -0.4, ...STAND, lean: 0.28, expr: "doa", headPitch: 0.35,
          handL: [-0.3 - Math.sin(t * 3.4 + 1) * 0.27, 1.02 + Math.cos(t * 3.4 + 1) * 0.08, 0.44], handR: [0.25, 0.78, 0.3] }, t);
      } else {
        H.update({ ...walkX(-0.45, -1.05, -0.3, u, 0.68, 1), expr: "sedih", headPitch: 0.25 }, t);
        R.update({ ...walkX(0.48, 1.05, -0.35, u, 0.68, 1), expr: "sedih", headPitch: 0.25 }, t);
      }
      void leave;
      return 0;
    }
    case 16: { // nisan polos dirawat: sapu daun, tumpukan berpindah
      setProp(pr.nisanProp, 0.42, 0, -1.05, -0.06);
      setProp(pr.mound, 0.42, -0.16, -0.48); pr.mound.scale.set(0.8, 0.42, 1.5);
      const sweep = Math.sin(t * 2.6);
      H.update({ x: -0.35, z: -0.4, ry: 0.55, hipY: 0.70, lean: 0.34, expr: "senyum", headPitch: 0.3,
        handL: [-0.16 + sweep * 0.14, 0.92, 0.40], handR: [0.18 + sweep * 0.20, 0.68, 0.46] }, t);
      const hw = H.handWorld("R");
      setProp(pr.sapu, hw.x + sweep * 0.08, hw.y - 0.42, hw.z + 0.14, 0.55);
      pr.sapu.rotation.x = 0.62; pr.sapu.rotation.z = sweep * 0.30;
      setProp(pr.leafPile, lerp(-0.15, 0.72, seg(u, 0.2, 0.9)), 0, -0.12);
      pr.leafPile.scale.setScalar(0.6 + seg(u, 0.2, 0.9) * 0.7);
      return 0.05;
    }
    case 17: { // kabar menyebar berantai A->B->C kaget
      const ab = seg(u, 0.12, 0.3), bc = seg(u, 0.48, 0.66);
      C.warga1.update({ x: -0.68, z: -0.6, ry: 0.85, ...STAND, lean: 0.18 * ab, expr: "kaget",
        handR: keyV(u, [[0, [0.4, 0.74, 0.06]], [0.2, [0.22, 1.32, 0.3]], [0.45, [0.22, 1.32, 0.3]], [0.6, [0.4, 0.8, 0.15]]]),
        headYaw: 0.3 * ab }, t);
      C.ibu.update({ x: -0.05, z: -0.75, ry: lerp(-0.45, 0.45, bc), ...STAND, expr: bc > 0.2 ? "kaget" : "netral",
        lean: 0.15 * bc, headYaw: lerp(-0.35, 0.35, bc),
        handL: keyV(u, [[0, [-0.4, 0.74, 0.06]], [0.35, [-0.2, 1.3, 0.28]], [0.55, [-0.22, 1.32, 0.3]], [0.8, [-0.4, 0.8, 0.15]]]),
        handR: [0.4, 0.8, 0.12] }, t);
      C.warga2.update({ x: 0.62, z: -0.65, ry: -0.8, ...STAND, expr: bc > 0.55 ? "kaget" : "netral",
        handL: keyV(u, [[0.6, [-0.4, 0.74, 0.06]], [0.78, [-0.30, 1.34, 0.26]]]),
        handR: keyV(u, [[0.6, [0.4, 0.74, 0.06]], [0.78, [0.30, 1.34, 0.26]]]),
        headRoll: bc > 0.55 ? Math.sin(t * 6) * 0.07 : 0 }, t);
      return 0;
    }
    case 18: { // untuk apa repot: usung keranda, tetangga geleng + angkat bahu
      const cx = lerp(-0.22, 0.24, seg(u, 0.06, 0.94));
      const ph = seg(u, 0.06, 0.94) * 7;
      H.update({ ...walkPose(cx + 0.72, -0.45, Math.PI / 2, ph, 0.28, carryHands), expr: "netral" }, t);
      R.update({ ...walkPose(cx - 0.72, -0.45, Math.PI / 2, ph + 0.4, 0.28, carryHands), expr: "netral" }, t);
      setProp(pr.keranda, cx, 0.88 + Math.abs(Math.sin(ph)) * 0.03, -0.45);
      C.warga1.update({ x: 0.7, z: -1.55, ry: -0.45, ...STAND, expr: "marah",
        headYaw: Math.sin(t * 4.5) * 0.38,
        handL: [-0.5, 1.02, 0.2], handR: [0.5, 1.02, 0.2] }, t);
      return cx * 0.5;
    }
    case 19: { // yang hidup ditampung: sajikan piring ke penghuni duduk
      const serve = seg(u, 0.15, 0.5);
      const p = u < 0.5 ? walkPose(lerp(-0.95, -0.42, serve), -0.45, Math.PI / 2, serve * 5, 0.28,
          { handL: [-0.2, 0.92, 0.42], handR: [0.2, 0.92, 0.42] })
        : { x: -0.42, z: -0.45, ry: 0.85, hipY: 0.70, lean: 0.30 * seg(u, 0.5, 0.65) * (1 - seg(u, 0.8, 0.95)),
            handL: [-0.2, lerp(0.92, 0.72, seg(u, 0.5, 0.65)), 0.45],
            handR: [0.2, lerp(0.92, 0.72, seg(u, 0.5, 0.65)), 0.45] } as Pose;
      p.expr = "senyum"; H.update(p, t);
      const hw = H.handWorld("L");
      if (u < 0.68) setProp(pr.piring, hw.x + 0.12, hw.y + 0.02, hw.z + 0.05);
      else setProp(pr.piring, 0.30, 0.52, -0.42);
      C.penghuniA.update({ ...sitPose(0.42, -0.75, -0.5, 0.46), expr: u > 0.68 ? "senyum" : "netral",
        handR: keyV(u, [[0.68, [0.3, 0.64, 0.3]], [0.85, [0.16, 0.92, 0.32]], [1, [0.3, 0.64, 0.3]]]) }, t);
      setProp(pr.kursi, 0.42, 0, -0.82, -0.5);
      C.anak.update({ ...sitPose(-0.88, -1.55, 0.3, 0.40), expr: "senyum" }, t);
      return 0;
    }
    case 20: { // anak, lansia, ODGJ dirawat: relawan melayani tiga penghuni
      const serve = seg(u, 0.1, 0.85);
      R.update({ ...walkPose(lerp(-0.75, 0.55, serve), -0.25, Math.PI / 2, serve * 7, 0.26,
        { handL: [-0.2, 0.9, 0.4], handR: [0.2, 0.9, 0.4] }), expr: "senyum" }, t);
      const hw = R.handWorld("L");
      setProp(pr.piring, hw.x + 0.1, hw.y + 0.02, hw.z + 0.04);
      C.anak.update({ ...sitPose(-0.72, -1.15, 0.25, 0.52), expr: "senyum",
        handR: keyV(u, [[0.2, [0.3, 0.7, 0.3]], [0.35, [0.15, 0.95, 0.3]], [0.5, [0.3, 0.7, 0.3]]]) }, t);
      C.lansia.update({ ...sitPose(-0.05, -1.3, 0.05, 0.52), expr: "senyum", lean: 0.24 }, t);
      C.penghuniB.update({ ...sitPose(0.68, -1.2, -0.25, 0.52), expr: "netral",
        handL: keyV(u, [[0.7, [-0.3, 0.7, 0.3]], [0.85, [-0.15, 0.95, 0.3]], [1, [-0.3, 0.7, 0.3]]]) }, t);
      H.update({ x: 0.80, z: -0.30, ry: -0.6, ...STAND, expr: "senyum",
        handL: [-0.35, 0.85, 0.25], handR: [0.35, 0.85, 0.25] }, t);
      return 0;
    }
    case 21: { // diberi makan, tempat tidur, pendampingan: suapi -> selimut -> dampingi
      const phase = u < 0.42 ? 0 : u < 0.72 ? 1 : 2;
      C.lansia.update({ ...sitPose(0.38, -0.85, -0.35, 0.52), expr: "senyum", lean: 0.26, headPitch: 0.15 }, t);
      const spoonK = phase === 0 ? (Math.sin(u * 26) * 0.5 + 0.5) : 0;
      H.update({ x: -0.42, z: -0.5, ry: 0.8, hipY: 0.68, lean: 0.24, expr: "senyum",
        handL: [-0.2, 0.88, 0.42],
        handR: phase === 0 ? [0.24, 0.98 + spoonK * 0.16, 0.42 + spoonK * 0.22]
          : phase === 1 ? [0.3, lerp(1.05, 0.72, seg(u, 0.45, 0.68)), 0.45]
          : [0.34, 0.95, 0.38] }, t);
      const hwL = H.handWorld("L"), hwR = H.handWorld("R");
      setProp(pr.piring, hwL.x + 0.1, hwL.y + 0.02, hwL.z + 0.04, 0, phase === 0);
      setProp(pr.sendok, hwR.x, hwR.y + 0.06, hwR.z + 0.04, 0.8, phase === 0);
      pr.sendok.rotation.x = -0.7;
      if (phase >= 1) {
        const sk = seg(u, 0.45, 0.68);
        setProp(pr.selimut, lerp(-0.1, 0.38, sk), lerp(1.0, 0.66, sk), lerp(-0.35, -0.62, sk), -0.35);
        pr.selimut.rotation.x = -0.5; pr.selimut.scale.set(0.78, 0.75, 1.1);
      }
      return 0;
    }
    case 22: { // Satyalencana: medali berpindah pejabat -> dada Habib
      const give = seg(u, 0.3, 0.62);
      C.pejabat.update({ x: -0.52, z: -0.55, ry: 0.75, ...STAND, expr: "senyum",
        handR: keyV(u, [[0, [0.4, 0.74, 0.06]], [0.3, [0.42, 1.15, 0.42]], [0.62, [0.48, 1.22, 0.5]], [0.8, [0.4, 0.85, 0.2]]]),
        handL: [-0.4, 0.8, 0.12] }, t);
      H.update({ x: 0.48, z: -0.6, ry: -0.7, ...STAND, expr: give > 0.7 ? "senyum" : "kaget",
        headPitch: 0.22 * give,
        handL: [-0.28, 0.82, 0.3], handR: [0.28, 0.82, 0.3] }, t);
      const from = C.pejabat.handWorld("R"); from.y += 0.02;
      const to = new THREE.Vector3(0.48 - Math.sin(0.7) * -0.30, 1.22, -0.6 + 0.30);
      const mp = from.lerp(to, give);
      setProp(pr.medali, mp.x, mp.y - 0.05, mp.z, -0.7);
      C.ibu.update({ x: 0.80, z: -1.45, ry: -0.4, ...STAND, expr: "senyum",
        handL: [-0.3, 1.0 + Math.abs(Math.sin(t * 7)) * 0.08, 0.32],
        handR: [0.3, 1.0 + Math.abs(Math.cos(t * 7)) * 0.08, 0.32] }, t); // tepuk tangan
      R.update({ x: -0.85, z: -1.5, ry: 0.4, ...STAND, expr: "senyum",
        handL: [-0.3, 1.0 + Math.abs(Math.cos(t * 7)) * 0.08, 0.32],
        handR: [0.3, 1.0 + Math.abs(Math.sin(t * 7)) * 0.08, 0.32] }, t);
      return 0;
    }
    case 23: case 24: { // 70 -> 94 penghuni: barisan terisi progresif, Habib menghitung menunjuk
      const fill = seg(u, 0.1, 0.9);
      const rows: [Char, number, number][] = [
        [C.penghuniA, -0.85, -1.15], [C.penghuniB, -0.42, -1.25], [C.lansia, 0.02, -1.15],
        [C.ibu, 0.46, -1.25], [C.warga2, 0.88, -1.15],
        [C.anak, -0.62, -2.05], [C.warga1, -0.18, -2.15], [R, 0.28, -2.05], [C.petugas, 0.72, -2.15],
      ];
      rows.forEach(([c, x, z], i) => {
        const on = fill * rows.length > i;
        const pop = clamp01(fill * rows.length - i);
        c.update({ ...sitPose(x, z, (i % 3 - 1) * 0.18, 0.44), visible: on, scale: 0.55 + pop * 0.45,
          expr: i % 2 ? "senyum" : "netral", lean: c === C.lansia ? 0.26 : 0.12,
          handR: [0.3, 0.62 + Math.abs(Math.sin(t * 2 + i)) * 0.05, 0.32] }, t);
      });
      const countX = lerp(-0.8, 0.85, fill);
      H.update({ x: lerp(-0.7, 0.6, fill), z: -0.3, ry: lerp(0.5, -0.2, fill), ...STAND, expr: "senyum",
        handR: [0.48, 1.18, 0.35], handL: [-0.35, 0.85, 0.2], headYaw: (countX - lerp(-0.7, 0.6, fill)) * 0.4 }, t);
      
      return 0;
    }
    case 25: { // ratusan didampingi di luar: antar bantuan ke rumah warga, serah terima
      const go = seg(u, 0.08, 0.55), give = seg(u, 0.6, 0.8);
      const p = u < 0.55
        ? walkPose(lerp(-0.95, 0.05, go), -0.45, Math.PI / 2, go * 6.5, 0.28,
            { handL: [-0.22, 0.82, 0.4], handR: [0.22, 0.82, 0.4] })
        : { x: 0.05, z: -0.45, ry: lerp(Math.PI / 2, 0.8, give), hipY: 0.70, lean: 0.2 * give,
            handL: [-0.22, lerp(0.82, 0.95, give), lerp(0.4, 0.52, give)],
            handR: [0.22, lerp(0.82, 0.95, give), lerp(0.4, 0.52, give)] } as Pose;
      p.expr = "senyum"; H.update(p, t);
      const hw = H.handWorld("L");
      setProp(pr.basket, u < 0.8 ? hw.x + 0.14 : 0.62, u < 0.8 ? hw.y - 0.12 : 0.82, u < 0.8 ? hw.z + 0.05 : -0.72);
      C.ibu.update({ x: 0.68, z: -0.85, ry: -0.8, ...STAND, expr: give > 0.4 ? "senyum" : "netral",
        handL: [-0.24, lerp(0.74, 0.92, give), lerp(0.1, 0.45, give)],
        handR: [0.24, lerp(0.74, 0.92, give), lerp(0.1, 0.45, give)] }, t);
      C.anak.update({ x: 0.95, z: -1.5, ry: -0.5, ...STAND, expr: "senyum" }, t);
      return lerp(-0.3, 0.2, go);
    }
    case 26: { // dulu diburu razia Malioboro (flashback golden)
      const runK = seg(u, 0.06, 0.9);
      const x = lerp(-1.0, 0.85, runK);
      HM.update({ ...walkPose(x, -0.5, Math.PI / 2, runK * 13, 0.46,
        { handL: [-0.36, 0.95, Math.sin(runK * 13) * 0.3], handR: [0.36, 0.95, -Math.sin(runK * 13) * 0.3] }),
        lean: 0.28, expr: "kaget", headYaw: -0.55 }, t);
      const px = lerp(-1.35, 0.35, seg(u, 0.12, 0.95));
      C.petugas.update({ ...walkPose(px, -0.85, Math.PI / 2, seg(u, 0.12, 0.95) * 13, 0.46,
        { handL: [-0.36, 0.95, -Math.sin(seg(u, 0.12, 0.95) * 13) * 0.3], handR: [0.38, 1.05, 0.45] }),
        lean: 0.28, expr: "marah" }, t);
      setProp(pr.tas, x - 0.15, 0.95 + Math.abs(Math.sin(runK * 13)) * 0.06, -0.72, 0.4);
      return lerp(-0.35, 0.35, runK);
    }
    case 27: { // sekarang berburu kabar: motor TEGAK jalan lurus, berhenti, turun
      const ride = seg(u, 0.08, 0.62), stop = seg(u, 0.62, 0.78), off = seg(u, 0.8, 0.95);
      const mx = lerp(-1.15, 0.25, ride);
      setProp(pr.motor, mx, 0, -0.55, 0); // tegak, jalan lurus: lean 0
      if (u < 0.8) {
        H.update({ x: mx - 0.12, y: 0.42, z: -0.55, ry: Math.PI / 2, hipY: 0.52, lean: 0.16, expr: "netral",
          footL: [-0.30, lerp(0.10, 0.045, stop), 0.28], footR: [0.30, lerp(0.10, 0.045, stop), 0.28],
          handL: [-0.30, 0.62, 0.52], handR: [0.30, 0.62, 0.52] }, t);
      } else {
        H.update({ x: lerp(0.13, 0.62, off), z: lerp(-0.55, -0.3, off), ry: lerp(Math.PI / 2, 0.6, off),
          hipY: lerp(0.94, 0.72, off), lean: 0.1, expr: "senyum",
          footL: [-0.16, 0.045, 0.1], footR: [0.16, 0.045, -0.05],
          handL: [-0.35, 0.85, 0.3], handR: [0.4, 0.8, 0.2] }, t);
      }
      C.warga2.update({ x: 0.92, z: -1.15, ry: -0.6, ...STAND, expr: "netral",
        handR: keyV(u, [[0.7, [0.4, 0.74, 0.06]], [0.9, [0.5, 1.25, 0.3]]]) }, t); // melambai memberi kabar
      return lerp(-0.4, 0.25, ride);
    }
    case 28: { // bukan cari nama: datang, tabur bunga, doa di nisan
      setProp(pr.nisanProp, 0.45, 0, -1.0, -0.08);
      setProp(pr.mound, 0.45, -0.16, -0.45); pr.mound.scale.set(0.8, 0.42, 1.5);
      const come = seg(u, 0.05, 0.35), tabur = seg(u, 0.4, 0.65), doa = seg(u, 0.7, 0.85);
      if (u < 0.35) H.update({ ...walkX(-0.95, -0.25, -0.45, u, 0.05, 0.35), expr: "sedih" }, t);
      else H.update({ x: -0.25, z: -0.45, ry: 0.55, ...STAND, lean: 0.25 * (1 - doa), expr: "doa", headPitch: 0.32,
        handR: doa > 0.3 ? doaHands.handR : [0.32 + Math.sin(t * 3.6) * 0.15, 1.02, 0.44],
        handL: doa > 0.3 ? doaHands.handL : [-0.25, 0.8, 0.32] }, t);
      pr.petals.visible = tabur > 0 && tabur < 1;
      if (pr.petals.visible) pr.petalMeshes.forEach((p, i) => {
        const ph = ((u * 2.6 + i * 0.04) % 1);
        p.position.set(0.05 + ph * 0.4 + Math.sin(i * 3.3) * 0.07, 1.08 - ph * 0.8, -0.55 - ph * 0.25);
      });
      void come;
      return 0.05;
    }
    case 29: { // pernah tak dianggap: anak ulur tangan, orang lewat mengabaikan
      const reach = seg(u, 0.15, 0.4);
      HM.update({ x: -0.35, z: -0.55, ry: 0.45, hipY: lerp(0.72, 0.40, seg(u, 0.05, 0.25)), lean: 0.3,
        expr: "sedih", headPitch: lerp(0.1, 0.45, seg(u, 0.55, 0.8)),
        footL: [-0.18, 0.045, 0.45], footR: [0.18, 0.045, 0.4],
        handR: keyV(u, [[0.1, [0.3, 0.6, 0.3]], [0.4, [0.48, 0.95, 0.45]], [0.65, [0.48, 0.92, 0.45]], [0.9, [0.3, 0.55, 0.3]]]),
        handL: [-0.32, 0.5, 0.32] }, t);
      setProp(pr.karton, -0.35, 0.075, -0.65, 0.3);
      C.warga1.update({ ...walkX(1.0, -0.85, -1.55, u, 0.2, 0.95), expr: "netral", headYaw: 0.65 }, t); // buang muka
      C.ibu.update({ ...walkX(0.9, -0.2, -2.1, u, 0.45, 1), expr: "netral", headYaw: 0.5 }, t);
      void reach;
      return -0.1;
    }
    case 30: { // Hafara masih berjalan: sapu halaman, anak main bola, jemur
      const sweep = Math.sin(t * 2.8);
      R.update({ x: -0.62, z: -0.5, ry: 0.5, hipY: 0.70, lean: 0.34, expr: "senyum", headPitch: 0.3,
        handL: [-0.16 + sweep * 0.14, 0.92, 0.4], handR: [0.18 + sweep * 0.2, 0.68, 0.46] }, t);
      const hw = R.handWorld("R");
      setProp(pr.sapu, hw.x + sweep * 0.08, hw.y - 0.42, hw.z + 0.14, 0.5);
      pr.sapu.rotation.x = 0.62; pr.sapu.rotation.z = sweep * 0.3;
      setProp(pr.leafPile, lerp(-0.35, 0.15, seg(u, 0.15, 0.9)), 0, -0.05);
      const kick = seg(u, 0.45, 0.55) * (1 - seg(u, 0.6, 0.75));
      C.anak.update({ x: 0.55, z: -0.75, ry: -0.5, ...STAND, expr: "tawa",
        footR: [0.16, 0.045 + kick * 0.35, 0.02 + kick * 0.4],
        handL: [-0.42, 0.9, 0.1], handR: [0.42, 0.9, 0.1] }, t);
      const ballK = seg(u, 0.52, 0.85);
      setProp(pr.bola, lerp(0.42, -0.15, ballK), 0.17 + Math.sin(ballK * Math.PI) * 0.75, lerp(-0.35, 0.15, ballK));
      C.ibu.update({ x: 0.95, z: -2.05, ry: -0.9, ...STAND, expr: "senyum",
        handL: [-0.3, key(u, [[0.1, 0.8], [0.4, 1.45], [0.7, 1.45], [0.95, 0.85]]), 0.35],
        handR: [0.3, key(u, [[0.1, 0.8], [0.4, 1.45], [0.7, 1.45], [0.95, 0.85]]), 0.35] }, t); // jemur kain
      H.update({ x: 0.05, z: -1.55, ry: 0.15, ...STAND, expr: "senyum",
        handL: [-0.32, 0.88, 0.28], handR: [0.32, 0.88, 0.28] }, t);
      return 0;
    }
    case 31: { // puluhan masih dirawat: suapi lalu bantu lansia berdiri+jalan
      const stand = seg(u, 0.5, 0.72), walkK = seg(u, 0.75, 1);
      if (u < 0.5) {
        C.lansia.update({ ...sitPose(0.4, -0.9, -0.35, 0.52), expr: "senyum", lean: 0.26 }, t);
        const spoonK = Math.sin(u * 30) * 0.5 + 0.5;
        H.update({ x: -0.4, z: -0.55, ry: 0.8, hipY: 0.68, lean: 0.24, expr: "senyum",
          handL: [-0.2, 0.88, 0.42], handR: [0.24, 0.98 + spoonK * 0.16, 0.42 + spoonK * 0.22] }, t);
        const hwL = H.handWorld("L"), hwR = H.handWorld("R");
        setProp(pr.piring, hwL.x + 0.1, hwL.y + 0.02, hwL.z + 0.04);
        setProp(pr.sendok, hwR.x, hwR.y + 0.06, hwR.z + 0.04, 0.8);
        pr.sendok.rotation.x = -0.7;
      } else {
        const lx = lerp(0.4, -0.15, walkK), hx = lerp(-0.4, -0.72, walkK);
        const ph = walkK * 5;
        C.lansia.update({ x: lx, z: -0.7, ry: lerp(-0.35, -Math.PI / 2, stand), hipY: lerp(0.58, 0.70, stand),
          lean: 0.28, expr: "senyum",
          footL: [-0.16, 0.045 + (walkK > 0 && walkK < 1 ? Math.max(0, Math.cos(ph)) * 0.07 : 0), walkK > 0 && walkK < 1 ? Math.sin(ph) * 0.2 : 0.05],
          footR: [0.16, 0.045 + (walkK > 0 && walkK < 1 ? Math.max(0, -Math.cos(ph)) * 0.07 : 0), walkK > 0 && walkK < 1 ? -Math.sin(ph) * 0.2 : 0.05],
          handL: [-0.38, 0.92, 0.3], handR: [0.35, 0.8, 0.15] }, t); // tangan kiri ditopang Habib
        H.update({ x: hx, z: -0.55, ry: lerp(0.8, -Math.PI / 2, stand), hipY: 0.70, lean: 0.14, expr: "senyum",
          footL: [-0.16, 0.045, walkK > 0 && walkK < 1 ? Math.sin(ph + 0.3) * 0.22 : 0.02],
          footR: [0.16, 0.045, walkK > 0 && walkK < 1 ? -Math.sin(ph + 0.3) * 0.22 : 0.02],
          handR: [0.34, 0.94, 0.38], handL: [-0.38, 0.78, 0.12] }, t);
      }
      C.penghuniA.update({ ...sitPose(0.85, -1.6, -0.3, 0.52), expr: "senyum" }, t);
      return lerp(0, -0.25, walkK);
    }
    case 32: { // telepon tengah malam berikutnya: angkat, bangkit, berangkat lagi
      const rise = seg(u, 0.45, 0.62), go = seg(u, 0.66, 1);
      if (u < 0.45) {
        H.update({ ...sitPose(0.45, -1.0, -0.3, 0.52), lean: 0.2, expr: "netral", headPitch: 0.25,
          handR: keyV(u, [[0, [0.34, 0.7, 0.3]], [0.16, [0.30, 1.28, 0.22]], [0.45, [0.30, 1.28, 0.22]]]),
          handL: [-0.3, 0.68, 0.34] }, t);
      } else {
        const p = walkPose(lerp(0.45, -0.55, go), lerp(-1.0, -0.3, go), lerp(-0.3, -1.9, go), go * 5.5, 0.3,
          { handL: [-0.4, 0.74, 0.15], handR: [0.38, 0.82, 0.2] });
        p.hipY = lerp(0.58, 0.72, rise); p.expr = "senyum";
        if (u < 0.66) { p.footL = [-0.16, 0.045, 0.3]; p.footR = [0.16, 0.045, 0.3]; }
        H.update(p, t);
      }
      const hw = H.handWorld("R");
      setProp(pr.phone, hw.x, hw.y + 0.05, hw.z, -0.3); pr.phone.scale.setScalar(1.35);
      pr.phone.rotation.z = u < 0.16 ? Math.sin(t * 40) * 0.12 : 0;
      return lerp(0.2, -0.25, go);
    }
    case 33: { // pasang nisan polos + tabur + doa -> pulang, tak ada yang sendirian
      const plant = seg(u, 0.08, 0.32), tabur = seg(u, 0.38, 0.58), doa = seg(u, 0.62, 0.78), home = seg(u, 0.84, 1);
      setProp(pr.nisanProp, 0.35, lerp(0.55, 0, plant), -1.05, -0.06);
      pr.nisanProp.rotation.x = lerp(0.35, 0, plant);
      setProp(pr.mound, 0.35, -0.16, -0.5); pr.mound.scale.set(0.8, 0.42, 1.5);
      if (u < 0.84) {
        H.update({ x: -0.3, z: -0.5, ry: 0.55, hipY: lerp(0.55, 0.72, plant), lean: lerp(0.6, 0.2, plant) * (1 - doa * 0.6),
          expr: "doa", headPitch: 0.35,
          handL: doa > 0.4 ? doaHands.handL : [-0.24, lerp(0.55, 0.85, plant), 0.42],
          handR: doa > 0.4 ? doaHands.handR : u > 0.38 && u < 0.62
            ? [0.32 + Math.sin(t * 3.6) * 0.15, 1.02, 0.44] : [0.24, lerp(0.55, 0.85, plant), 0.42] }, t);
        R.update({ x: 0.78, z: -0.55, ry: -0.55, ...STAND, lean: 0.15, expr: "doa", headPitch: 0.35,
          handL: doa > 0.4 ? doaHands.handL : [-0.28, 0.82, 0.32],
          handR: doa > 0.4 ? doaHands.handR : [0.28, 0.82, 0.32] }, t);
      } else {
        H.update({ ...walkX(-0.3, -0.95, -0.25, u, 0.84, 1), expr: "senyum", headPitch: 0.12 }, t);
        R.update({ ...walkX(0.78, 1.0, -0.35, u, 0.84, 1), expr: "senyum" }, t);
      }
      pr.petals.visible = tabur > 0 && tabur < 1;
      if (pr.petals.visible) pr.petalMeshes.forEach((p, i) => {
        const ph = ((u * 2.6 + i * 0.04) % 1);
        p.position.set(-0.02 + ph * 0.38 + Math.sin(i * 3.3) * 0.07, 1.08 - ph * 0.8, -0.6 - ph * 0.25);
      });
      void home;
      return 0;
    }
    default: return 0;
  }
}

// ---------- scene ----------
const LIGHT_CFG = {
  day: { sky: "#a5d3f2", fog: "#bcd9ee", hemiSky: "#cfe8ff", hemiGround: "#7a9a5c", hemi: 0.95, sun: "#fff2d8", sunI: 2.6, sunPos: [4.5, 6.5, 3.5] as V3, amb: 0.25 },
  golden: { sky: "#f6c98a", fog: "#f2cf9e", hemiSky: "#ffe0b0", hemiGround: "#8a6b4a", hemi: 0.75, sun: "#ffb36b", sunI: 2.4, sunPos: [-5, 3.2, 3] as V3, amb: 0.22 },
  night: { sky: "#14213a", fog: "#1a2a44", hemiSky: "#3a5480", hemiGround: "#2c3430", hemi: 0.55, sun: "#a8c4e8", sunI: 0.85, sunPos: [-3.5, 6, 2.5] as V3, amb: 0.38 },
};

const Inner: React.FC = () => {
  const frame = useCurrentFrame();
  const { camera, scene, gl } = useThree();
  const world = useMemo(() => {
    const root = new THREE.Group();
    const sets = makeSets();
    Object.values(sets).forEach((s) => { s.visible = false; root.add(s); });
    const cast = makeCast();
    Object.values(cast).forEach((c) => { c.group.visible = false; root.add(c.group); });
    const pr = makeProps();
    [pr.keranda, pr.ambulance, pr.motor, pr.board, pr.phone, pr.nisanProp, pr.ember, pr.gayung, pr.stream,
     pr.splash, pr.cangkul, pr.sapu, pr.hammer, pr.piring, pr.sendok, pr.medali, pr.basket, pr.karton,
     pr.selimut, pr.bola, pr.hole, pr.mound, pr.leafPile, pr.petals, pr.clods, pr.ropeL, pr.ropeR,
     pr.kursi, pr.tas].forEach((p) => { p.visible = false; root.add(p); });
    const hemi = new THREE.HemisphereLight("#cfe8ff", "#7a9a5c", 0.95);
    const sun = new THREE.DirectionalLight("#fff2d8", 2.6);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -6; sun.shadow.camera.right = 6;
    sun.shadow.camera.top = 7; sun.shadow.camera.bottom = -3;
    sun.shadow.camera.near = 0.5; sun.shadow.camera.far = 25;
    sun.shadow.bias = -0.0006; sun.shadow.radius = 4;
    const amb = new THREE.AmbientLight("#ffffff", 0.25);
    const warm = new THREE.PointLight("#ffb84d", 0, 9, 1.6);
    warm.position.set(1.3, 1.6, -1.2);
    root.add(hemi, sun, sun.target, amb, warm);
    return { root, sets, cast, pr, hemi, sun, amb, warm };
  }, []);
  const { beat, u } = beatLocal(frame);
  const meta = BEAT_META[beat - 1];
  const t = frame / 30;
  // reset
  Object.entries(world.sets).forEach(([name, s]) => { s.visible = name === meta.set; });
  Object.values(world.cast).forEach((c) => c.update({ x: 0, z: 0, visible: false }, t));
  const pr = world.pr;
  [pr.keranda, pr.ambulance, pr.motor, pr.board, pr.phone, pr.nisanProp, pr.ember, pr.gayung, pr.stream,
   pr.splash, pr.cangkul, pr.sapu, pr.hammer, pr.piring, pr.sendok, pr.medali, pr.basket, pr.karton,
   pr.selimut, pr.bola, pr.hole, pr.mound, pr.leafPile, pr.petals, pr.clods, pr.ropeL, pr.ropeR,
   pr.kursi, pr.tas].forEach((p) => { p.visible = false; p.rotation.set(0, 0, 0); p.scale.setScalar(1); });
  const lookX = stageBeat(beat, { cast: world.cast, pr, u, t });
  // cahaya
  const L = LIGHT_CFG[meta.light];
  scene.background = new THREE.Color(L.sky);
  scene.fog = new THREE.Fog(L.fog, 16, 42);
  world.hemi.color.set(L.hemiSky); world.hemi.groundColor.set(L.hemiGround); world.hemi.intensity = L.hemi;
  world.sun.color.set(L.sun); world.sun.intensity = L.sunI; world.sun.position.set(...L.sunPos);
  world.sun.target.position.set(0, 0.6, -1);
  world.amb.intensity = L.amb;
  world.warm.intensity = meta.light === "night" ? 8 : 0;
  gl.toneMapping = THREE.ACESFilmicToneMapping;
  gl.toneMappingExposure = meta.light === "night" ? 1.12 : 1.02;
  gl.shadowMap.enabled = true;
  gl.shadowMap.type = THREE.PCFSoftShadowMap;
  // kamera 3/4 sedang, mengikuti aksi (lookX), jarak hampir tetap per beat
  const cam = camera as THREE.PerspectiveCamera;
  const az = meta.side * 0.21; // ~12 derajat
  const dist = meta.dist;
  cam.fov = 46; cam.near = 0.15; cam.far = 120;
  cam.position.set(lookX + Math.sin(az) * dist, meta.lookY + 0.52, Math.cos(az) * dist - 0.45);
  cam.lookAt(lookX, meta.lookY, -0.45);
  cam.updateProjectionMatrix();
  return <primitive object={world.root} dispose={null} />;
};

export const Ep39Habib3dShort: React.FC = () => (
  <AbsoluteFill style={{ background: "#14213a" }}>
    <ThreeCanvas width={1080} height={1920} shadows
      gl={{ antialias: true, stencil: false, powerPreference: "high-performance" }}
      camera={{ fov: 46, near: 0.15, far: 120, position: [0.8, 1.4, 3.6] }}>
      <Inner />
    </ThreeCanvas>
  </AbsoluteFill>
);
