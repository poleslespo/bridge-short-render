// Koreografi 33 beat Ep.40 3D: aksi berfase mulai kata kunci, framing sedang.
import * as THREE from "three";
import { Person, Pose, clamp01, ease, lerp, seg, pulse, mat, mesh, V3 } from "./people";
import { buildWorld, WorldParts, RAIL_Z, ROAD_X, scissors, comb, flag, moneyStack, bag, certificate, phone, cape } from "./world";
import { beatLocal } from "./timing";

const P = (x: number, z: number, y = 0) => ({ x, z, y });

export class Scene3d {
  root = new THREE.Group();
  w: WorldParts;
  hero: Person; cust: Person; rider: Person; ped: Person; official: Person; kai: Person;
  elder: Person; elderW: Person; wheelMan: Person; kid1: Person; kid2: Person; kid3: Person; kid4: Person;
  homeless: Person; socialW: Person; crowd1: Person; crowd2: Person;
  all: Person[];
  scis = scissors(); combP = comb(); flagP = flag(); money = moneyStack(7); money2 = moneyStack(12);
  bagP = bag(); cert = certificate(); phone1 = phone(); phone2 = phone();
  capeK = cape("#31517d"); capeR = cape("#7d3151");
  tuft = mesh(new THREE.ConeGeometry(0.052, 0.21, 9), mat("#2b211c", 0.95, { flatShading: true }), 0, -5, 0, false);
  piles: THREE.Mesh[] = [];
  booster = new THREE.Group(); stepBox = new THREE.Group();
  hairBits: THREE.Mesh[] = []; envelope: THREE.Mesh; wallet: THREE.Mesh; mirrorH: THREE.Group;
  speakerBox: THREE.Group; broom: THREE.Group; towel: THREE.Mesh; plantPot: THREE.Group;
  sun: THREE.DirectionalLight; hemi: THREE.HemisphereLight;
  constructor() {
    this.w = buildWorld(); this.root.add(this.w.root);
    // cahaya siang cerah: hemisphere + matahari shadow PCFSoft (diatur renderer)
    this.hemi = new THREE.HemisphereLight(0xbfe0f5, 0x8a7a56, 0.95); this.root.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xfff2d8, 2.6);
    this.sun.position.set(7, 11, 6); this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.camera.left = -11; this.sun.shadow.camera.right = 11;
    this.sun.shadow.camera.top = 11; this.sun.shadow.camera.bottom = -11;
    this.sun.shadow.camera.near = 2; this.sun.shadow.camera.far = 32;
    this.sun.shadow.bias = -0.0004; this.sun.shadow.radius = 4;
    this.root.add(this.sun); this.root.add(this.sun.target);
    const sky = new THREE.Mesh(new THREE.SphereGeometry(90, 24, 14),
      new THREE.ShaderMaterial({
        side: THREE.BackSide, depthWrite: false, fog: false,
        uniforms: { top: { value: new THREE.Color(0x4a90d9) }, mid: { value: new THREE.Color(0x9ec9ec) }, bot: { value: new THREE.Color(0xe6f2f8) } },
        vertexShader: "varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
        fragmentShader: "uniform vec3 top; uniform vec3 mid; uniform vec3 bot; varying vec3 vP; void main(){ float h=normalize(vP).y; vec3 c=h>0.25?mix(mid,top,smoothstep(0.25,0.75,h)):mix(bot,mid,smoothstep(-0.05,0.25,h)); gl_FragColor=vec4(c,1.0); }",
      }));
    this.root.add(sky);

    this.hero = new Person({ hair: "peci", shirt: "#8a5a2b", accent: "#e8c98a", cloth: "batik", pants: "#3c3a34", belly: 1.06 });
    this.cust = new Person({ hair: "rambut", shirt: "#2e7d6b", accent: "#f4ead6", cloth: "stripes", pants: "#31435c" });
    this.rider = new Person({ hair: "topi", hairColor: "#c0392b", shirt: "#31517d", accent: "#f0c94a", cloth: "stripes", pants: "#2b2e33", scale: 0.97 });
    this.ped = new Person({ hair: "kerudung", hairColor: "#e87ab0", shirt: "#b84a6e", accent: "#ffffff", cloth: "dots", pants: "#5a3a5e", scale: 0.94 });
    this.official = new Person({ hair: "topi", hairColor: "#22384c", shirt: "#31517d", accent: "#f0c94a", cloth: "stripes", pants: "#22384c" });
    this.kai = new Person({ hair: "topi", hairColor: "#e87a1a", shirt: "#e87a1a", accent: "#f2efe8", cloth: "stripes", pants: "#3c3a34" });
    this.elder = new Person({ hair: "uban", shirt: "#7a8a99", accent: "#f4ead6", cloth: "plaid", pants: "#5a5148", glasses: true, scale: 0.94, belly: 1.05 });
    this.elderW = new Person({ hair: "kerudung", hairColor: "#7d4a9e", shirt: "#5e3a7d", accent: "#ffffff", cloth: "dots", pants: "#4a345e", scale: 0.90 });
    this.wheelMan = new Person({ hair: "rambut", shirt: "#3f7d4a", accent: "#f4ead6", cloth: "stripes", pants: "#31435c", scale: 0.96 });
    this.kid1 = new Person({ hair: "kuncir", shirt: "#e87ab0", accent: "#ffffff", cloth: "dots", pants: "#7d3151", scale: 0.62 });
    this.kid2 = new Person({ hair: "rambut", shirt: "#f0c94a", accent: "#c0392b", cloth: "stripes", pants: "#31517d", scale: 0.58 });
    this.kid3 = new Person({ hair: "rambut", shirt: "#2e6da4", accent: "#ffffff", cloth: "stripes", pants: "#3c3a34", scale: 0.66 });
    this.kid4 = new Person({ hair: "kuncir", shirt: "#2e7d6b", accent: "#ffffff", cloth: "dots", pants: "#5e3a7d", scale: 0.60 });
    this.homeless = new Person({ hair: "rambut", hairColor: "#4a4038", shirt: "#6b6259", accent: "#9a8f7a", cloth: "plaid", pants: "#4a4238", belly: 0.92 });
    this.socialW = new Person({ hair: "kerudung", hairColor: "#22384c", shirt: "#22384c", accent: "#f0c94a", cloth: "stripes", pants: "#1d2733", scale: 0.95 });
    this.crowd1 = new Person({ hair: "rambut", shirt: "#c0392b", accent: "#ffffff", cloth: "stripes", pants: "#31435c", scale: 0.98 });
    this.crowd2 = new Person({ hair: "kerudung", hairColor: "#2e7d6b", shirt: "#2e7d6b", accent: "#ffffff", cloth: "dots", pants: "#31435c", scale: 0.93 });
    this.all = [this.hero, this.cust, this.rider, this.ped, this.official, this.kai, this.elder, this.elderW,
      this.wheelMan, this.kid1, this.kid2, this.kid3, this.kid4, this.homeless, this.socialW, this.crowd1, this.crowd2];
    for (const p of this.all) this.root.add(p.group);

    this.root.add(this.scis.group, this.combP, this.flagP.group, this.money, this.money2, this.bagP,
      this.cert, this.phone1, this.phone2, this.capeK, this.capeR);
    this.envelope = mesh(new THREE.BoxGeometry(0.34, 0.22, 0.015), mat("#f6ecd4", 0.85), 0, 0, 0, false);
    this.wallet = mesh(new THREE.BoxGeometry(0.20, 0.13, 0.04), mat("#5a3a24", 0.8), 0, 0, 0, false);
    this.towel = mesh(new THREE.BoxGeometry(0.30, 0.06, 0.22), mat("#f4ead6", 0.95), 0, 0, 0, false);
    this.root.add(this.envelope, this.wallet, this.towel);
    this.mirrorH = new THREE.Group();
    this.mirrorH.add(mesh(new THREE.BoxGeometry(0.34, 0.44, 0.03), mat("#bcd6e2", 0.12, { metalness: 0.55 }), 0, 0.18, 0, false));
    this.mirrorH.add(mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.22, 8), mat("#7a5636", 0.8), 0, -0.12, 0, false));
    this.root.add(this.mirrorH);
    this.speakerBox = new THREE.Group();
    this.speakerBox.add(mesh(new THREE.BoxGeometry(0.62, 0.52, 0.52), mat("#b08a5a", 0.9), 0, 0, 0));
    const horn = mesh(new THREE.ConeGeometry(0.24, 0.42, 18, 1, true), mat("#d8dde2", 0.5, { side: THREE.DoubleSide }), 0, 0.42, 0.1, false);
    horn.rotation.x = 0.5; this.speakerBox.add(horn);
    this.root.add(this.speakerBox);
    this.broom = new THREE.Group();
    const stick = mesh(new THREE.CylinderGeometry(0.02, 0.025, 1.15, 8), mat("#8a6a42", 0.9), 0, 0.3, 0, false);
    const headB = mesh(new THREE.CylinderGeometry(0.045, 0.21, 0.44, 12), mat("#d9b96a", 0.95, { flatShading: true }), 0, -0.42, 0, false);
    headB.scale.set(1.5, 1, 0.38);
    const bind = mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.10, 10), mat("#8a5a2b", 0.9), 0, -0.22, 0, false);
    bind.scale.set(1.3, 1, 0.6);
    this.broom.add(stick, headB, bind); this.root.add(this.broom);
    this.plantPot = new THREE.Group();
    this.plantPot.add(mesh(new THREE.CylinderGeometry(0.20, 0.15, 0.32, 14), mat("#b85c38", 0.9), 0, 0.16, 0));
    for (let i = 0; i < 7; i++) {
      const leaf = mesh(new THREE.ConeGeometry(0.07, 0.5, 6), mat("#4c8f36", 0.95, { flatShading: true }), Math.cos(i * 0.9) * 0.09, 0.55, Math.sin(i * 0.9) * 0.09, false);
      leaf.rotation.set(Math.sin(i) * 0.4, 0, Math.cos(i) * 0.4); this.plantPot.add(leaf);
    }
    this.root.add(this.plantPot);
    for (let i = 0; i < 18; i++) {
      const bit = mesh(new THREE.ConeGeometry(0.02, 0.11, 5), mat("#2b211c", 0.95), 0, -5, 0, false);
      this.hairBits.push(bit); this.root.add(bit);
    }
    this.root.add(this.tuft);
    for (let i = 0; i < 4; i++) {
      const pile = mesh(new THREE.SphereGeometry(0.13, 12, 8), mat("#2b211c", 0.98, { flatShading: true }), 0, -5, 0, false);
      pile.scale.set(1, 0.22, 1); this.piles.push(pile); this.root.add(pile);
    }
    // bantal booster anak di atas kursi cukur + kotak pijakan kaki
    this.booster.add(mesh(new THREE.BoxGeometry(0.52, 0.24, 0.50), mat("#e8b13c", 0.85), 0, 0.12, 0));
    this.booster.add(mesh(new THREE.BoxGeometry(0.54, 0.05, 0.52), mat("#c0392b", 0.85), 0, 0.255, 0, false));
    this.stepBox.add(mesh(new THREE.BoxGeometry(0.46, 0.30, 0.34), mat("#8a6a42", 0.9), 0, 0.15, 0));
    this.stepBox.add(mesh(new THREE.BoxGeometry(0.48, 0.04, 0.36), mat("#6b4a2e", 0.9), 0, 0.31, 0, false));
    this.root.add(this.booster, this.stepBox);
  }

  private hideAll() {
    for (const p of this.all) p.group.visible = false;
    for (const o of [this.scis.group, this.combP, this.flagP.group, this.money, this.money2, this.bagP,
      this.cert, this.phone1, this.phone2, this.capeK, this.capeR, this.envelope, this.wallet,
      this.towel, this.mirrorH, this.speakerBox, this.broom, this.plantPot]) o.visible = false;
    for (const b of this.hairBits) b.visible = false;
    this.tuft.visible = false; this.booster.visible = false; this.stepBox.visible = false;
    for (const pl of this.piles) pl.visible = false;
    this.w.trainG.visible = false; this.w.motorG.visible = false; this.w.carG.visible = false; this.w.angkotG.visible = false;
    this.w.speaker.group.visible = false; this.w.speaker2.group.visible = false; this.w.barrier.group.visible = false;
    this.w.jarKiosk.group.visible = true;
  }
  private show(...ps: Person[]) { for (const p of ps) p.group.visible = true; }
  private attach(obj: THREE.Object3D, person: Person, side: "L" | "R", rx = 0, ry = 0, rz = 0, dy = 0) {
    obj.visible = true;
    person.group.updateMatrixWorld(true);
    const hand = side === "R" ? person.handRObj : person.handLObj;
    hand.getWorldPosition(obj.position); obj.position.y += dy;
    obj.rotation.set(rx, (person.group.rotation.y) + ry, rz);
  }
  private walk(person: Person, u: number, a: number, b: number, from: { x: number; z: number; y?: number },
    to: { x: number; z: number; y?: number }, rotY: number, extra: Pose = {}, speed = 9) {
    this.show(person);
    const t = seg(u, a, b);
    const x = lerp(from.x, to.x, t), z = lerp(from.z, to.z, t), y = lerp(from.y ?? 0, to.y ?? 0, t);
    const moving = t > 0.001 && t < 0.999;
    const phase = t * Math.hypot(to.x - from.x, to.z - from.z) * speed;
    const base: Pose = { x, z, y, rotY, expr: "serius", ...extra };
    person.pose(moving ? person.walkPose(base, phase, extra.lean && extra.lean > 0.2 ? 1.25 : 1) : base);
    return t;
  }
  private trainPass(u: number, a: number, b: number, fromX = 17, toX = -24) {
    const t = seg(u, a, b);
    this.w.trainG.visible = t > 0 && t < 1;
    this.w.trainG.position.set(lerp(fromX, toX, t), 0.30, RAIL_Z);
    for (const wh of this.w.trainWheels) wh.rotation.z = -t * 60;
    return t;
  }
  private motorAt(x: number, z: number, rotY: number, wheelRot = 0, riderExpr: Pose["expr"] = "serius") {
    this.w.motorG.visible = true;
    this.w.motorG.position.set(x, 0, z); this.w.motorG.rotation.y = rotY;
    for (const wh of this.w.motorWheels) wh.rotation.z = wheelRot;
    this.show(this.rider);
    this.rider.pose({
      x, z, y: 0.27, rotY: rotY - Math.PI / 2 + Math.PI / 2, expr: riderExpr,
      // rider menghadap arah jalan motor: model motor maju +x lokal, rotY motor memutarnya;
      // tokoh maju +z lokal sehingga rotY tokoh = rotY motor + 90deg dikoreksi di bawah
      legL: [-1.15, 1.25], legR: [-1.15, 1.25],
      armL: [-1.02, 0.42, 0.30], armR: [-1.02, 0.42, 0.30], lean: 0.14,
    });
    this.rider.group.rotation.y = rotY + Math.PI / 2;
    // geser rider sedikit ke belakang jok sepanjang arah motor
    this.rider.group.position.x -= Math.cos(rotY) * 0.18;
    this.rider.group.position.z += Math.sin(rotY) * 0.18;
  }
  private carAt(which: "car" | "angkot", x: number, z: number, rotY: number, wheelRot = 0) {
    const g = which === "car" ? this.w.carG : this.w.angkotG;
    g.visible = true; g.position.set(x, 0, z); g.rotation.y = rotY;
    const wheels = which === "car" ? this.w.carWheels : [];
    for (const wh of wheels) wh.rotation.z = wheelRot;
  }
  /**
   * Pelanggan BENAR-BENAR duduk: pinggul persis di atas dudukan kursi
   * (seatTop), paha horizontal, lutut tekuk, betis turun ke footrest/lantai,
   * tangan memegang armrest di LUAR cape. Kepala diam menghadap depan.
   */
  private seated(person: Person, chair: { x: number; z: number; y?: number }, rotY: number,
    expr: Pose["expr"] = "senyum", extra: Pose = {},
    opts: { seatTop?: number; hands?: "armrest" | "wheel" | "lap" } = {}) {
    this.show(person);
    const sc = person.personScale;
    const seatTop = opts.seatTop ?? (chair.y ?? 0) + 0.565; // dudukan kursi cukur
    const groupY = seatTop - 0.48 * sc; // pinggul lokal sit = 0.48*skala
    const hands = opts.hands ?? "armrest";
    // target pergelangan lokal: di atas armrest (x kursi +-0.385, y kursi 0.77)
    const armY = ((chair.y ?? 0) + 0.77 - groupY) / sc;
    const wheelY = (0.73 - groupY) / sc;
    const pose: Pose = {
      x: chair.x, z: chair.z, y: groupY + 0.24, rotY, sit: 1, expr,
      headYaw: 0, headPitch: 0.04, ...extra,
    };
    if (hands === "armrest") {
      if (!extra.armL && !extra.handLTarget) pose.handLTarget = [-0.385 / sc, armY, 0.17 / sc];
      if (!extra.armR && !extra.handRTarget) pose.handRTarget = [0.385 / sc, armY, 0.17 / sc];
    } else if (hands === "wheel") {
      if (!extra.armL && !extra.handLTarget) pose.handLTarget = [-0.345 / sc, wheelY, 0.15 / sc];
      if (!extra.armR && !extra.handRTarget) pose.handRTarget = [0.345 / sc, wheelY, 0.15 / sc];
    } else { // lap: tangan anak di atas cape pangkuan
      if (!extra.armL) pose.armL = [-0.92, 0.22, 0.48];
      if (!extra.armR) pose.armR = [-0.92, 0.22, 0.48];
    }
    person.pose(pose);
    person.hairTrim(0);
  }
  /** Cape dari leher bawah dagu menutup dada+pangkuan, hem di atas lutut. */
  private capeOn(capeMesh: THREE.Group, person: Person, chair: { x: number; z: number; y?: number }, rotY: number) {
    const sc = person.personScale;
    const groupY = person.group.position.y;
    const headY = groupY + 1.40 * sc;
    const seatTop = groupY + 0.48 * sc;
    const collarY = headY - 0.205 * sc;
    // jatuh cape 0.70*skalaCape; hem berhenti sedikit di atas dudukan/lutut
    const capeScale = Math.max(0.45, Math.min(1.02, (collarY - (seatTop + 0.015)) / 0.70));
    capeMesh.visible = true;
    capeMesh.scale.set(0.72 * capeScale, capeScale, 0.98 * capeScale);
    capeMesh.position.set(
      chair.x + Math.sin(rotY) * 0.035, collarY - 0.34 * capeScale,
      chair.z + Math.cos(rotY) * 0.035);
    capeMesh.rotation.set(0, rotY, 0);
  }
  /** Bantal booster + pijakan supaya anak tidak tenggelam di kursi raksasa. */
  private boosterOn(chair: { x: number; z: number; y?: number }, rotY: number) {
    this.booster.visible = true;
    this.booster.position.set(chair.x, (chair.y ?? 0) + 0.565, chair.z);
    this.booster.rotation.y = rotY;
    this.stepBox.visible = true;
    this.stepBox.scale.set(1, 1.72, 1);
    this.stepBox.position.set(
      chair.x + Math.sin(rotY) * 0.31, chair.y ?? 0,
      chair.z + Math.cos(rotY) * 0.31);
    this.stepBox.rotation.y = rotY;
  }
  /**
   * Hero mencukur seperti tukang cukur asli: berdiri di SAMPING/BELAKANG-SAMPING
   * pelanggan, sisir mengangkat helai rambut di kulit kepala atas/samping,
   * gunting memotong ujung helai DI ATAS sisir, bilah menjauhi wajah.
   * Berfase per seksi rambut (samping -> atas -> belakang-samping):
   * melangkah pindah -> sisir naik mengangkat tuft -> gunting buka-tutup 3x
   * -> rambut jatuh dari titik gunting ke cape/lantai, tumpukan bertambah.
   * side = sisi hero relatif pelanggan (+1 kanan pelanggan, -1 kiri).
   */
  private cutting(u: number, lf: number, chair: { x: number; z: number; y?: number }, chairRot: number,
    person: Person, a0 = 0.15, a1 = 0.95, side = 1, hairColor = "#2b211c") {
    const p = clamp01((u - a0) / Math.max(0.0001, a1 - a0));
    const sc = person.personScale;
    const floorY = chair.y ?? 0;
    const fwd = { x: Math.sin(chairRot), z: Math.cos(chairRot) };
    const rgt = { x: Math.cos(chairRot), z: -Math.sin(chairRot) };
    const headC = V3(chair.x, person.group.position.y + 1.40 * sc, chair.z);
    const seatTop = person.group.position.y + 0.48 * sc;
    // seksi rambut: arah kulit kepala (kanan, atas, depan) ternormalisasi
    // + posisi berdiri hero (kanan, depan) relatif kursi, sebelum dikali side.
    const sections = [
      { scalp: [0.78, 0.52, 0.10], hero: [0.72, 0.04] },   // samping di atas telinga
      { scalp: [0.38, 0.92, -0.08], hero: [0.72, -0.16] }, // atas kepala
      { scalp: [0.58, 0.48, -0.68], hero: [0.56, -0.54] }, // belakang-samping
    ];
    const nSec = sections.length;
    const secF = Math.min(nSec - 0.0001, p * nSec);
    const sec = Math.floor(secF), q = secF - sec; // q: fase dalam seksi 0..1
    const S = sections[sec], Sprev = sections[Math.max(0, sec - 1)];
    const heroPosAt = (h: number[]) => V3(
      chair.x + (rgt.x * h[0] * side + fwd.x * h[1]),
      floorY,
      chair.z + (rgt.z * h[0] * side + fwd.z * h[1]));
    // fase melangkah pindah seksi (q<0.22): langkah kecil nyata + bob + ayun kaki
    const stepT = seg(q, 0, 0.22);
    const heroPos = heroPosAt(Sprev.hero).lerp(heroPosAt(S.hero), sec === 0 ? 1 : stepT);
    const stepping = sec > 0 && q < 0.22;
    const bob = stepping ? Math.abs(Math.sin(q * Math.PI * 4)) * 0.03 : 0;
    const heroRot = Math.atan2(headC.x - heroPos.x, headC.z - heroPos.z);
    // titik kulit kepala seksi ini + arah keluar
    const sd = V3(S.scalp[0] * side, S.scalp[1], S.scalp[2]).normalize();
    const scalpW = headC.clone().add(V3(
      (rgt.x * sd.x + fwd.x * sd.z) * 0.295 * sc,
      sd.y * 0.30 * sc,
      (rgt.z * sd.x + fwd.z * sd.z) * 0.295 * sc));
    const outW = V3(rgt.x * sd.x + fwd.x * sd.z, sd.y, rgt.z * sd.x + fwd.z * sd.z).normalize();
    // fase sisir mengangkat helai (q 0.22..0.45), tahan saat gunting, lepas di akhir
    const lift = seg(q, 0.22, 0.45) * (1 - seg(q, 0.86, 0.98));
    const tuftBase = scalpW.clone().addScaledVector(outW, 0.03);
    const tuftTip = tuftBase.clone().add(V3(outW.x * 0.13, 0.115, outW.z * 0.13).multiplyScalar(0.4 + lift * 0.6));
    // tangan sisir (kiri hero) di pangkal helai; tangan gunting (kanan) di luar-atas tuft
    const outH = V3(outW.x, 0, outW.z);
    if (outH.lengthSq() < 0.01) outH.set(rgt.x * side, 0, rgt.z * side);
    outH.normalize();
    const combHand = tuftBase.clone().addScaledVector(outH, 0.06).add(V3(0, -0.05 + lift * 0.08, 0));
    const snipPhase = seg(q, 0.45, 0.86);
    const snipOsc = Math.sin(snipPhase * Math.PI * 6); // 3x buka-tutup
    const scisHand = tuftTip.clone()
      .addScaledVector(outH, 0.185 - Math.max(0, snipOsc) * 0.025 * (q > 0.45 && q < 0.86 ? 1 : 0))
      .add(V3(0, 0.015, 0));
    // saat melangkah, tangan turun menjauhi kepala pelanggan
    if (stepping) { combHand.y -= 0.34; scisHand.y -= 0.30; }
    const toLocal = (w: THREE.Vector3): [number, number, number] => {
      const dx = w.x - heroPos.x, dz = w.z - heroPos.z;
      const c = Math.cos(heroRot), sn = Math.sin(heroRot);
      return [c * dx - sn * dz, w.y - floorY, sn * dx + c * dz];
    };
    this.show(this.hero);
    const legSwing = stepping ? Math.sin(q * Math.PI * 4) * 0.4 : 0;
    this.hero.pose({
      x: heroPos.x, z: heroPos.z, y: floorY + bob, rotY: heroRot, lean: 0.15,
      expr: "senyum", headPitch: 0.34, headYaw: side * 0.10,
      handLTarget: toLocal(combHand), handRTarget: toLocal(scisHand),
      legL: [0.14 + legSwing, 0.10], legR: [-0.16 - legSwing, 0.12],
    });
    // sisir: gigi masuk ke helai, punggung sisir di tangan; miring mengikuti kulit kepala
    this.attach(this.combP, this.hero, "L", 0, 0, 0);
    this.combP.scale.setScalar(1.15);
    this.combP.position.copy(combHand);
    {
      const xA = outH.clone().negate();              // gigi (+x lokal) masuk ke helai
      const zA = V3(0, 1, 0).cross(xA).normalize();
      const yA = xA.clone().cross(zA).normalize();   // punggung sisir tegak
      this.combP.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xA, yA, zA));
      this.combP.rotateX(0.35);
    }
    // gunting: bilah menunjuk ujung helai DI ATAS sisir, menjauhi wajah
    this.attach(this.scis.group, this.hero, "R", 0, 0, 0);
    this.scis.group.scale.setScalar(1.28);
    this.scis.group.position.copy(scisHand);
    const bladeDir = tuftTip.clone().sub(scisHand).normalize();
    this.scis.group.quaternion.setFromUnitVectors(V3(0, 1, 0), bladeDir);
    const open = q > 0.45 && q < 0.86 ? 0.08 + (snipOsc * 0.5 + 0.5) * 0.34 : 0.16;
    this.scis.bladeA.rotation.z = open; this.scis.bladeB.rotation.z = -open;
    // helai rambut terangkat di atas sisir, hilang setelah dipotong
    this.tuft.visible = lift > 0.04 && !stepping;
    if (this.tuft.visible) {
      (this.tuft.material as THREE.MeshStandardMaterial).color.set(hairColor);
      const mid = tuftBase.clone().lerp(tuftTip, 0.55);
      this.tuft.position.copy(mid);
      this.tuft.quaternion.setFromUnitVectors(V3(0, 1, 0),
        tuftTip.clone().sub(tuftBase).normalize());
      const ts = (0.35 + lift * 0.75) * Math.max(0.62, sc);
      this.tuft.scale.set(ts * 1.55, ts, ts * 0.55);
    }
    person.hairTrim(p * 0.9);
    // rambut jatuh DARI titik gunting tiap gunting menutup, mendarat cape/lantai
    const pileColor = hairColor === "#d8d8d8" ? "#8f8f8f" : hairColor;
    for (let i = 0; i < this.hairBits.length; i++) {
      const bit = this.hairBits[i];
      (bit.material as THREE.MeshStandardMaterial).color.set(pileColor);
      const bSec = i % nSec, bSnip = Math.floor(i / nSec) % 3, bVar = Math.floor(i / (nSec * 3));
      const spawn = (bSec + 0.52 + bSnip * 0.13) / nSec;
      if (p < spawn) { bit.visible = false; continue; }
      const fall = clamp01((p - spawn) / 0.055);
      const bs = sections[bSec];
      const bsd = V3(bs.scalp[0] * side, bs.scalp[1], bs.scalp[2]).normalize();
      const from = headC.clone().add(V3(
        (rgt.x * bsd.x + fwd.x * bsd.z) * 0.32 * sc, bsd.y * 0.30 * sc + 0.14,
        (rgt.z * bsd.x + fwd.z * bsd.z) * 0.32 * sc));
      const onCape = (i % 2 === 0);
      const land = onCape
        ? V3(chair.x + fwd.x * 0.30 + rgt.x * side * (0.10 + bVar * 0.07), seatTop + 0.13,
             chair.z + fwd.z * 0.30 + rgt.z * side * (0.10 + bVar * 0.07))
        : V3(chair.x + rgt.x * side * (0.48 + bVar * 0.10) + fwd.x * (0.05 + bSnip * 0.14), floorY + 0.03,
             chair.z + rgt.z * side * (0.48 + bVar * 0.10) + fwd.z * (0.05 + bSnip * 0.14));
      bit.visible = true;
      bit.position.copy(from.lerp(land, fall));
      bit.position.y += Math.sin(fall * Math.PI) * 0.05 - fall * fall * 0.02;
      bit.rotation.set(fall * 4 + i, i * 1.7, fall * 3);
    }
    // tumpukan rambut bertambah di lantai samping kursi + di cape pangkuan
    for (let i = 0; i < this.piles.length; i++) {
      const pile = this.piles[i];
      (pile.material as THREE.MeshStandardMaterial).color.set(pileColor);
      const grow = clamp01(p * 1.15 - i * 0.16);
      pile.visible = grow > 0.03;
      if (!pile.visible) continue;
      if (i === 3) {
        pile.position.set(chair.x + fwd.x * 0.31 + rgt.x * side * 0.12, seatTop + 0.115,
          chair.z + fwd.z * 0.31 + rgt.z * side * 0.12);
        pile.scale.set(0.34 * grow, 0.12 * grow, 0.34 * grow);
      } else {
        pile.position.set(
          chair.x + rgt.x * side * (0.52 + i * 0.13) + fwd.x * (0.02 + i * 0.16), floorY + 0.015,
          chair.z + rgt.z * side * (0.52 + i * 0.13) + fwd.z * (0.02 + i * 0.16));
        pile.scale.set(0.58 * grow, 0.16 * grow, 0.58 * grow);
      }
    }
    void lf;
  }
  private flagWave(lf: number) {
    const pos = this.flagP.cloth.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      pos.setZ(i, Math.sin(lf * 0.45 + x * 7) * 0.055 * (x + 0.26));
    }
    pos.needsUpdate = true;
  }
  private guardPose(x: number, z: number, rotY: number, lf: number, expr: Pose["expr"] = "serius") {
    this.show(this.hero);
    const wave = Math.sin(lf * 0.32) * 0.35;
    this.hero.pose({
      x, z, rotY, lean: 0.05, expr, headYaw: Math.sin(lf * 0.06) * 0.35,
      armR: [-2.45 + wave * 0.4, 0.55, 0.25], armL: [-1.35, 0.85, 0.15],
      legL: [0.18, 0.08], legR: [-0.20, 0.10],
    });
    this.attach(this.flagP.group, this.hero, "R", 0, 0, -0.25 + wave * 0.3);
    this.flagWave(lf);
  }
  private sirenOn(lf: number, on = true) {
    for (const sp of [this.w.speaker, this.w.speaker2]) {
      sp.reflector.rotation.y = lf * 0.55;
      (sp.lamp.material as THREE.MeshStandardMaterial).emissiveIntensity = on ? 1.5 + Math.sin(lf * 0.55) * 0.9 : 0.2;
    }
  }

  update(frame: number, camera: THREE.PerspectiveCamera) {
    const { beat, lf, u } = beatLocal(frame);
    this.hideAll();
    // suasana: siang cerah; beat kilas balik 7 sedikit keemasan
    const golden = beat === 7;
    this.sun.color.set(golden ? 0xffd9a0 : 0xfff2d8);
    this.sun.intensity = golden ? 2.3 : 2.6;
    this.hemi.intensity = golden ? 0.8 : 0.95;
    this.w.jarKiosk.fill.scale.y = beat < 13 ? 0.25 : beat < 14 ? lerp(0.25, 0.75, u) : 0.8;
    this.w.jarKiosk.fill.position.y = 0.20 * this.w.jarKiosk.fill.scale.y + 0.02;
    for (let i = 0; i < this.w.clouds.length; i++)
      this.w.clouds[i].position.x += Math.sin(frame * 0.001 + i) * 0.002;
    const blink = (frame % 97) < 4 ? 1 : 0;
    const cam = (px: number, py: number, pz: number, lx: number, ly: number, lz: number) => {
      // drift mikro kamera tangan (±1,5 cm) supaya hold tidak beku; bukan pan/zoom filler
      camera.position.set(px + Math.sin(frame * 0.045) * 0.016, py + Math.sin(frame * 0.037 + 1.3) * 0.011, pz);
      camera.lookAt(lx, ly, lz);
    };
    const KCHAIR = { x: -2.55, z: 0.55, y: 0.12 };
    const RCHAIR = { x: 40.1, z: -0.7, y: 0 };
    const GUARD = { x: 0.35, z: -0.55 };

    switch (beat) {
      case 1: { // cukur -> dengar kereta -> lari ke rel
        this.seated(this.cust, KCHAIR, 0.85, u < 0.6 ? "senyum" : "kaget");
        this.capeOn(this.capeK, this.cust, KCHAIR, 0.85);
        if (u < 0.60) {
          this.cutting(u, lf, KCHAIR, 0.85, this.cust, 0.05, 0.58, -1);
          cam(-0.85, 1.72, 4.2, -2.75, 0.95, 0.45);
        } else if (u < 0.72) {
          this.show(this.hero);
          this.hero.pose({ x: -1.95, z: 0.75, rotY: 1.15, expr: "kaget", headYaw: 0.5, armR: [-2.2, 0.3, 1.9], armL: [0.1, 0.3, 0.4], lean: 0.08 });
          this.attach(this.scis.group, this.hero, "R", 1.6, 0, 0.2);
          this.trainPass(u, 0.60, 1.25, 20, 6);
          cam(-0.35, 1.70, 3.7, -1.9, 1.0, 0.4);
        } else {
          this.walk(this.hero, u, 0.72, 1.0, P(-1.95, 0.75), P(GUARD.x, GUARD.z), Math.PI / 2 + 0.25,
            { expr: "serius", lean: 0.30, armR: [-1.2, 0.4, 0.4] }, 11);
          this.attach(this.flagP.group, this.hero, "R", 0, 0, -0.2); this.flagWave(lf);
          this.trainPass(u, 0.60, 1.30, 20, 2);
          const hx = this.hero.group.position.x;
          cam(hx + 1.9, 1.75, 3.6, hx - 0.3, 0.95, 0.1);
        }
        break;
      }
      case 2: { // perkenalan Pak Siswanto depan kios
        this.seated(this.cust, KCHAIR, 0.85, "senyum"); this.capeOn(this.capeK, this.cust, KCHAIR, 0.85);
        this.show(this.hero);
        const wave = pulse(u, 0.15, 0.55);
        this.hero.pose({
          x: -1.55, z: 1.05, rotY: 0.25, expr: "senyum", blink,
          armR: [-2.5 * wave + 0.1 * (1 - wave), 0.6, 0.3 + Math.sin(lf * 0.4) * 0.25 * wave],
          armL: [-0.7, 0.5, 0.9], legL: [0.08, 0.06], legR: [-0.08, 0.06],
        });
        this.attach(this.scis.group, this.hero, "L", 1.7, 0, 0.2);
        cam(0.55, 1.78, 4.35, -1.95, 1.05, 0.55);
        break;
      }
      case 3: { // kios cuma 10 meter dari perlintasan tanpa palang (wide 1)
        this.seated(this.cust, KCHAIR, 0.85, "netral"); this.capeOn(this.capeK, this.cust, KCHAIR, 0.85);
        this.walk(this.hero, u, 0.12, 0.72, P(-1.8, 0.9), P(0.1, -0.35), Math.PI / 2,
          { expr: "serius", armR: [-1.5, 0.25, 0.05] });
        if (u >= 0.72) this.hero.pose({ x: 0.1, z: -0.35, rotY: 0.9, expr: "serius", armR: [-1.55, 0.2, 0.05], armL: [-0.9, 0.7, 0.2], headYaw: 0.4 });
        cam(1.15, 2.15, 5.6, -0.9, 0.95, -0.5);
        break;
      }
      case 4: { // rel memotong jalan warga: motor+angkot+pejalan kaki melintas
        const mz = lerp(4.6, -5.2, seg(u, 0.05, 0.8));
        this.motorAt(ROAD_X - 0.72, mz, Math.PI / 2, -u * 26);
        const az = lerp(-5.6, 3.4, seg(u, 0.18, 0.95));
        this.carAt("angkot", ROAD_X + 0.78, az, -Math.PI / 2);
        this.walk(this.ped, u, 0.1, 0.9, P(3.35, 0.9), P(0.35, -1.15), -Math.PI / 2 - 0.35, { expr: "netral" });
        this.show(this.hero);
        this.hero.pose({ x: -0.55, z: 0.55, rotY: 1.25, expr: "serius", armL: [-0.8, 0.45, 1.15], armR: [-0.8, 0.45, 1.15], headYaw: Math.sin(u * 6) * 0.4 });
        cam(-1.95, 2.0, 5.05, 0.9, 0.9, -0.8);
        break;
      }
      case 5: { // mencukur sejak 2006, hafal bunyi kereta
        this.seated(this.cust, KCHAIR, 0.85, "senyum"); this.capeOn(this.capeK, this.cust, KCHAIR, 0.85);
        if (u < 0.68) { this.cutting(u, lf, KCHAIR, 0.85, this.cust, 0.05, 0.66, -1); cam(-1.3, 1.84, 4.3, -2.65, 0.95, 0.5); }
        else {
          this.show(this.hero);
          this.hero.pose({ x: -1.9, z: 0.85, rotY: 1.0, expr: "lega", headYaw: 0.55, armR: [-2.25, 0.25, 2.0], armL: [-0.4, 0.4, 0.6] });
          this.attach(this.scis.group, this.hero, "L", 1.6, 0, 0.2);
          this.trainPass(u, 0.62, 1.35, 19, 4);
          cam(-0.2, 1.72, 3.8, -1.85, 1.0, 0.45);
        }
        break;
      }
      case 6: { // waswas kecelakaan: motor ngebut mendekat rel lalu melambat
        this.seated(this.cust, KCHAIR, 0.85, "netral"); this.capeOn(this.capeK, this.cust, KCHAIR, 0.85);
        const mz = lerp(4.8, -0.15, seg(u, 0.15, 0.85));
        this.motorAt(ROAD_X - 0.72, mz, Math.PI / 2, -u * 30, u > 0.7 ? "kaget" : "serius");
        this.show(this.hero);
        const wring = Math.sin(lf * 0.5) * 0.18;
        this.hero.pose({
          x: -1.15, z: 0.65, rotY: 1.05, expr: "sedih", lean: 0.14, headYaw: 0.35,
          armL: [-1.15 + wring, 0.12, 0.85], armR: [-1.15 - wring, 0.12, 0.85],
        });
        cam(-1.5, 1.88, 5.15, -0.35, 0.95, -0.2);
        break;
      }
      case 7: { // kilas balik: angkot berhenti miring dekat rel, kereta lewat, warga menolong (tanpa tabrakan tampil)
        const az = lerp(2.6, -0.55, seg(u, 0.05, 0.42));
        this.carAt("angkot", ROAD_X + 0.72, az, -Math.PI / 2 + seg(u, 0.3, 0.45) * 0.16);
        this.w.angkotG.rotation.z = seg(u, 0.35, 0.5) * 0.045;
        this.trainPass(u, 0.38, 1.05, 18, -20);
        this.show(this.hero, this.crowd1, this.ped);
        const shock = pulse(u, 0.38, 0.72);
        this.hero.pose({
          x: 0.15, z: 0.35, rotY: 1.2, expr: u < 0.72 ? "kaget" : "lega", lean: 0.12,
          armL: [-2.7 * shock - 0.4 * (1 - shock), 0.5, 0.7], armR: [-2.7 * shock - 0.4 * (1 - shock), 0.5, 0.7],
        });
        this.crowd1.pose({ x: 3.15, z: 0.75, rotY: -1.1, expr: u < 0.7 ? "kaget" : "lega", armL: [-1.9, 0.6, 0.4], armR: [-0.5, 0.4, 0.5] });
        this.ped.pose({ x: 3.35, z: -0.15, rotY: -1.3, expr: u < 0.7 ? "kaget" : "lega", armL: [-1.6, 0.7, 0.9], armR: [-1.6, 0.7, 0.9] });
        cam(4.15, 2.0, 5.4, 0.85, 0.9, -0.7);
        break;
      }
      case 8: { // tak bisa cuma menonton: bangkit dari kursi cukur, keluar
        this.walk(this.hero, u, 0.42, 0.95, P(-2.5, 0.62, 0.12), P(-0.5, 0.35, 0), Math.PI / 2, { expr: "serius", lean: 0.18 });
        if (u < 0.42) {
          const rise = seg(u, 0.25, 0.42);
          this.hero.pose({
            x: -2.55, z: 0.55, y: 0.445 - rise * 0.325, rotY: 0.9, sit: 1 - rise, expr: "serius", lean: 0.22 * (1 - rise),
            armL: [-0.9, 0.5, 0.5], armR: [-0.9, 0.5, 0.5],
          });
        }
        this.attach(this.flagP.group, this.hero, "R", 0, 0, -0.15); this.flagWave(lf);
        cam(lerp(-0.25, 0.65, u), 1.78, 4.75, lerp(-2.0, -1.15, u), 0.95, 0.45);
        break;
      }
      case 9: { // kereta mendekat, keluar mengatur pengguna jalan
        this.trainPass(u, 0.05, 1.45, 21, 3);
        this.walk(this.hero, u, 0.08, 0.58, P(-1.7, 0.7), P(GUARD.x, GUARD.z), Math.PI / 2 + 0.2, { expr: "serius", lean: 0.28 }, 11);
        if (u >= 0.58) this.guardPose(GUARD.x, GUARD.z, 0.55, lf);
        else { this.attach(this.flagP.group, this.hero, "R", 0, 0, -0.2); this.flagWave(lf); }
        const mz = lerp(5.0, 1.55, seg(u, 0.35, 0.95));
        this.motorAt(ROAD_X - 0.72, mz, Math.PI / 2, -u * 18);
        cam(3.15, 1.82, 4.0, 0.55, 0.95, -0.45);
        break;
      }
      case 10: { // tahan motor+mobil, pejalan kaki aba-aba, kereta lewat
        this.guardPose(GUARD.x, GUARD.z, 0.45, lf);
        const mz = lerp(3.4, 0.95, seg(u, 0.05, 0.45));
        this.motorAt(ROAD_X - 0.72, mz, Math.PI / 2, -seg(u, 0.05, 0.45) * 12, u > 0.45 ? "netral" : "kaget");
        const cz = lerp(5.4, 2.35, seg(u, 0.12, 0.55));
        this.carAt("car", ROAD_X + 0.78, cz, Math.PI / 2, -seg(u, 0.12, 0.55) * 9);
        this.walk(this.ped, u, 0.05, 0.5, P(3.3, 1.5), P(3.05, 0.15), Math.PI + 0.2, { expr: "netral" });
        if (u >= 0.5) this.ped.pose({ x: 3.05, z: 0.15, rotY: -0.7, expr: "netral", armL: [-2.3, 0.4, 0.3], armR: [0.1, 0.25, 0.3] });
        this.trainPass(u, 0.42, 1.02, 17, -22);
        cam(-1.85, 2.05, 4.75, 1.05, 0.9, -0.6);
        break;
      }
      case 11: { // bukan petugas: pos kosong, hero angkat bahu
        this.show(this.hero, this.official);
        const shrug = pulse(u, 0.35, 0.8);
        this.hero.pose({
          x: 0.1, z: 0.15, rotY: 0.35, expr: "netral", headRoll: shrug * 0.12,
          armL: [-0.5 - shrug * 0.7, 0.75, 0.9], armR: [-0.5 - shrug * 0.7, 0.75, 0.9],
        });
        this.attach(this.flagP.group, this.hero, "R", 0, 0, -0.35); this.flagWave(lf);
        // petugas resmi hanya lewat jauh di jalan, tidak berhenti
        this.walk(this.official, u, 0.05, 0.95, P(3.35, 2.6), P(3.35, -4.6), Math.PI, { expr: "netral" });
        cam(2.35, 1.78, 4.1, 0.55, 0.95, -0.35);
        break;
      }
      case 12: { // sukarela tanpa bayaran: jaga sendiri, kantong kosong
        this.guardPose(GUARD.x, GUARD.z, 0.5, lf);
        this.motorAt(ROAD_X - 0.72, 1.0, Math.PI / 2, 0, "netral");
        this.trainPass(u, 0.30, 0.98, 17, -22);
        if (u > 0.78) {
          this.hero.pose({ x: GUARD.x, z: GUARD.z, rotY: 0.35, expr: "senyum", armL: [-0.7, 0.55, 1.5], armR: [-0.7, 0.55, 1.5], headPitch: 0.25 });
          this.attach(this.wallet, this.hero, "R", 0.4, 0, 0.2);
          this.flagP.group.visible = false;
        }
        cam(-1.15, 1.80, 4.2, 0.75, 0.95, -0.55);
        break;
      }
      case 13: { // sisihkan uang hasil cukur ke toples
        this.seated(this.cust, KCHAIR, 0.85, "senyum"); this.capeOn(this.capeK, this.cust, KCHAIR, 0.85);
        if (u < 0.45) { this.cutting(u, lf, KCHAIR, 0.85, this.cust, 0.05, 0.43, -1); cam(-0.75, 1.72, 3.9, -2.6, 0.95, 0.5); }
        else {
          this.show(this.hero);
          const put = seg(u, 0.55, 0.85);
          this.hero.pose({
            x: lerp(-1.95, -1.72, put), z: lerp(0.8, 0.42, put), rotY: lerp(0.7, 0.15, put), expr: "senyum",
            armR: [-1.12 - put * 0.32, 0.3, 0.35], armL: [-0.9, 0.4, 0.8], headPitch: 0.28,
          });
          if (u < 0.88) this.attach(this.money, this.hero, "R", -0.5, 0, 0.1);
          cam(0.35, 1.74, 3.75, -1.9, 1.02, 0.45);
        }
        break;
      }
      case 14: { // beli dua speaker sirene + lampu rotary, pasang di tiang
        this.w.speaker.group.visible = true; this.w.speaker2.group.visible = u > 0.55;
        this.sirenOn(lf, u > 0.72);
        if (u < 0.45) {
          this.walk(this.hero, u, 0.05, 0.45, P(-1.6, 0.7), P(-0.25, -0.15), Math.PI / 2, { expr: "serius", armL: [-1.15, 0.25, 0.5], armR: [-1.15, 0.25, 0.5], lean: 0.14 });
          this.speakerBox.visible = true;
          this.speakerBox.position.set(this.hero.group.position.x + 0.42, 0.78, this.hero.group.position.z + 0.05);
          this.speakerBox.rotation.y = 0.5;
        } else {
          this.show(this.hero);
          const lift = seg(u, 0.45, 0.78);
          this.hero.pose({
            x: -0.28, z: -0.18, rotY: 0.85, expr: "serius", lean: 0.10,
            armL: [-2.35, 0.35, 0.35], armR: [-2.55 + Math.sin(lf * 0.6) * 0.12, 0.3, 0.3],
            legL: [0.15, 0.1], legR: [-0.15, 0.1],
          });
          this.speakerBox.visible = u < 0.62;
          this.speakerBox.position.set(-0.42, lerp(0.85, 2.05, lift), -0.45);
          this.speakerBox.rotation.y = 0.3;
        }
        cam(2.5, 1.95, 4.15, 0.15, 1.15, -0.6);
        break;
      }
      case 15: { // biaya 1,5 juta: tumpukan uang di meja -> alat
        this.show(this.hero, this.crowd1);
        const count = Math.sin(lf * 0.55) * 0.16;
        this.hero.pose({
          x: -2.15, z: 0.95, rotY: 0.55, expr: "netral", lean: 0.20, headPitch: 0.38,
          armR: [-1.25 + count, 0.3, 0.45], armL: [-1.05, 0.35, 0.7],
        });
        this.money.visible = true; this.money.position.set(-1.78, 0.83, 0.55); this.money.rotation.y = 0.4;
        this.money2.visible = true; this.money2.position.set(-1.58, 0.83, 0.72); this.money2.rotation.y = -0.3;
        this.speakerBox.visible = true; this.speakerBox.position.set(-1.35, 1.10, 0.30); this.speakerBox.rotation.y = 0.5;
        this.crowd1.pose({ x: -0.85, z: 0.95, rotY: -0.75, expr: "netral", armL: [-0.8, 0.4, 0.8], armR: [-0.8, 0.4, 0.8] });
        cam(0.5, 1.78, 4.05, -1.7, 0.98, 0.55);
        break;
      }
      case 16: { // tak diganti, dari kantong sendiri
        this.w.speaker.group.visible = true; this.sirenOn(lf, false);
        this.show(this.hero);
        const empty = seg(u, 0.3, 0.65);
        this.hero.pose({
          x: -0.35, z: 0.25, rotY: 0.4, expr: u > 0.65 ? "senyum" : "serius", headPitch: 0.3 * (1 - empty),
          armR: [-1.15, 0.35, 0.5 + empty * 0.4], armL: [-0.85 - empty * 0.75, 0.45, 0.85],
        });
        this.attach(this.wallet, this.hero, "R", 0.5 + empty * 0.9, 0, 0.25);
        this.attach(this.envelope, this.hero, "L", 0.3, 0, -0.2);
        cam(1.95, 1.78, 3.95, -0.25, 0.98, -0.25);
        break;
      }
      case 17: { // viral 2018: warga memotret dengan ponsel
        this.w.speaker.group.visible = true; this.sirenOn(lf, true);
        this.guardPose(GUARD.x, GUARD.z, 0.5, lf, "senyum");
        this.motorAt(ROAD_X - 0.72, 1.05, Math.PI / 2, 0, "senyum");
        this.trainPass(u, 0.35, 1.0, 17, -22);
        this.show(this.crowd1, this.crowd2, this.ped);
        this.crowd1.pose({ x: -0.95, z: 1.35, rotY: 0.75, expr: "senyum", armL: [-1.85, 0.25, 0.25], armR: [-1.85, 0.25, 0.25] });
        this.attach(this.phone1, this.crowd1, "R", -0.25, 0, 0, 0.10);
        this.crowd2.pose({ x: 3.25, z: 1.25, rotY: -0.85, expr: "senyum", armL: [-1.8, 0.3, 0.3], armR: [-1.8, 0.3, 0.3] });
        this.attach(this.phone2, this.crowd2, "L", -0.25, 0, 0, 0.10);
        this.ped.pose({ x: 3.1, z: 0.1, rotY: -0.8, expr: "senyum", armR: [-2.4, 0.5, 0.4 + Math.sin(lf * 0.45) * 0.3], armL: [0.1, 0.25, 0.3] });
        cam(-2.15, 1.92, 4.7, 0.75, 0.95, -0.5);
        break;
      }
      case 18: { // dikelola dinas + KAI: palang resmi dipasang & turun
        this.w.speaker.group.visible = true; this.w.speaker2.group.visible = true; this.sirenOn(lf, true);
        this.w.barrier.group.visible = true;
        this.w.barrier.arm.rotation.z = -seg(u, 0.35, 0.7) * (Math.PI / 2 - 0.04) + (Math.PI / 2 - 0.04) * 0 + seg(u, 0, 0.01) * 0;
        // arm mulai tegak (rotasi z ~ -80deg mengangkat ujung +x ke atas setelah rotY PI) lalu turun horizontal
        this.w.barrier.arm.rotation.z = lerp(1.42, 0.02, seg(u, 0.35, 0.72));
        this.show(this.official, this.kai, this.hero);
        this.official.pose({ x: 2.68, z: 0.05, rotY: -0.5, expr: "serius", armR: [-1.5, 0.3, 0.3], armL: [0.1, 0.3, 0.4] });
        this.kai.pose({ x: 3.08, z: 0.72, rotY: -0.9, expr: "serius", armL: [-1.3, 0.4, 0.5], armR: [-0.6, 0.4, 0.6] });
        this.hero.pose({ x: 2.35, z: 1.95, rotY: -0.6, expr: "lega", armL: [-0.75, 0.45, 1.1], armR: [-0.75, 0.45, 1.1] });
        this.motorAt(ROAD_X - 0.72, 1.55, Math.PI / 2, 0, "netral");
        this.trainPass(u, 0.55, 1.15, 16, -14);
        cam(5.0, 2.1, 6.3, 0.75, 0.9, -0.7);
        break;
      }
      case 19: { // sudah dikelola, kebaikan tak berhenti: kembali ke kios ambil gunting
        this.w.barrier.group.visible = true; this.w.barrier.arm.rotation.z = 0.02;
        this.w.speaker.group.visible = true; this.sirenOn(lf, true);
        this.seated(this.cust, KCHAIR, 0.85, "senyum"); this.capeOn(this.capeK, this.cust, KCHAIR, 0.85);
        this.walk(this.hero, u, 0.08, 0.78, P(0.35, 0.25), P(-1.85, 0.85), -Math.PI / 2 + 0.3, { expr: "senyum" });
        if (u >= 0.78) {
          this.hero.pose({ x: -1.85, z: 0.85, rotY: -0.6, expr: "senyum", armR: [-1.5, 0.35, 0.5], armL: [-1.2, 0.4, 0.7], lean: 0.12 });
          this.attach(this.scis.group, this.hero, "R", 1.8, 0, 0.2);
          this.attach(this.combP, this.hero, "L", 1.4, 0, -0.3);
        }
        cam(lerp(0.8, 0.05, u), 1.82, 4.4, lerp(-1.05, -1.85, u), 0.98, 0.25);
        break;
      }
      case 20: { // 2024 gunting bekerja gratis di panti
        this.seated(this.elder, RCHAIR, 0.3, "senyum"); this.capeOn(this.capeR, this.elder, RCHAIR, 0.3);
        if (u < 0.35) {
          this.walk(this.hero, u, 0.03, 0.35, P(38.6, 1.5), P(39.35, 0.15), 2.55, { expr: "senyum", armL: [-0.55, 0.3, 0.7] });
          this.attach(this.bagP, this.hero, "R", 0, 0, 0.08);
        } else this.cutting(u, lf, RCHAIR, 0.3, this.elder, 0.38, 0.97, 1, "#d8d8d8");
        this.show(this.kid1, this.kid2);
        this.kid1.pose({ x: 41.35, z: 0.35, rotY: -0.85, expr: "senyum", armL: [-0.6, 0.35, 0.8], armR: [-0.6, 0.35, 0.8] });
        this.kid2.pose({ x: 41.75, z: 0.95, rotY: -0.95, expr: "netral", armR: [-2.2, 0.5, 0.5 + Math.sin(lf * 0.4) * 0.25], armL: [0.1, 0.3, 0.3] });
        cam(42.65, 1.85, 3.85, 40.1, 1.0, -0.55);
        break;
      }
      case 21: { // lansia, difabel, anak yatim bergantian dicukur
        const phase = u < 0.36 ? 0 : u < 0.7 ? 1 : 2;
        if (phase === 0) {
          this.seated(this.elder, RCHAIR, 0.3, "senyum"); this.capeOn(this.capeR, this.elder, RCHAIR, 0.3);
          this.cutting(u, lf, RCHAIR, 0.3, this.elder, 0.03, 0.34, -1, "#d8d8d8");
          cam(38.15, 1.72, 3.3, 40.1, 1.0, -0.6);
        } else if (phase === 1) {
          const WCH = { x: 38.3, z: -0.55, y: 0 };
          this.seated(this.wheelMan, WCH, 0.25, "senyum", {}, { seatTop: 0.535, hands: "wheel" });
          this.capeOn(this.capeR, this.wheelMan, WCH, 0.25);
          this.cutting(u, lf, WCH, 0.25, this.wheelMan, 0.38, 0.68, 1);
          cam(40.75, 1.78, 3.65, 38.55, 0.92, -0.5);
        } else {
          this.boosterOn(RCHAIR, 0.3);
          this.seated(this.kid1, RCHAIR, 0.3, "senyum", {}, { seatTop: 0.845, hands: "lap" });
          this.capeOn(this.capeR, this.kid1, RCHAIR, 0.3);
          this.cutting(u, lf, RCHAIR, 0.3, this.kid1, 0.72, 0.97, 1);
          cam(38.15, 1.72, 3.25, 40.1, 0.95, -0.6);
        }
        break;
      }
      case 22: { // tiap Jumat ke panti asuhan & graha lansia, antre maju
        this.boosterOn(RCHAIR, 0.3);
        this.seated(this.kid2, RCHAIR, 0.3, "senyum", {}, { seatTop: 0.845, hands: "lap" });
        this.capeOn(this.capeR, this.kid2, RCHAIR, 0.3);
        this.cutting(u, lf, RCHAIR, 0.3, this.kid2, 0.25, 0.97, 1);
        const adv = seg(u, 0.45, 0.8);
        this.show(this.kid1, this.elderW);
        this.kid1.pose({ x: lerp(41.9, 41.35, adv), z: lerp(1.6, 0.95, adv), rotY: -0.9, expr: "senyum", armL: [-0.6, 0.35, 0.8], armR: [-0.6, 0.35, 0.8] });
        this.elderW.pose({ x: 42.15, z: 0.35, rotY: -1.0, expr: "netral", armL: [-0.7, 0.4, 0.9], armR: [-0.7, 0.4, 0.9] });
        this.bagP.visible = true; this.bagP.position.set(41.35, 0.48, -1.15); this.bagP.rotation.y = 0.4;
        cam(37.95, 1.78, 3.45, 40.25, 0.98, -0.45);
        break;
      }
      case 23: { // graha difabel: cukur sejajar kursi roda
        const WCH = { x: 38.3, z: -0.55, y: 0 };
        this.seated(this.wheelMan, WCH, 0.25, "senyum", {}, { seatTop: 0.535, hands: "wheel" });
        this.capeOn(this.capeR, this.wheelMan, WCH, 0.25);
        this.cutting(u, lf, WCH, 0.25, this.wheelMan, 0.06, 0.95, 1);
        this.show(this.elder);
        this.elder.pose({ x: 40.05, z: -0.15, rotY: -0.95, expr: "senyum", armL: [-0.7, 0.4, 0.9], armR: [-0.7, 0.4, 0.9] });
        cam(41.2, 1.84, 4.2, 39.05, 0.92, -0.5);
        break;
      }
      case 24: { // penghasilan 3 juta, merasa tak rugi
        this.seated(this.cust, KCHAIR, 0.85, "senyum"); this.capeOn(this.capeK, this.cust, KCHAIR, 0.85);
        this.show(this.hero);
        const count = Math.sin(lf * 0.5) * 0.15;
        this.hero.pose({
          x: -1.72, z: 0.92, rotY: 0.5, expr: u > 0.6 ? "senyum" : "netral", lean: 0.18, headPitch: 0.32,
          armR: [-1.2 + count, 0.3, 0.5], armL: [-1.0, 0.35, 0.75],
        });
        this.money.visible = true; this.money.position.set(-1.72, 0.83, 0.55);
        this.money2.visible = true; this.money2.position.set(-1.52, 0.83, 0.72);
        if (u > 0.68) this.attach(this.envelope, this.hero, "R", 0.3, 0, 0.15);
        cam(0.3, 1.76, 3.8, -1.85, 1.0, 0.5);
        break;
      }
      case 25: { // uang bisa dicari, kebaikan tak ternilai: beri amplop, tanaman tumbuh
        this.show(this.hero, this.elderW);
        const give = seg(u, 0.3, 0.62);
        this.hero.pose({
          x: -0.9, z: 0.75, rotY: 0.95, expr: "senyum", lean: 0.10,
          armR: [lerp(-0.7, -1.45, give), 0.3, 0.4], armL: [-0.85 - give * 0.5, 0.4, 1.15],
        });
        this.elderW.pose({
          x: 0.35, z: 0.35, rotY: -0.82, expr: u > 0.62 ? "senyum" : "netral",
          armL: [lerp(-0.5, -1.35, give), 0.35, 0.4], armR: [lerp(-0.5, -1.35, give), 0.35, 0.4],
        });
        if (u < 0.66) this.attach(this.envelope, this.hero, "R", 0.25, 0, 0.1);
        else this.attach(this.envelope, this.elderW, "L", 0.25, 0, -0.1);
        this.plantPot.visible = true;
        const grow = 0.45 + seg(u, 0.55, 0.95) * 0.85;
        this.plantPot.position.set(-0.28, 0, 1.25); this.plantPot.scale.setScalar(grow);
        cam(1.85, 1.78, 4.0, -0.3, 0.98, 0.45);
        break;
      }
      case 26: { // senyum setelah rapi: cermin dipegangkan (CU sedang)
        this.seated(this.elder, RCHAIR, 0.3, "senyum", { armR: [-2.15, 0.5, 0.35], headYaw: Math.sin(lf * 0.07) * 0.3 });
        this.capeOn(this.capeR, this.elder, RCHAIR, 0.3);
        this.show(this.hero);
        this.hero.pose({
          x: 40.95, z: 0.05, rotY: -1.95, expr: "senyum", lean: 0.10,
          armR: [-1.55, 0.35, 0.45], armL: [-2.35, 0.45, 0.55],
        });
        this.attach(this.mirrorH, this.hero, "R", -0.15, 0, 0, 0.05);
        cam(38.05, 1.68, 3.35, 40.45, 1.02, -0.45);
        break;
      }
      case 27: { // orang terlantar lewat, dirayu dicukur
        if (u < 0.45) {
          this.walk(this.homeless, u, 0.03, 0.45, P(2.6, 1.9), P(0.15, 1.15), -Math.PI / 2 - 0.25, { expr: "sedih", lean: 0.16, headPitch: 0.3 });
          this.show(this.hero);
          this.hero.pose({ x: -1.35, z: 0.95, rotY: 1.05, expr: "senyum", armR: [-1.35 + Math.sin(lf * 0.45) * 0.25, 0.45, 0.35], armL: [-0.6, 0.4, 0.7] });
          cam(1.75, 1.80, 4.15, -0.45, 0.95, 0.75);
        } else {
          this.seated(this.homeless, KCHAIR, 0.85, u > 0.75 ? "senyum" : "netral");
          this.capeOn(this.capeK, this.homeless, KCHAIR, 0.85);
          this.cutting(u, lf, KCHAIR, 0.85, this.homeless, 0.5, 0.97, -1, "#4a4038");
          cam(-0.95, 1.76, 3.9, -2.55, 0.95, 0.5);
        }
        break;
      }
      case 28: { // kedua anak diajak ikut belajar berbagi
        this.boosterOn(RCHAIR, 0.3);
        this.seated(this.kid1, RCHAIR, 0.3, "senyum", {}, { seatTop: 0.845, hands: "lap" });
        this.capeOn(this.capeR, this.kid1, RCHAIR, 0.3);
        this.cutting(u, lf, RCHAIR, 0.3, this.kid1, 0.08, 0.95, -1);
        this.show(this.kid3, this.kid4);
        const sweep = Math.sin(lf * 0.42) * 0.35;
        this.kid3.pose({ x: 39.05, z: 0.85, rotY: 0.75, expr: "senyum", lean: 0.28, armL: [-1.15 + sweep, 0.3, 0.35], armR: [-1.35 - sweep, 0.3, 0.35] });
        this.attach(this.broom, this.kid3, "R", 0.85, 0, 0.25);
        this.kid4.pose({ x: 40.72, z: 1.08, rotY: -1.05, expr: "senyum", armL: [-1.25, 0.35, 0.55], armR: [-1.25, 0.35, 0.55] });
        this.attach(this.towel, this.kid4, "R", 0.2, 0, 0.1);
        cam(37.55, 1.86, 3.95, 40.15, 0.92, -0.4);
        break;
      }
      case 29: { // penghargaan dinas sosial: sertifikat berpindah tangan + salaman
        this.show(this.hero, this.socialW, this.kid3, this.kid4);
        const hand = seg(u, 0.35, 0.62);
        this.socialW.pose({
          x: 39.15, z: 0.15, rotY: 1.25, expr: "senyum",
          armR: [lerp(-0.8, -1.45, hand), 0.3, 0.35], armL: [lerp(-0.8, -1.25, hand), 0.35, 0.45],
        });
        this.hero.pose({
          x: 40.25, z: -0.05, rotY: -1.35, expr: "senyum", lean: 0.08,
          armL: [lerp(-0.6, -1.4, hand), 0.35, 0.4], armR: [lerp(-0.6, -1.3, hand), 0.35, 0.45],
        });
        if (u < 0.58) this.attach(this.cert, this.socialW, "R", -0.35, 0.5, 0, 0.12);
        else this.attach(this.cert, this.hero, "L", -0.35, -0.4, 0, 0.12);
        const clap = Math.abs(Math.sin(lf * 0.55)) * 0.3;
        this.kid3.pose({ x: 40.72, z: 0.95, rotY: -0.8, expr: "senyum", armL: [-1.55, 0.12 + clap, 0.4], armR: [-1.55, 0.12 + clap, 0.4] });
        this.kid4.pose({ x: 41.12, z: 0.3, rotY: -1.1, expr: "senyum", armL: [-1.55, 0.12 + (0.3 - clap), 0.4], armR: [-1.55, 0.12 + (0.3 - clap), 0.4] });
        cam(39.45, 1.9, 5.35, 39.9, 1.0, -0.1);
        break;
      }
      case 30: { // penghargaan bukan target: sertifikat ditaruh, lanjut mencukur
        this.seated(this.cust, KCHAIR, 0.85, "senyum"); this.capeOn(this.capeK, this.cust, KCHAIR, 0.85);
        this.cert.visible = true; this.cert.position.set(-1.95, 1.62, 0.08); this.cert.rotation.set(-0.12, 0.25, 0);
        if (u < 0.4) {
          this.show(this.hero);
          const put = seg(u, 0.08, 0.38);
          this.hero.pose({
            x: -1.72, z: 0.62, rotY: 0.25, expr: "senyum",
            armR: [lerp(-1.9, -0.5, put), 0.35, 0.4], armL: [-0.6 - pulse(u, 0.4, 0.7) * 0.7, 0.7, 0.8],
          });
          cam(0.35, 1.76, 3.85, -1.9, 1.05, 0.4);
        } else {
          this.cutting(u, lf, KCHAIR, 0.85, this.cust, 0.45, 0.97, -1);
          cam(-0.7, 1.72, 3.9, -2.6, 0.95, 0.5);
        }
        break;
      }
      case 31: { // dulu menahan orang supaya tak celaka (replay jaga)
        this.guardPose(GUARD.x, GUARD.z, 0.5, lf);
        const mz = lerp(3.6, 0.98, seg(u, 0.05, 0.45));
        this.motorAt(ROAD_X - 0.72, mz, Math.PI / 2, -seg(u, 0.05, 0.45) * 12, "netral");
        const cz = lerp(5.6, 2.4, seg(u, 0.12, 0.55));
        this.carAt("car", ROAD_X + 0.78, cz, Math.PI / 2, -seg(u, 0.12, 0.55) * 9);
        this.trainPass(u, 0.42, 1.02, 17, -22);
        cam(-1.35, 1.84, 4.25, 0.85, 0.92, -0.55);
        break;
      }
      case 32: { // sekarang merapikan rambut yang terlupakan
        this.seated(this.elder, RCHAIR, 0.3, "senyum"); this.capeOn(this.capeR, this.elder, RCHAIR, 0.3);
        this.cutting(u, lf, RCHAIR, 0.3, this.elder, 0.06, 0.95, -1, "#d8d8d8");
        this.show(this.kid2, this.wheelMan);
        this.kid2.pose({ x: 41.5, z: 0.7, rotY: -0.9, expr: "senyum", armL: [-0.6, 0.35, 0.8], armR: [-0.6, 0.35, 0.8] });
        this.seated(this.wheelMan, { x: 38.3, z: -0.55, y: 0 }, 0.25, "netral", {}, { seatTop: 0.535, hands: "wheel" });
        cam(37.5, 1.82, 3.85, 40.05, 0.95, -0.5);
        break;
      }
      default: { // 33 penutup: antara rel & kursi cukur (wide 2)
        this.w.speaker.group.visible = true; this.w.speaker2.group.visible = true; this.sirenOn(lf, true);
        this.w.barrier.group.visible = true; this.w.barrier.arm.rotation.z = 0.02;
        this.seated(this.cust, KCHAIR, 0.85, "senyum"); this.capeOn(this.capeK, this.cust, KCHAIR, 0.85);
        this.show(this.hero, this.kid3, this.kid4, this.ped);
        const wave = Math.sin(lf * 0.35) * 0.3;
        this.hero.pose({
          x: -0.55, z: 0.55, rotY: 0.45, expr: "senyum", blink,
          armR: [-2.35 + wave * 0.35, 0.55, 0.3], armL: [-1.35, 0.5, 0.55],
          legL: [0.12, 0.08], legR: [-0.12, 0.08],
        });
        this.attach(this.flagP.group, this.hero, "R", 0, 0, -0.25 + wave * 0.25); this.flagWave(lf);
        this.attach(this.scis.group, this.hero, "L", 1.8, 0, 0.2);
        this.kid3.pose({ x: -1.45, z: 1.25, rotY: 0.35, expr: "senyum", armR: [-2.4, 0.5, 0.5 + Math.sin(lf * 0.45) * 0.3], armL: [0.1, 0.3, 0.3] });
        this.kid4.pose({ x: 0.35, z: 1.3, rotY: 0.2, expr: "senyum", armL: [-2.4, 0.5, 0.5 + Math.cos(lf * 0.45) * 0.3], armR: [0.1, 0.3, 0.3] });
        this.ped.pose({ x: 3.1, z: 0.35, rotY: -0.6, expr: "senyum", armR: [-2.35, 0.5, 0.5 + Math.sin(lf * 0.4 + 1) * 0.3], armL: [0.1, 0.3, 0.3] });
        this.motorAt(ROAD_X - 0.72, 1.25, Math.PI / 2, 0, "senyum");
        this.trainPass(u, 0.25, 0.98, 16, -21);
        const pull = seg(u, 0.55, 1.0);
        cam(lerp(1.15, 1.5, pull), lerp(2.05, 2.35, pull), lerp(6.6, 7.5, pull), -1.3, 0.95, -0.3);
        break;
      }
    }
    void clamp01; void ease; void V3;
  }
}
