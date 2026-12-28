// Tokoh 3D sungguhan: kepala bola, torso kapsul bertekstur kain membungkus,
// lengan/kaki tabung antar sendi, wajah fitur menempel permukaan bola.
import * as THREE from "three";

export const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const ease = (t: number) => { t = clamp01(t); return t * t * (3 - 2 * t); };
export const seg = (u: number, a: number, b: number) => ease((u - a) / Math.max(0.0001, b - a));
export const pulse = (u: number, a: number, b: number) => Math.sin(seg(u, a, b) * Math.PI);

const texCache = new Map<string, THREE.CanvasTexture>();
export function canvasTex(key: string, w: number, h: number, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void, rx = 1, ry = 1): THREE.CanvasTexture {
  const k = `${key}|${rx}|${ry}`;
  const hit = texCache.get(k); if (hit) return hit;
  const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
  const c = cv.getContext("2d")!; draw(c, w, h);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  texCache.set(k, t); return t;
}
// Bump map prosedural (teknik 2 Ngertive: normal/bump mapping permukaan).
// Grayscale, NoColorSpace supaya nilai bump tidak terdistorsi sRGB.
export function bumpTex(key: string, w: number, h: number, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void, rx = 1, ry = 1): THREE.CanvasTexture {
  const k = `bump|${key}|${rx}|${ry}`;
  const hit = texCache.get(k); if (hit) return hit;
  const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
  const c = cv.getContext("2d")!; draw(c, w, h);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry);
  t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4;
  texCache.set(k, t); return t;
}
export function noiseBump(key: string, rx = 3, ry = 3, coarse = 900, fine = 2600): THREE.CanvasTexture {
  return bumpTex(key, 256, 256, (c, w, h) => {
    c.fillStyle = "#808080"; c.fillRect(0, 0, w, h);
    let sd = 1234567; const rr = () => { sd = (sd * 16807) % 2147483647; return (sd - 1) / 2147483646; };
    for (let i = 0; i < coarse; i++) { const g = 70 + Math.floor(rr() * 120); c.fillStyle = `rgb(${g},${g},${g})`; c.beginPath(); c.ellipse(rr() * w, rr() * h, 4 + rr() * 16, 3 + rr() * 9, rr() * 3, 0, 7); c.fill(); }
    for (let i = 0; i < fine; i++) { const g = 40 + Math.floor(rr() * 180); c.fillStyle = `rgb(${g},${g},${g})`; c.fillRect(rr() * w, rr() * h, 2 + rr() * 3, 1 + rr() * 3); }
  }, rx, ry);
}
// Envmap gradien langit->hijau tanah (padanan planar reflection teknik 9):
// pantulan langit/pohon di air & permukaan mengkilap tanpa render target mahal.
export function skyEnvTex(): THREE.CanvasTexture {
  const hit = texCache.get("sky-env"); if (hit) return hit;
  const cv = document.createElement("canvas"); cv.width = 256; cv.height = 128;
  const c = cv.getContext("2d")!;
  const gr = c.createLinearGradient(0, 0, 0, 128);
  gr.addColorStop(0, "#3f83c4"); gr.addColorStop(0.42, "#9ec9ec");
  gr.addColorStop(0.52, "#e6f2f8"); gr.addColorStop(0.58, "#7fae62"); gr.addColorStop(1, "#4c7a3c");
  c.fillStyle = gr; c.fillRect(0, 0, 256, 128);
  c.fillStyle = "rgba(255,244,214,0.95)"; c.beginPath(); c.arc(190, 34, 15, 0, 7); c.fill();
  c.fillStyle = "rgba(255,255,255,0.55)";
  for (const [x, y, r] of [[40, 30, 16], [110, 22, 12], [230, 48, 13]] as const) { c.beginPath(); c.ellipse(x, y, r * 1.8, r * 0.55, 0, 0, 7); c.fill(); }
  const t = new THREE.CanvasTexture(cv);
  t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace;
  texCache.set("sky-env", t); return t;
}
let seed = 7; export const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
export const resetSeed = (s: number) => { seed = s; };

export function clothTex(kind: string, base: string, accent: string): THREE.CanvasTexture {
  return canvasTex(`cloth-${kind}-${base}-${accent}`, 256, 256, (c, w, h) => {
    c.fillStyle = base; c.fillRect(0, 0, w, h);
    if (kind === "batik") {
      c.strokeStyle = accent; c.lineWidth = 3;
      for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
        const cx = x * 64 + 32, cy = y * 64 + 32;
        c.beginPath(); c.moveTo(cx, cy - 22); c.lineTo(cx + 22, cy); c.lineTo(cx, cy + 22); c.lineTo(cx - 22, cy); c.closePath(); c.stroke();
        c.fillStyle = accent; c.beginPath(); c.arc(cx, cy, 6, 0, 7); c.fill();
        c.beginPath(); c.arc(cx - 32, cy - 32, 4, 0, 7); c.arc(cx + 32, cy + 32, 4, 0, 7); c.fill();
      }
    } else if (kind === "plaid") {
      c.fillStyle = accent; c.globalAlpha = 0.55;
      for (let i = 0; i < 4; i++) { c.fillRect(i * 64, 0, 26, h); c.fillRect(0, i * 64, w, 26); }
      c.globalAlpha = 0.8; c.fillStyle = "#ffffff";
      for (let i = 0; i < 4; i++) { c.fillRect(i * 64 + 30, 0, 4, h); c.fillRect(0, i * 64 + 30, w, 4); }
      c.globalAlpha = 1;
    } else if (kind === "stripes") {
      c.fillStyle = accent;
      for (let i = 0; i < 6; i++) c.fillRect(0, i * 44 + 8, w, 14);
    } else if (kind === "dots") {
      c.fillStyle = accent;
      for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) { c.beginPath(); c.arc(x * 44 + (y % 2 ? 34 : 12), y * 44 + 20, 7, 0, 7); c.fill(); }
    }
    // serat kain halus
    c.globalAlpha = 0.06; c.fillStyle = "#000";
    for (let i = 0; i < 300; i++) c.fillRect(rnd() * w, rnd() * h, 2, 1);
    c.globalAlpha = 1;
  }, 2, 1);
}
export const mat = (color: string | number, rough = 0.75, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0, ...extra });
export const matTex = (tex: THREE.Texture, rough = 0.8, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) =>
  new THREE.MeshStandardMaterial({ map: tex, roughness: rough, metalness: 0, ...extra });

export function mesh(geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, cast = true, recv = false): THREE.Mesh {
  const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = recv; return o;
}
const UP = V3(0, 1, 0), tmpD = V3(), tmpQ = new THREE.Quaternion();
export function limbBetween(o: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3) {
  tmpD.subVectors(b, a); const len = Math.max(0.001, tmpD.length());
  o.position.copy(a).addScaledVector(tmpD, 0.5);
  o.scale.set(1, len, 1);
  tmpQ.setFromUnitVectors(UP, tmpD.normalize()); o.quaternion.copy(tmpQ);
}
export const tube = (r: number, m: THREE.Material) => mesh(new THREE.CylinderGeometry(r * 0.88, r, 1, 10), m);

export type Expr = "netral" | "senyum" | "kaget" | "sedih" | "serius" | "lega";
export interface PersonOpts {
  skin?: string; shirt?: string; accent?: string; cloth?: string; pants?: string;
  hair?: "peci" | "rambut" | "uban" | "topi" | "kerudung" | "botak" | "kuncir";
  hairColor?: string; scale?: number; sarung?: boolean; belly?: number; glasses?: boolean;
  prosthetic?: "L" | "R"; prostheticColor?: string;
}
export interface Pose {
  x?: number; y?: number; z?: number; rotY?: number; lean?: number; roll?: number;
  headYaw?: number; headPitch?: number; headRoll?: number;
  // [pitch (negatif = angkat ke depan), roll keluar, tekuk siku]
  armL?: [number, number, number]; armR?: [number, number, number];
  // [pitch pinggul, tekuk lutut]
  legL?: [number, number]; legR?: [number, number];
  expr?: Expr; mouth?: number; mouthW?: number; blink?: number; sit?: number; // sit 0..1 di kursi y kursi
  // mouth 0..~0.55 bukaan lip-sync envelope; mouthW faktor lebar (0,7 sempit-bulat .. 1,35 lebar-pipih)
  // target pergelangan tangan di koordinat lokal tokoh (IK dua tulang);
  // dipakai supaya sisir/gunting PERSIS di helai rambut, bukan kira-kira sudut.
  handLTarget?: [number, number, number]; handRTarget?: [number, number, number];
}

export class Person {
  group = new THREE.Group();
  head = new THREE.Group();
  wristL = V3(); wristR = V3(); handLObj: THREE.Mesh; handRObj: THREE.Mesh;
  private torso: THREE.Mesh; private upperL: THREE.Mesh; private foreL: THREE.Mesh;
  private upperR: THREE.Mesh; private foreR: THREE.Mesh;
  private thighL: THREE.Mesh; private shinL: THREE.Mesh; private thighR: THREE.Mesh; private shinR: THREE.Mesh;
  private shoeL: THREE.Mesh; private shoeR: THREE.Mesh; private socket: THREE.Mesh | null = null; private prostSide: number = 0;
  private eyeL: THREE.Mesh; private eyeR: THREE.Mesh; private browL: THREE.Mesh; private browR: THREE.Mesh;
  private mouthArc: THREE.Mesh; private mouthOpen: THREE.Mesh;
  private s: number;
  private hairCap: THREE.Mesh | null = null;
  get personScale() { return this.s; }
  /** Rambut makin rapi/pendek selama dicukur (t 0..1): cap menyusut halus. */
  hairTrim(t: number) {
    if (!this.hairCap) return;
    const k = Math.max(0, Math.min(1, t));
    this.hairCap.scale.set(0.98 - k * 0.055, 1.0 - k * 0.10, 1.0 - k * 0.055);
    this.hairCap.position.y = 0.015 + k * 0.012;
  }
  constructor(o: PersonOpts = {}) {
    const skin = mat(o.skin ?? "#f2c79b", 0.55);
    const shirtM = matTex(clothTex(o.cloth ?? "batik", o.shirt ?? "#8a5a2b", o.accent ?? "#e8c98a"), 0.82, { bumpMap: noiseBump("kain", 6, 6, 300, 4000), bumpScale: 0.12 });
    const pantsM = mat(o.pants ?? "#3c4a63", 0.88, { bumpMap: noiseBump("kain", 6, 6, 300, 4000), bumpScale: 0.10 });
    this.s = o.scale ?? 1;
    const belly = o.belly ?? 1;
    // torso kapsul membungkus motif
    this.torso = mesh(new THREE.CapsuleGeometry(0.205, 0.30, 6, 20), shirtM, 0, 0.96, 0);
    this.torso.scale.set(belly, 1, 0.84 * belly);
    this.group.add(this.torso);
    const outline = new THREE.Mesh(this.torso.geometry, new THREE.MeshBasicMaterial({ color: 0x2a1c12, side: THREE.BackSide }));
    outline.scale.copy(this.torso.scale).multiplyScalar(1.035); outline.position.copy(this.torso.position);
    this.group.add(outline);
    if (o.sarung) {
      const sar = mesh(new THREE.CylinderGeometry(0.225, 0.27, 0.52, 20, 1, true),
        matTex(clothTex("plaid", "#7a2e35", "#2e4a7a")), 0, 0.55, 0);
      sar.scale.z = 0.86; this.group.add(sar);
    }
    // kepala bola
    this.head.position.set(0, 1.50, 0);
    const skull = mesh(new THREE.SphereGeometry(0.29, 28, 22), skin);
    skull.scale.set(0.96, 1.02, 0.98);
    const skullOut = new THREE.Mesh(skull.geometry, new THREE.MeshBasicMaterial({ color: 0x2a1c12, side: THREE.BackSide }));
    skullOut.scale.copy(skull.scale).multiplyScalar(1.03);
    this.head.add(skull, skullOut);
    // telinga
    for (const sx of [-1, 1]) this.head.add(mesh(new THREE.SphereGeometry(0.055, 10, 8), skin, sx * 0.275, -0.02, 0));
    // wajah menempel permukaan bola (depan +z)
    const inkM = mat("#241a14", 0.5);
    const eyeGeo = new THREE.SphereGeometry(0.032, 12, 10);
    this.eyeL = mesh(eyeGeo, inkM, -0.105, 0.045, 0.262, false); this.eyeL.scale.set(0.85, 1.25, 0.5);
    this.eyeR = mesh(eyeGeo, inkM, 0.105, 0.045, 0.262, false); this.eyeR.scale.set(0.85, 1.25, 0.5);
    const browGeo = new THREE.BoxGeometry(0.095, 0.02, 0.02);
    this.browL = mesh(browGeo, inkM, -0.108, 0.135, 0.258, false);
    this.browR = mesh(browGeo, inkM, 0.108, 0.135, 0.258, false);
    const nose = mesh(new THREE.SphereGeometry(0.035, 10, 8), skin, 0, -0.03, 0.285, false); nose.scale.set(0.8, 1.1, 0.8);
    const cheekM = mat("#f0a184", 0.7, { transparent: true, opacity: 0.55 });
    for (const sx of [-1, 1]) { const ch = mesh(new THREE.SphereGeometry(0.05, 10, 8), cheekM, sx * 0.17, -0.075, 0.225, false); ch.scale.set(1, 0.7, 0.35); this.head.add(ch); }
    this.mouthArc = mesh(new THREE.TorusGeometry(0.068, 0.013, 8, 20, Math.PI), mat("#7c3b2a", 0.6), 0, -0.105, 0.262, false);
    this.mouthOpen = mesh(new THREE.SphereGeometry(0.045, 12, 10), mat("#6e2f24", 0.6), 0, -0.135, 0.255, false);
    this.mouthOpen.scale.set(0.9, 1.15, 0.45);
    this.head.add(this.eyeL, this.eyeR, this.browL, this.browR, nose, this.mouthArc, this.mouthOpen);
    if (o.glasses) {
      const gm = mat("#222222", 0.4);
      for (const sx of [-1, 1]) { const ring = mesh(new THREE.TorusGeometry(0.062, 0.009, 6, 20), gm, sx * 0.108, 0.045, 0.272, false); this.head.add(ring); }
      this.head.add(mesh(new THREE.BoxGeometry(0.06, 0.012, 0.012), gm, 0, 0.06, 0.278, false));
    }
    // rambut / penutup kepala bervolume
    const hairM = mat(o.hairColor ?? "#2b211c", 0.9);
    const hairKind = o.hair ?? "rambut";
    if (hairKind === "rambut" || hairKind === "uban" || hairKind === "kuncir") {
      const cap = mesh(new THREE.SphereGeometry(0.302, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.58),
        mat(o.hairColor ?? (hairKind === "uban" ? "#d8d8d8" : "#2b211c"), 0.95), 0, 0.015, -0.018);
      cap.rotation.x = -0.38; cap.scale.set(0.98, 1.0, 1.0); this.head.add(cap); this.hairCap = cap;
      if (hairKind === "kuncir") {
        const tail = mesh(new THREE.CapsuleGeometry(0.055, 0.22, 4, 10), hairM, 0, -0.12, -0.30);
        tail.rotation.x = 0.5; this.head.add(tail);
      }
    } else if (hairKind === "peci") {
      const peci = mesh(new THREE.CylinderGeometry(0.235, 0.255, 0.19, 24), mat("#1d1d22", 0.85), 0, 0.235, -0.01);
      peci.rotation.x = -0.06; peci.scale.z = 0.94; this.head.add(peci);
    } else if (hairKind === "topi") {
      const dome = mesh(new THREE.SphereGeometry(0.30, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), mat(o.hairColor ?? "#2e5e8c", 0.8), 0, 0.045, 0);
      const brim = mesh(new THREE.CylinderGeometry(0.21, 0.23, 0.025, 20, 1, false, -Math.PI / 2.6, Math.PI / 1.3), mat(o.hairColor ?? "#2e5e8c", 0.8), 0, 0.075, 0.20);
      brim.rotation.x = 0.12; this.head.add(dome, brim);
    } else if (hairKind === "kerudung") {
      const hm = matTex(clothTex("dots", o.hairColor ?? "#3f7d5a", "#ffffff"));
      const hood = mesh(new THREE.SphereGeometry(0.325, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.78), hm, 0, 0.03, -0.045);
      hood.rotation.x = -0.30;
      const drape = mesh(new THREE.CylinderGeometry(0.24, 0.34, 0.42, 20, 1, true), hm, 0, -0.34, -0.05);
      drape.scale.z = 0.9; this.head.add(hood, drape);
    }
    this.group.add(this.head);
    // lengan tabung bersendi + tangan sfera
    this.upperL = tube(0.062, shirtM); this.upperR = tube(0.062, shirtM);
    this.foreL = tube(0.048, skin); this.foreR = tube(0.048, skin);
    this.handLObj = mesh(new THREE.SphereGeometry(0.058, 12, 10), skin);
    this.handRObj = mesh(new THREE.SphereGeometry(0.058, 12, 10), skin);
    // kaki tabung + sepatu
    this.thighL = tube(0.075, pantsM); this.thighR = tube(0.075, pantsM);
    const prostM = mat(o.prostheticColor ?? "#8a5a33", 0.85);
    const pylonM = mat("#9aa0a6", 0.35, { metalness: 0.65 });
    this.shinL = tube(0.058, o.prosthetic === "L" ? pylonM : pantsM);
    this.shinR = tube(0.058, o.prosthetic === "R" ? pylonM : pantsM);
    if (o.prosthetic) {
      this.prostSide = o.prosthetic === "L" ? -1 : 1;
      // soket kaki palsu bervolume: kerucut serabut/fiber membungkus sisa tungkai
      this.socket = mesh(new THREE.CylinderGeometry(0.085, 0.058, 1, 14), prostM);
      this.group.add(this.socket);
    }
    const shoeM = mat("#4a3423", 0.7);
    const shoeGeo = new THREE.BoxGeometry(0.11, 0.07, 0.24);
    this.shoeL = mesh(shoeGeo, shoeM); this.shoeR = mesh(shoeGeo, shoeM);
    this.group.add(this.upperL, this.foreL, this.upperR, this.foreR, this.handLObj, this.handRObj,
      this.thighL, this.shinL, this.thighR, this.shinR, this.shoeL, this.shoeR);
    this.group.scale.setScalar(this.s);
    this.pose({});
  }
  private arm(side: 1 | -1, a: [number, number, number], upper: THREE.Mesh, fore: THREE.Mesh, hand: THREE.Mesh, lean: number,
    target?: [number, number, number], sit = 0): THREE.Vector3 {
    const sh = V3(side * 0.235, 1.20 - sit * 0.10, 0);
    if (target) {
      // IK dua tulang: siku jatuh ke luar-bawah-belakang, pergelangan persis di target.
      const wr = V3(target[0], target[1], target[2]);
      const L1 = 0.30, L2 = 0.28;
      const d = wr.clone().sub(sh); let dist = d.length();
      const maxD = L1 + L2 - 0.015;
      if (dist > maxD) { wr.copy(sh).addScaledVector(d.normalize(), maxD); dist = maxD; }
      if (dist < 0.08) { wr.copy(sh).add(V3(side * 0.08, -0.05, 0.03)); dist = wr.clone().sub(sh).length(); }
      const dir = wr.clone().sub(sh).normalize();
      const a1 = (L1 * L1 - L2 * L2 + dist * dist) / (2 * dist);
      const h = Math.sqrt(Math.max(0.0001, L1 * L1 - a1 * a1));
      const pole = V3(side * 0.85, -1.0, -0.35).normalize();
      const perp = pole.sub(dir.clone().multiplyScalar(pole.dot(dir))).normalize();
      const el = sh.clone().addScaledVector(dir, a1).addScaledVector(perp, h);
      sh.z += Math.sin(lean) * 0.25; el.z += Math.sin(lean) * 0.22; wr.z += Math.sin(lean) * 0.18;
      limbBetween(upper, sh, el); limbBetween(fore, el, wr); hand.position.copy(wr);
      return wr;
    }
    const [pitch, roll, elb] = a;
    const dir = V3(side * Math.sin(roll), -Math.cos(roll) * Math.cos(pitch), -Math.sin(pitch) * Math.cos(roll)).normalize();
    const el = sh.clone().addScaledVector(dir, 0.30);
    const pitch2 = pitch - elb;
    const dir2 = V3(side * Math.sin(roll * 0.7), -Math.cos(roll * 0.7) * Math.cos(pitch2), -Math.sin(pitch2) * Math.cos(roll * 0.7)).normalize();
    const wr = el.clone().addScaledVector(dir2, 0.28);
    // condong badan menggeser bahu ke depan
    sh.z += Math.sin(lean) * 0.25; el.z += Math.sin(lean) * 0.22; wr.z += Math.sin(lean) * 0.18;
    limbBetween(upper, sh, el); limbBetween(fore, el, wr); hand.position.copy(wr);
    return wr;
  }
  private leg(side: 1 | -1, a: [number, number], thigh: THREE.Mesh, shin: THREE.Mesh, shoe: THREE.Mesh, sit: number) {
    const hip = V3(side * 0.115, 0.72 - sit * 0.24, sit * 0.02);
    const [pitch, knee] = a;
    const dir = V3(0, -Math.cos(pitch), -Math.sin(pitch));
    const kn = hip.clone().addScaledVector(dir, 0.34);
    const pitch2 = pitch + knee;
    const dir2 = V3(0, -Math.cos(pitch2), -Math.sin(pitch2));
    const an = kn.clone().addScaledVector(dir2, 0.34);
    limbBetween(thigh, hip, kn); limbBetween(shin, kn, an);
    if (this.socket && side === this.prostSide) {
      const mid = kn.clone().lerp(an, 0.52);
      limbBetween(this.socket, kn.clone().add(V3(0, 0.03, 0)), mid);
    }
    shoe.position.set(an.x, Math.max(0.035, an.y - 0.01), an.z + 0.05);
    shoe.rotation.x = sit > 0.5 ? 0 : -pitch2 * 0.4;
  }
  pose(p: Pose) {
    const sit = p.sit ?? 0;
    this.group.position.set(p.x ?? 0, (p.y ?? 0) - sit * 0.24, p.z ?? 0);
    this.group.rotation.set(0, p.rotY ?? 0, p.roll ?? 0);
    const lean = p.lean ?? 0;
    this.torso.rotation.x = lean;
    this.torso.position.y = 0.96 - sit * 0.10; this.torso.position.z = Math.sin(lean) * 0.10;
    this.head.position.set(0, 1.50 - sit * 0.10 + Math.sin(lean) * 0.02, Math.sin(lean) * 0.24);
    this.head.rotation.set(p.headPitch ?? 0, p.headYaw ?? 0, p.headRoll ?? 0);
    this.wristL = this.arm(-1, p.armL ?? [0.12, 0.18, 0.25], this.upperL, this.foreL, this.handLObj, lean, p.handLTarget, sit);
    this.wristR = this.arm(1, p.armR ?? [0.12, 0.18, 0.25], this.upperR, this.foreR, this.handRObj, lean, p.handRTarget, sit);
    const sitLeg: [number, number] = [-1.45, 1.45];
    this.leg(-1, p.legL ?? (sit > 0.5 ? sitLeg : [0, 0.04]), this.thighL, this.shinL, this.shoeL, sit);
    this.leg(1, p.legR ?? (sit > 0.5 ? sitLeg : [0, 0.04]), this.thighR, this.shinR, this.shoeR, sit);
    // ekspresi
    const e = p.expr ?? "netral"; const mo = p.mouth ?? 0;
    const blink = p.blink ?? 0;
    const eyeS = (e === "kaget" ? 1.45 : e === "sedih" ? 0.8 : 1) * (1 - blink * 0.88);
    this.eyeL.scale.set(0.85, 1.25 * Math.max(0.08, eyeS), 0.5);
    this.eyeR.scale.copy(this.eyeL.scale);
    this.browL.rotation.z = e === "kaget" ? 0.35 : e === "sedih" ? -0.4 : e === "serius" ? -0.45 : 0.08;
    this.browR.rotation.z = -this.browL.rotation.z;
    this.browL.position.y = this.browR.position.y = e === "kaget" ? 0.165 : 0.135;
    // Morph mulut kontinu (anti pop/mentul): mulut terbuka tumbuh dari skala
    // nyaris 0 mengikuti mo, garis mulut memipih jadi bibir atas, rahang turun
    // sedikit. Tidak ada swap threshold; ekspresi terbaca saat mo=0.
    const a = clamp01(mo / 0.55); // 0 tertutup .. 1 bukaan maks lip-sync
    const mw = Math.max(0.6, Math.min(1.45, p.mouthW ?? 1));
    const frown = e === "sedih" || e === "serius";
    this.mouthArc.rotation.z = frown ? 0 : Math.PI;
    const ms = e === "senyum" || e === "lega" ? 1.25 : e === "kaget" ? 0.55 : 1;
    this.mouthArc.visible = a < 0.85;
    this.mouthArc.scale.set(ms * (1 - 0.65 * a), ms * (e === "kaget" ? 0.5 : 1) * (1 - 0.90 * a), 1);
    // garis mulut bermigrasi ke pusat oval terbuka (jadi garis bibir), bukan dobel di atasnya
    this.mouthArc.position.y = frown ? -0.175 + 0.045 * a : e === "kaget" ? -0.13 : -0.105 - 0.030 * a;
    this.mouthOpen.visible = mo > 0.015;
    this.mouthOpen.scale.set((0.66 + 0.42 * a) * mw, 0.12 + 0.95 * Math.pow(a, 0.9), 0.45);
    this.mouthOpen.position.y = -0.125 - 0.035 * a; // jaw drop kecil
    this.mouthOpen.position.z = 0.258 - 0.008 * a;
  }
  walkPose(base: Pose, phase: number, amp = 1): Pose {
    const sw = Math.sin(phase) * 0.55 * amp;
    return {
      ...base, y: (base.y ?? 0) + Math.abs(Math.cos(phase)) * 0.026 * amp, // bob jalan kecil, anti mentul
      lean: (base.lean ?? 0.10),
      legL: [sw, Math.max(0.05, -Math.sin(phase - 0.6)) * 0.7 * amp],
      legR: [-sw, Math.max(0.05, Math.sin(phase - 0.6)) * 0.7 * amp],
      armL: base.armL ?? [-sw * 0.8 + 0.1, 0.22, 0.5],
      armR: base.armR ?? [sw * 0.8 + 0.1, 0.22, 0.5],
    };
  }
}
