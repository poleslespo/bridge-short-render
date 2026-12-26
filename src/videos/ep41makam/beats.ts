// Koreografi 33 beat Ep.41 v2 — PERBAIKAN TRANSISI (keluhan Rangga 27 Des:
// "per frame ganti²nya keliatan banget, aneh, gjls").
//
// Diagnosis v1: tiap beat hideAll() + pose/kamera/cahaya absolut -> di batas
// beat seluruh frame lompat (frame-diff batas 30-58 vs median intra-beat
// 0,59), tokoh teleport jongkok<->berdiri, aktor pendukung pop-in/out,
// makam disusun ulang, mood cahaya ganti sekejap; di dalam beat fase
// u<0.48/else juga snap (diff intra s.d. 27).
//
// Perbaikan v2 (kontinuitas, bukan crossfade ffmpeg):
// 1. Layout makam TETAP sepanjang episode (ibu -2.15, A muslim -0.85,
//    B keramik 0.45, C salib 1.65, D 2.75 khusus wide) — set tidak pernah
//    disusun ulang; makam tetangga selalu terlihat dgn keadaan wajar.
// 2. Kamera preset satu sumbu (A/B/C/CU/WIDE/ROOM) + kamera & cahaya
//    MELUNCUR easeInOut 14 frame ke framing beat berikut (bukan jump cut).
// 3. Pose tokoh/prop/keadaan makam DIMORPH 12-14 frame menjembatani batas
//    beat dan batas fase di dalam beat (snapshot state -> blend transform):
//    jongkok->berdiri, pindah titik kerja, ekspresi, prop di tangan semua
//    berinterpolasi; aktor masuk/keluar meluncur dari/tepi frame dgn bob
//    langkah; prop kecil tumbuh/menyusut di tangan/tanah, bukan pop.
// 4. Aktor pendukung masuk BERJALAN (walk-in) di awal beat-nya.
// 5. Gestur diperlambat (sikat/gunting/typing tidak lagi 4Hz bergetar),
//    kedip halus, envelope jalan mulai/berhenti lembut (people.walkPose).
// 6. Cut keras hanya ganti lokasi ruang<->makam (beat 27 & 29), posisi
//    layar hero dijaga mirip. Semua murni fungsi frame (aman chunk farm).
import * as THREE from "three";
import { Person, Pose, clamp01, ease, lerp, seg, pulse, mat, mesh, V3 } from "./people";
import {
  buildWorld, WorldParts, GraveParts, broom, shears, brush, marker, backpack,
  flowerBasket, jerrycan, tripodPhone, phoneProp, moneyStack,
} from "./world";
import { beatLocal, BEAT_START, BEAT_FRAMES } from "./timing";

const TRANS = 14; // frame jembatan antar beat
const INTRA = 12; // frame jembatan antar fase di dalam beat
// Batas fase intra-beat (beat, u switch) yang di v1 snap: dimorph INTRA frame.
const INTRA_SWITCHES: [number, number][] = [
  [6, 0.48], [7, 0.52], [9, 0.45], [10, 0.34], [11, 1 / 3], [11, 2 / 3],
  [12, 0.30], [17, 0.78], [20, 0.36], [20, 0.68], [21, 0.50], [23, 0.32],
  [24, 0.42], [28, 0.55], [29, 0.30], [29, 0.72], [32, 0.35], [33, 0.50],
];
// Arah masuk/keluar aktor per beat (default: dari/ke kanan frame).
// Kunci `${beat}:${indeksTokoh}` hero0 kid1 mother2 visitor3 visitor2 4
// crowd1 5 crowd2 6 child7; nilai vektor dunia offset tepi frame.
const ENTER_DIR: Record<string, [number, number, number]> = {
  "14:0": [-2.4, 0, 0.6],   // hero dewasa keluar kiri -> kilas balik
  "14:1": [-2.0, 0, -0.9],  // anak masuk dari belakang-kiri
  "14:2": [-2.0, 0, -0.9],  // ibu masuk dari belakang-kiri
  "15:2": [2.2, 0, -0.8],   // ibu pergi ke belakang-kanan
  "17:1": [-2.4, 0, 0.4],   // anak keluar kiri, hero dewasa masuk kanan
  "31:0": [2.6, 0, 0.6],    // hero keluar kanan -> anak di makam ibu
  "31:1": [-2.0, 0, -0.6],  // anak masuk dari belakang-kiri
  "30:4": [2.4, 0, 0.8],
};

interface SnapObj {
  o: THREE.Object3D; vis: boolean;
  pos: THREE.Vector3; quat: THREE.Quaternion; scale: THREE.Vector3;
  opacity: number | null;
}
interface Snapshot {
  objs: SnapObj[];
  camPos: THREE.Vector3; camQuat: THREE.Quaternion;
  sunI: number; sunC: THREE.Color; sunPos: THREE.Vector3; sunTgt: THREE.Vector3;
  hemiI: number; sky: THREE.Color[];
}

export class Scene3d {
  root = new THREE.Group();
  w: WorldParts;
  hero: Person; kid: Person; mother: Person; visitor: Person; visitor2: Person;
  crowd1: Person; crowd2: Person; child: Person;
  all: Person[];
  broomP = broom(); shearsP = shears(); brushP = brush(); markerP = marker();
  pack = backpack(); basket = flowerBasket(); jerry = jerrycan();
  tripod = tripodPhone(); phone1 = phoneProp(); phone2 = phoneProp();
  money = moneyStack(6); envelope: THREE.Mesh; wallet: THREE.Mesh;
  petals: THREE.Mesh[] = []; leafPile: THREE.Mesh;
  sun: THREE.DirectionalLight; hemi: THREE.HemisphereLight;
  skyU: { top: { value: THREE.Color }; mid: { value: THREE.Color }; bot: { value: THREE.Color } };
  private cloudBase: number[] = [];
  private tagged: THREE.Object3D[] = [];
  private personRoots = new Set<THREE.Object3D>();
  private graveRoots = new Set<THREE.Object3D>();
  private actorRoots = new Set<THREE.Object3D>(); // kucing: meluncur tepi
  private propRoots = new Set<THREE.Object3D>(); // prop: fade masuk/keluar
  constructor() {
    this.w = buildWorld(); this.root.add(this.w.root);
    this.hemi = new THREE.HemisphereLight(0xbfe0f5, 0x8a7a56, 0.95); this.root.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xfff2d8, 2.6);
    this.sun.position.set(7, 11, 6); this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.camera.left = -11; this.sun.shadow.camera.right = 11;
    this.sun.shadow.camera.top = 11; this.sun.shadow.camera.bottom = -11;
    this.sun.shadow.camera.near = 2; this.sun.shadow.camera.far = 32;
    this.sun.shadow.bias = -0.0004; this.sun.shadow.radius = 4;
    this.root.add(this.sun); this.root.add(this.sun.target);
    this.skyU = {
      top: { value: new THREE.Color(0x4a90d9) },
      mid: { value: new THREE.Color(0x9ec9ec) },
      bot: { value: new THREE.Color(0xe6f2f8) },
    };
    const sky = new THREE.Mesh(new THREE.SphereGeometry(90, 24, 14),
      new THREE.ShaderMaterial({
        side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.skyU,
        vertexShader: "varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
        fragmentShader: "uniform vec3 top; uniform vec3 mid; uniform vec3 bot; varying vec3 vP; void main(){ float h=normalize(vP).y; vec3 c=h>0.25?mix(mid,top,smoothstep(0.25,0.75,h)):mix(bot,mid,smoothstep(-0.05,0.25,h)); gl_FragColor=vec4(c,1.0); }",
      }));
    this.root.add(sky);
    this.cloudBase = this.w.clouds.map((c) => c.position.x);

    this.hero = new Person({ hair: "rambut", shirt: "#2e6da4", accent: "#9ec9ec", cloth: "plaid", pants: "#3c3a34", scale: 1.0 });
    this.kid = new Person({ hair: "rambut", shirt: "#fdf6e3", accent: "#31517d", cloth: "stripes", pants: "#31517d", scale: 0.72 });
    this.mother = new Person({ hair: "kerudung", hairColor: "#7d4a9e", shirt: "#5e3a7d", accent: "#ffffff", cloth: "dots", pants: "#4a345e", scale: 0.94 });
    this.visitor = new Person({ hair: "kerudung", hairColor: "#2e7d6b", shirt: "#2e7d6b", accent: "#ffffff", cloth: "dots", pants: "#31435c", scale: 0.94 });
    this.visitor2 = new Person({ hair: "peci", shirt: "#8a5a2b", accent: "#e8c98a", cloth: "batik", pants: "#3c3a34", scale: 0.98 });
    this.crowd1 = new Person({ hair: "rambut", shirt: "#c0392b", accent: "#ffffff", cloth: "stripes", pants: "#31435c", scale: 0.97 });
    this.crowd2 = new Person({ hair: "kuncir", shirt: "#e8b13c", accent: "#c0392b", cloth: "dots", pants: "#31517d", scale: 0.93 });
    this.child = new Person({ hair: "kuncir", shirt: "#e87ab0", accent: "#ffffff", cloth: "dots", pants: "#7d3151", scale: 0.60 });
    this.all = [this.hero, this.kid, this.mother, this.visitor, this.visitor2, this.crowd1, this.crowd2, this.child];
    for (const p of this.all) this.root.add(p.group);
    this.root.add(this.broomP, this.shearsP.group, this.brushP, this.markerP, this.pack,
      this.basket, this.jerry, this.tripod.group, this.phone1, this.phone2, this.money);
    this.envelope = mesh(new THREE.BoxGeometry(0.34, 0.22, 0.015), mat("#f6ecd4", 0.85), 0, 0, 0, false);
    this.wallet = mesh(new THREE.BoxGeometry(0.22, 0.14, 0.04), mat("#5a3a24", 0.8), 0, 0, 0, false);
    this.root.add(this.envelope, this.wallet);
    const petalCols = ["#e87ab0", "#fdf6e3", "#d63a6e", "#f0c94a"];
    for (let i = 0; i < 22; i++) {
      const p = mesh(new THREE.SphereGeometry(0.04, 7, 5), mat(petalCols[i % 4], 0.85), 0, -5, 0, false);
      p.scale.y = 0.5; this.petals.push(p); this.root.add(p);
    }
    this.leafPile = mesh(new THREE.SphereGeometry(0.25, 12, 8), mat("#8a5f30", 0.98, { flatShading: true }), 0, -5, 0);
    this.leafPile.scale.set(1, 0.48, 1); this.root.add(this.leafPile);

    // Tagging utk snapshot/blend kontinuitas: tokoh, prop, makam, motor/kucing.
    // Set statis (pohon/rumah/latar) tidak diblend — memang tidak berubah.
    const tag = (root: THREE.Object3D, kind: string) => {
      root.traverse((o) => { o.userData.cat = kind; this.tagged.push(o); });
    };
    for (const p of this.all) { this.personRoots.add(p.group); tag(p.group, "person"); }
    for (const g of [this.w.graveA, this.w.graveB, this.w.graveC, this.w.graveD, this.w.motherGrave]) {
      this.graveRoots.add(g.group); tag(g.group, "grave");
    }
    for (const o of [this.broomP, this.shearsP.group, this.brushP, this.markerP, this.pack,
      this.basket, this.jerry, this.tripod.group, this.phone1, this.phone2, this.money,
      this.envelope, this.wallet, this.leafPile, this.w.motorG, ...this.petals]) {
      this.propRoots.add(o); tag(o, "prop");
    }
    this.actorRoots.add(this.w.catG.group); tag(this.w.catG.group, "actor");
  }
  private hideAll() {
    for (const p of this.all) p.group.visible = false;
    for (const o of [this.broomP, this.shearsP.group, this.brushP, this.markerP, this.pack,
      this.basket, this.jerry, this.tripod.group, this.phone1, this.phone2, this.money,
      this.envelope, this.wallet]) o.visible = false;
    for (const p of this.petals) p.visible = false;
    this.leafPile.visible = false;
    this.pack.scale.setScalar(0.8);
    this.basket.scale.setScalar(1);
    for (const r of this.propRoots) r.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      if (m && typeof m.opacity === "number") { m.opacity = 1; m.transparent = false; }
    });
    this.w.motorG.visible = false;
    this.w.catG.group.visible = true;
    this.w.catG.group.position.set(-2.75, 0, 0.55);
    // LAYOUT MAKAM TETAP (v2): tidak pernah disusun ulang antar beat.
    const layout: [GraveParts, number, number][] = [
      [this.w.motherGrave, -2.15, -0.85], [this.w.graveA, -0.85, -0.65],
      [this.w.graveB, 0.45, -0.85], [this.w.graveC, 1.65, -0.70],
      [this.w.graveD, 2.75, -0.90],
    ];
    for (const [g, x, z] of layout) { g.group.position.set(x, 0, z); g.group.rotation.y = 0.10; }
    // Keadaan tetangga wajar (beat menimpa makam fokusnya); D hanya wide.
    this.clean(this.w.motherGrave, 1, 1, 1, 1, 1);
    this.clean(this.w.graveA, 0.85, 0.8, 0.6, 0.8, 0.4);
    this.clean(this.w.graveB, 0.8, 0.75, 0.5, 0.8, 0.5);
    this.clean(this.w.graveC, 0.9, 0.85, 0.6, 0.85, 0.6);
    this.clean(this.w.graveD, 1, 1, 1, 1, 1);
    this.w.graveD.group.visible = false;
  }
  private show(...ps: Person[]) { for (const p of ps) p.group.visible = true; }
  /** Transformasi makam: t 0=kotor penuh, 1=bersih. */
  private clean(g: GraveParts, weed: number, leaf: number, moss: number, line: number, flower: number) {
    g.group.visible = true;
    g.weeds.forEach((w, i) => {
      const t = clamp01(weed * 1.35 - (i % 7) * 0.05);
      const s = Math.max(0.001, 1 - t);
      w.scale.set(s, s, s); w.visible = s > 0.02;
    });
    g.leaves.forEach((lf, i) => {
      const t = clamp01(leaf * 1.3 - (i % 5) * 0.06);
      const s = Math.max(0.001, 1 - t);
      lf.scale.set(s, s, s); lf.visible = s > 0.02;
    });
    g.moss.forEach((m, i) => {
      const t = clamp01(moss * 1.3 - (i % 4) * 0.07);
      const s = Math.max(0.001, 1 - t);
      m.scale.set(s, s, 0.35 * s); m.visible = s > 0.02;
    });
    g.lines.forEach((ln, i) => {
      const t = clamp01(line * 1.4 - i * 0.18);
      ln.scale.x = Math.max(0.12, t);
      (ln.material as THREE.MeshStandardMaterial).opacity = 0.35 + 0.65 * t;
      (ln.material as THREE.MeshStandardMaterial).transparent = true;
    });
    g.flowers.forEach((f, i) => { f.visible = flower > (i + 1) / (g.flowers.length + 2); });
  }
  private attach(obj: THREE.Object3D, person: Person, side: "L" | "R", rx = 0, ry = 0, rz = 0, dy = 0) {
    obj.visible = true;
    person.group.updateMatrixWorld(true);
    const hand = side === "R" ? person.handRObj : person.handLObj;
    hand.getWorldPosition(obj.position); obj.position.y += dy;
    obj.rotation.set(rx, person.group.rotation.y + ry, rz);
  }
  private walk(person: Person, u: number, a: number, b: number, from: { x: number; z: number },
    to: { x: number; z: number }, rotY: number, extra: Pose = {}) {
    this.show(person);
    const t = seg(u, a, b);
    const x = lerp(from.x, to.x, t), z = lerp(from.z, to.z, t);
    const phase = t * Math.hypot(to.x - from.x, to.z - from.z) * 4.2;
    // envelope langkah: kaki membaur masuk/keluar, tidak snap di ujung
    const amp = ease(clamp01(Math.min(t, 1 - t) * 5));
    const base: Pose = { x, z, rotY, expr: "serius", ...extra };
    person.pose(person.walkPose(base, phase, amp));
    return t;
  }
  /** Hero jongkok di samping makam, tangan bekerja ke titik target dunia. */
  private crouchWork(u: number, lf: number, hx: number, hz: number, rotY: number,
    target: [number, number, number], mode: "potong" | "sikat" | "spidol" | "tabur" | "doa" | "saputangan",
    expr: Pose["expr"] = "serius") {
    this.show(this.hero);
    // gestur diperlambat v2 (v1 sin 0.55-0.9 rad/frame = getar 3-4Hz)
    const bob = Math.sin(lf * 0.34) * 0.018;
    const reach = mode === "doa" ? 0 : 0.09 + Math.sin(lf * (mode === "sikat" ? 0.52 : 0.36)) * 0.06;
    const dx = target[0] - hx, dz = target[2] - hz;
    const cos = Math.cos(-rotY), sin = Math.sin(-rotY);
    const lx = dx * cos - dz * sin, lz = dx * sin + dz * cos;
    const handY = target[1] + 0.38;
    const pose: Pose = {
      x: hx, z: hz, y: -0.38 + bob, rotY, lean: 0.30, expr,
      headPitch: 0.20, headYaw: -0.15,
      legL: [-2.05, 2.25], legR: [-1.55, 1.95],
    };
    if (mode === "doa") {
      pose.handLTarget = [-0.06, 1.18, 0.30]; pose.handRTarget = [0.06, 1.18, 0.30];
      pose.lean = 0.18; pose.headPitch = 0.30;
    } else if (mode === "tabur") {
      const swing = Math.sin(lf * 0.27) * 0.15;
      pose.handRTarget = [lx + swing, handY + 0.25, lz];
      pose.handLTarget = [-0.28, 0.85, 0.25];
      pose.lean = 0.25;
    } else {
      pose.handRTarget = [lx + reach * 0.6, handY, lz + reach];
      pose.handLTarget = [lx - 0.22, handY - 0.08, lz - 0.05];
    }
    this.hero.pose(pose);
  }
  /** Hero berdiri menyapu: sapu miring ke makam, ayunan berfase. */
  private sweepWork(lf: number, hx: number, hz: number, rotY: number, graveX: number, graveZ: number) {
    this.show(this.hero);
    const stroke = Math.sin(lf * 0.26);
    const tipX = graveX + 0.15 + stroke * 0.38, tipZ = graveZ + 0.55;
    this.broomP.visible = true;
    this.broomP.position.set((hx + tipX) / 2 + 0.05, 0.62, (hz + tipZ) / 2);
    this.broomP.rotation.set(0.85, rotY, stroke * 0.28);
    const dx = tipX - hx, dz = tipZ - hz;
    const cos = Math.cos(-rotY), sin = Math.sin(-rotY);
    const lx = dx * cos - dz * sin, lz = dx * sin + dz * cos;
    this.hero.pose({
      x: hx, z: hz, rotY, lean: 0.38 + stroke * 0.05, expr: "serius", headPitch: 0.35,
      legL: [0.18, 0.25], legR: [-0.22, 0.15],
      handRTarget: [lx * 0.55, 0.95, lz * 0.55],
      handLTarget: [lx * 0.32, 1.18, lz * 0.32],
    });
  }
  private light(mood: "siang" | "pagi" | "senja" | "ruang") {
    if (mood === "siang") {
      this.sun.intensity = 2.6; this.sun.color.set(0xfff2d8); this.sun.position.set(7, 11, 6);
      this.hemi.intensity = 0.95;
      this.skyU.top.value.set(0x4a90d9); this.skyU.mid.value.set(0x9ec9ec); this.skyU.bot.value.set(0xe6f2f8);
    } else if (mood === "pagi") {
      this.sun.intensity = 2.3; this.sun.color.set(0xffe3b8); this.sun.position.set(9, 6.5, 5);
      this.hemi.intensity = 0.9;
      this.skyU.top.value.set(0x5a9ad9); this.skyU.mid.value.set(0xbcd9ec); this.skyU.bot.value.set(0xf6e8cc);
    } else if (mood === "senja") {
      this.sun.intensity = 2.0; this.sun.color.set(0xffb36b); this.sun.position.set(-9, 4.5, 5);
      this.hemi.intensity = 0.72;
      this.skyU.top.value.set(0x5a6ab0); this.skyU.mid.value.set(0xe8a878); this.skyU.bot.value.set(0xf6d8a8);
    } else {
      this.sun.intensity = 1.7; this.sun.color.set(0xfff2d8); this.sun.position.set(44, 9, 7);
      this.hemi.intensity = 1.0;
    }
    this.sun.target.position.set(mood === "ruang" ? 40 : 0, 0, 0);
  }

  // ---------- lapisan kontinuitas: snapshot + blend ----------
  private snapshot(camera: THREE.PerspectiveCamera): Snapshot {
    const objs: SnapObj[] = this.tagged.map((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      return {
        o, vis: o.visible, pos: o.position.clone(), quat: o.quaternion.clone(),
        scale: o.scale.clone(),
        opacity: m && typeof m.opacity === "number" ? m.opacity : null,
      };
    });
    return {
      objs, camPos: camera.position.clone(), camQuat: camera.quaternion.clone(),
      sunI: this.sun.intensity, sunC: this.sun.color.clone(),
      sunPos: this.sun.position.clone(), sunTgt: this.sun.target.position.clone(),
      hemiI: this.hemi.intensity,
      sky: [this.skyU.top.value.clone(), this.skyU.mid.value.clone(), this.skyU.bot.value.clone()],
    };
  }
  private blend(s0: Snapshot, s1: Snapshot, t: number, camera: THREE.PerspectiveCamera, beat: number, tMove = t, tCam = t) {
    // vektor kanan layar (dunia) utk arah masuk/keluar aktor
    const right = V3(1, 0, 0).applyQuaternion(s1.camQuat); right.y = 0; right.normalize();
    const personIdx = new Map<THREE.Object3D, number>();
    this.all.forEach((p, i) => personIdx.set(p.group, i));
    // status masuk/keluar per root tokoh/aktor/makam
    const rootState = new Map<THREE.Object3D, "in" | "out" | "stay">();
    for (let i = 0; i < s0.objs.length; i++) {
      const a = s0.objs[i], b = s1.objs[i];
      if (this.personRoots.has(a.o) || this.actorRoots.has(a.o) || this.graveRoots.has(a.o) || this.propRoots.has(a.o))
        rootState.set(a.o, !a.vis && b.vis ? "in" : a.vis && !b.vis ? "out" : "stay");
    }
    const parentRoot = (o: THREE.Object3D): THREE.Object3D | null => {
      let cur: THREE.Object3D | null = o;
      while (cur) {
        if (this.personRoots.has(cur) || this.actorRoots.has(cur) || this.graveRoots.has(cur) || this.propRoots.has(cur)) return cur;
        cur = cur.parent;
      }
      return null;
    };
    for (let i = 0; i < s0.objs.length; i++) {
      const a = s0.objs[i], b = s1.objs[i], o = a.o;
      const cat = o.userData.cat as string;
      const root = parentRoot(o);
      const state = root ? rootState.get(root) : undefined;
      if (cat === "person" && state && state !== "stay" && o !== root) {
        // anak tokoh masuk/keluar: pose dari sisi yang terlihat, grup meluncur
        const src = state === "in" ? b : a;
        o.visible = src.vis; o.position.copy(src.pos); o.quaternion.copy(src.quat); o.scale.copy(src.scale);
        continue;
      }
      if (cat === "prop" && state && state !== "stay") {
        // prop masuk/keluar: fade di tempat (menyusut terbaca ajaib di gate)
        const src = state === "in" ? b : a;
        o.visible = src.vis; o.position.copy(src.pos); o.quaternion.copy(src.quat); o.scale.copy(src.scale);
        const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
        if (m && typeof m.opacity === "number") {
          m.opacity = state === "in" ? t : 1 - t;
          m.transparent = m.opacity < 0.999;
        }
        continue;
      }
      if (!a.vis && !b.vis) { o.visible = false; continue; }
      o.visible = true;
      let pa = a.pos, pb = b.pos;
      let sa = a.scale, sb = b.scale;
      const isRoot = o === root;
      if (isRoot && state === "in") {
        const dir = ENTER_DIR[`${beat}:${personIdx.get(o) ?? -1}`];
        const off = dir ? V3(dir[0], dir[1], dir[2]) : right.clone().multiplyScalar(2.3);
        pa = b.pos.clone().add(off);
      } else if (isRoot && state === "out") {
        const dir = ENTER_DIR[`${beat}:${personIdx.get(o) ?? -1}`];
        const off = dir ? V3(dir[0], dir[1], dir[2]) : right.clone().multiplyScalar(2.3);
        pb = a.pos.clone().add(off);
      } else if (!a.vis && b.vis) {
        // prop/bagian makam muncul: tumbuh dari titiknya (bukan pop)
        pa = b.pos; sa = b.scale.clone().multiplyScalar(0.02);
      } else if (a.vis && !b.vis) {
        pb = a.pos; sb = a.scale.clone().multiplyScalar(0.02);
      }
      const tPos = isRoot ? tMove : t;
      o.position.lerpVectors(pa, pb, tPos);
      // bob langkah saat tokoh berpindah jauh / masuk-keluar
      if (isRoot && cat === "person") {
        const dist = pa.distanceTo(pb);
        if (dist > 0.55) o.position.y += Math.abs(Math.sin(tMove * Math.PI * 3)) * Math.min(0.05, dist * 0.028);
      }
      o.quaternion.slerpQuaternions(a.quat, b.quat, tPos);
      o.scale.set(lerp(sa.x, sb.x, t), lerp(sa.y, sb.y, t), lerp(sa.z, sb.z, t));
      if (a.opacity !== null && b.opacity !== null) {
        const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial;
        m.opacity = lerp(a.opacity, b.opacity, t);
        if (m.opacity < 0.999) m.transparent = true;
      }
    }
    camera.position.lerpVectors(s0.camPos, s1.camPos, tCam);
    camera.quaternion.slerpQuaternions(s0.camQuat, s1.camQuat, tCam);
    this.sun.intensity = lerp(s0.sunI, s1.sunI, tCam);
    this.sun.color.lerpColors(s0.sunC, s1.sunC, tCam);
    this.sun.position.lerpVectors(s0.sunPos, s1.sunPos, tCam);
    this.sun.target.position.lerpVectors(s0.sunTgt, s1.sunTgt, tCam);
    this.hemi.intensity = lerp(s0.hemiI, s1.hemiI, tCam);
    this.skyU.top.value.lerpColors(s0.sky[0], s1.sky[0], tCam);
    this.skyU.mid.value.lerpColors(s0.sky[1], s1.sky[1], tCam);
    this.skyU.bot.value.lerpColors(s0.sky[2], s1.sky[2], tCam);
  }
  update(frame: number, camera: THREE.PerspectiveCamera) {
    const { beat, lf } = beatLocal(frame);
    const locCut = beat === 27 || beat === 29; // ganti lokasi: cut di batas kalimat
    if (beat > 1 && lf < 32 && !locCut) {
      this.renderAt(BEAT_START[beat - 1] - 1, camera);
      const s0 = this.snapshot(camera);
      this.renderAt(frame, camera);
      const s1 = this.snapshot(camera);
      // pose 14f, perpindahan/masuk-keluar 20f, kamera+cahaya adaptif
      // 24-32f menurut jarak kamera: perpindahan besar (wide->makam ibu,
      // ganti mood senja) tidak jadi whip-pan (peak diff b31 v2 28,7)
      const camDist = s0.camPos.distanceTo(s1.camPos);
      const camDur = Math.max(24, Math.min(32, 16 + camDist * 7));
      this.blend(s0, s1, ease(clamp01((lf + 1) / TRANS)), camera, beat,
        ease(clamp01((lf + 1) / 20)), ease(clamp01((lf + 1) / camDur)));
      return;
    }
    for (const [b, uSw] of INTRA_SWITCHES) {
      if (b !== beat) continue;
      const fs = BEAT_START[b - 1] + Math.round(uSw * (BEAT_FRAMES[b - 1] - 1));
      if (frame >= fs && frame < fs + INTRA) {
        this.renderAt(fs - 1, camera);
        const s0 = this.snapshot(camera);
        this.renderAt(frame, camera);
        const s1 = this.snapshot(camera);
        this.blend(s0, s1, ease((frame - fs + 1) / INTRA), camera, beat);
        return;
      }
    }
    this.renderAt(frame, camera);
  }

  private renderAt(frame: number, camera: THREE.PerspectiveCamera) {
    const { beat, lf, u } = beatLocal(frame);
    this.hideAll();
    const cam = (px: number, py: number, pz: number, lx: number, ly: number, lz: number) => {
      camera.position.set(px, py + 0.22, pz + 0.28); camera.lookAt(lx, ly - 0.04, lz);
    };
    // preset kamera satu sumbu (v2): A sedang, B grup, C makam ibu,
    // CU nisan, WIDE barisan, ROOM ruang kerja. Antar preset diluncurkan.
    const CAM_A = () => cam(1.15, 1.78, 4.20, -0.55, 0.88, -0.35);
    const CAM_B = () => cam(1.70, 1.88, 4.90, -0.30, 0.90, -0.30);
    const CAM_C = () => cam(0.15, 1.72, 4.00, -1.65, 0.85, -0.50);
    const CAM_WIDE = () => cam(1.45, 2.08, 6.30, -0.10, 0.88, -0.60);
    const CAM_ROOM = () => cam(41.15, 1.82, 2.90, 40.05, 0.92, -0.60);
    // kucing hidup halus + awan bergeser deterministik (v1 akumulatif per
    // panggilan -> lompat di batas chunk render)
    this.w.catG.tail.rotation.z = -0.9 + Math.sin(frame * 0.045) * 0.22;
    this.w.catG.head.rotation.y = Math.sin(frame * 0.016) * 0.35;
    this.w.clouds.forEach((c, i) => { c.position.x = this.cloudBase[i] + Math.sin(frame * 0.0035 + i * 1.7) * 0.45; });
    const A = this.w.graveA, B = this.w.graveB, C = this.w.graveC, D = this.w.graveD;
    const blinkPh = lf % 90;
    const blink = blinkPh > 82 ? Math.sin(((blinkPh - 82) / 8) * Math.PI) : 0;

    switch (beat) {
      case 1: { // hook: potong ilalang makam orang tak dikenal
        this.light("pagi");
        const t = seg(u, 0.12, 0.92);
        this.clean(A, t, t * 0.7, 0, 0.15, 0);
        this.crouchWork(u, lf, 0.12, 0.28, -0.55, [-0.85, 0.42, -0.45], "potong");
        this.shearsP.bladeA.rotation.z = Math.sin(lf * 0.36) * 0.28;
        this.shearsP.bladeB.rotation.z = -Math.sin(lf * 0.36) * 0.28;
        this.attach(this.shearsP.group, this.hero, "R", 1.15, 0, 0.2);
        this.pack.visible = true; this.pack.position.set(0.88, 0, 0.30); this.pack.rotation.y = -0.4;
        this.basket.visible = true; this.basket.position.set(0.42, 0, -0.15);
        CAM_A();
        break;
      }
      case 2: { // perkenalan Ponggo depan makam bersih, motor + kucing
        this.light("siang");
        this.clean(A, 1, 1, 1, 1, 1);
        this.w.motorG.visible = true; this.w.motorG.position.set(2.75, 0, 0.70); this.w.motorG.rotation.y = -0.55;
        this.show(this.hero);
        const waveT = seg(u, 0.42, 0.60);
        const wave = Math.sin(lf * 0.42) * 0.32 * waveT;
        const armDown: [number, number, number] = [0.15 + Math.sin(lf * 0.18) * 0.15, 0.25, 0.4];
        this.hero.pose({
          x: 0.15, z: 0.35, y: Math.abs(Math.sin(lf * 0.18)) * 0.018, rotY: -0.25 + Math.sin(lf * 0.09) * 0.05,
          expr: "senyum", blink, headPitch: Math.sin(lf * 0.18) * 0.06,
          armL: armDown,
          armR: [lerp(armDown[0], -2.55, waveT), lerp(armDown[1], 0.55 + wave, waveT), lerp(armDown[2], 0.25, waveT)],
        });
        this.broomP.visible = true; this.broomP.position.set(-0.22, 0.72 + Math.abs(Math.sin(lf * 0.18)) * 0.025, 0.30); this.broomP.rotation.set(0.12, 0, 0.10 + Math.sin(lf * 0.18) * 0.04);
        this.pack.visible = true; this.pack.position.set(0.92, 0, 0.50); this.pack.rotation.y = -0.4;
        cam(1.35, 1.80, 4.40, -0.45, 0.95, -0.25);
        break;
      }
      case 3: { // datang tiap dua hari: jalan masuk jalur bawa sapu + tas
        this.light("pagi");
        this.clean(A, 0.25, 0.2, 0, 0.1, 0);
        this.walk(this.hero, u, 0.05, 0.88, { x: 1.15, z: 0.10 }, { x: 0.55, z: 0.95 }, -0.61,
          { expr: "serius", armR: [-0.55, 0.35, 0.55] });
        this.hero.group.rotation.y = lerp(-0.61, -0.80, seg(u, 0.8, 1));
        this.attach(this.broomP, this.hero, "R", 0.5, 0, 0.15, -0.15);
        this.pack.visible = true;
        this.hero.group.updateMatrixWorld(true);
        const bp = V3(); this.hero.group.getWorldPosition(bp);
        this.pack.position.set(bp.x - Math.sin(this.hero.group.rotation.y) * 0.30, 0.58, bp.z - Math.cos(this.hero.group.rotation.y) * 0.30);
        this.pack.rotation.y = this.hero.group.rotation.y + Math.PI;
        CAM_B();
        break;
      }
      case 4: { // isi tas dikeluarkan satu-satu dari tas (meluncur, bukan pop)
        this.light("siang");
        this.clean(A, 0.3, 0.25, 0, 0.1, 0);
        this.crouchWork(u, lf, 0.25, 0.62, -0.65, [-0.40, 0.30, 0.20], "sikat", "netral");
        this.pack.visible = true; this.pack.position.set(0.78, 0, 1.02); this.pack.rotation.y = 0.5;
        const items: [THREE.Object3D, number, number][] = [
          [this.brushP, -0.45, 1.18], [this.shearsP.group, -0.12, 1.28],
          [this.markerP, 0.18, 1.20],
        ];
        items.forEach(([o, x, z], i) => {
          const t = seg(u, 0.15 + i * 0.2, 0.38 + i * 0.2);
          o.visible = t > 0;
          o.scale.setScalar(lerp(0.5, 1.35, t));
          o.position.set(lerp(0.78, x, t), lerp(0.42, 0.10, t) + Math.sin(t * Math.PI) * 0.30, lerp(1.02, z, t));
          o.rotation.set(1.35, i * 0.6, 0);
        });
        const bt = seg(u, 0.72, 0.95);
        this.basket.visible = bt > 0;
        this.basket.scale.setScalar(lerp(0.4, 0.85, bt));
        this.basket.position.set(lerp(0.78, 0.38, bt), Math.sin(bt * Math.PI) * 0.28, lerp(1.02, 1.08, bt));
        CAM_A();
        break;
      }
      case 5: { // memilih makam tertutup ilalang: jalan menyusuri, tunjuk terparah
        this.light("siang");
        this.clean(A, 0, 0, 0, 0.08, 0);
        this.clean(B, 0.45, 0.4, 0.2, 0.4, 0.4);
        this.clean(C, 0.75, 0.7, 0.5, 0.65, 0.55);
        if (u <= 0.62) {
          this.walk(this.hero, u, 0.03, 0.62, { x: 0.55, z: 0.95 }, { x: -0.95, z: 0.80 }, -1.67,
            { expr: "serius", headYaw: Math.sin(lf * 0.13) * 0.3, headPitch: 0.15 });
        } else {
          // berputar + menunjuk berinterpolasi (v1 snap rotY 1.25 -> -0.75)
          const k = seg(u, 0.62, 0.82);
          this.show(this.hero);
          this.hero.pose({
            x: -0.95, z: 0.80, rotY: lerp(-1.67, -0.75, k), expr: "serius",
            headPitch: 0.22 * k, headYaw: Math.sin(lf * 0.13) * 0.22 * k,
            armR: [lerp(0.12, -1.35 + Math.sin(lf * 0.28) * 0.14, k), lerp(0.18, 0.15, k), lerp(0.25, 0.08, k)],
            armL: [0.2 + Math.sin(lf * 0.17) * 0.10, 0.3, 0.5], lean: 0.12 * k,
          });
        }
        CAM_B();
        break;
      }
      case 6: { // potong rumput lalu sapu sampai bersih (kamera sama, fase dimorph)
        this.light("siang");
        if (u < 0.48) {
          const t = seg(u, 0.05, 0.48);
          this.clean(A, t, t * 0.35, 0, 0.1, 0);
          this.crouchWork(u, lf, 0.12, 0.30, -0.55, [-0.85, 0.42, -0.40], "potong");
          this.shearsP.bladeA.rotation.z = Math.sin(lf * 0.38) * 0.30;
          this.shearsP.bladeB.rotation.z = -Math.sin(lf * 0.38) * 0.30;
          this.attach(this.shearsP.group, this.hero, "R", 1.15, 0, 0.2);
        } else {
          const t = seg(u, 0.52, 0.97);
          this.clean(A, 1, t, 0, 0.1, 0);
          this.sweepWork(lf, 0.32, 0.72, -0.85, -0.85, -0.65);
          this.leafPile.visible = true;
          const ps = 0.35 + t * 0.85;
          this.leafPile.position.set(-0.02, 0.06, 0.62); this.leafPile.scale.set(ps, 0.48 * ps, ps);
        }
        CAM_A();
        break;
      }
      case 7: { // sikat lumut nisan -> tebalkan tulisan spidol (CU, prop dimorph)
        this.light("siang");
        if (u < 0.52) {
          const t = seg(u, 0.05, 0.52);
          this.clean(A, 1, 1, t, 0.15, 0);
          this.crouchWork(u, lf, 0.00, -0.05, -0.85, [-0.85, 0.55, -1.48], "sikat");
          this.attach(this.brushP, this.hero, "R", 1.3, 0, 0);
        } else {
          const t = seg(u, 0.55, 0.97);
          this.clean(A, 1, 1, 1, t, 0);
          this.crouchWork(u, lf, 0.00, -0.05, -0.85, [-0.85, 0.58, -1.48], "spidol", "serius");
          this.attach(this.markerP, this.hero, "R", 0.9, 0, 0.3);
        }
        cam(0.75, 1.62, 3.30, -0.70, 0.82, -0.70);
        break;
      }
      case 8: { // tabur bunga: kelopak melayang jatuh ke makam
        this.light("pagi");
        const t = seg(u, 0.18, 0.95);
        this.clean(A, 1, 1, 1, 1, t);
        this.crouchWork(u, lf, 0.15, 0.35, -0.6, [-0.85, 0.55, -0.60], "tabur", "senyum");
        this.basket.visible = true; this.basket.position.set(-0.20, 0, 0.55);
        this.petals.forEach((p, i) => {
          const pt = clamp01(t * 1.25 - (i % 6) * 0.07);
          p.visible = pt > 0 && pt < 1;
          const sx = -0.15, sy = 0.95, sz = 0.35;
          const ex = -0.85 + Math.sin(i * 2.4) * 0.38, ez = -0.65 + Math.cos(i * 1.7) * 0.8;
          p.position.set(lerp(sx, ex, pt), lerp(sy, 0.42, pt * pt) + Math.sin(pt * Math.PI) * 0.22, lerp(sz, ez, pt));
          p.rotation.set(pt * 5 + i, i, pt * 3);
        });
        CAM_A();
        break;
      }
      case 9: { // sepuluh menit: makam selesai, pindah makam berikut (dimorph)
        this.light("siang");
        this.clean(A, 1, 1, 1, 1, 1);
        const t2 = seg(u, 0.55, 0.98);
        this.clean(B, t2 * 0.8, t2 * 0.6, 0, 0.1, 0);
        if (u < 0.45) {
          this.show(this.hero);
          this.hero.pose({
            x: 0.15, z: 0.40, rotY: -0.3, expr: "lega", blink,
            armR: [-2.3 + seg(u, 0.1, 0.45) * 0.9, 0.5, 0.9], armL: [0.2, 0.3, 0.5], headPitch: -0.12,
          });
          this.broomP.visible = true; this.broomP.position.set(-0.28, 0.72, 0.35); this.broomP.rotation.set(0.12, 0, 0.1);
        } else {
          this.crouchWork(u, lf, 1.08, 0.22, -0.95, [0.45, 0.42, -0.65], "potong");
          this.shearsP.bladeA.rotation.z = Math.sin(lf * 0.38) * 0.30;
          this.shearsP.bladeB.rotation.z = -Math.sin(lf * 0.38) * 0.30;
          this.attach(this.shearsP.group, this.hero, "R", 1.15, 0, 0.2);
        }
        cam(1.85, 1.88, 4.90, -0.10, 0.90, -0.30);
        break;
      }
      case 10: { // bukan keluarga: pengunjung masuk berjalan, heran menunjuk
        this.light("siang");
        this.clean(A, seg(u, 0.1, 0.9), seg(u, 0.1, 0.9) * 0.8, 0.3, 0.3, 0.3);
        this.crouchWork(u, lf, 0.12, 0.30, -0.55, [-0.85, 0.42, -0.45], "potong", "senyum");
        this.attach(this.shearsP.group, this.hero, "R", 1.15, 0, 0.2);
        if (u < 0.34) {
          this.walk(this.visitor, u, 0.02, 0.34, { x: 2.45, z: 1.65 }, { x: 0.85, z: 1.05 }, -1.55, { expr: "kaget" });
        } else {
          this.show(this.visitor);
          const q = pulse(u, 0.4, 0.9);
          this.visitor.pose({
            x: 0.85, z: 1.05, rotY: -0.95, expr: "kaget", headRoll: q * 0.16,
            armR: [-1.25, 0.2, 0.1], armL: [0.2, 0.35, 0.6],
          });
        }
        CAM_B();
        break;
      }
      case 11: { // tak bedakan agama: tiga makam beda jenis, hero berpindah (dimorph)
        this.light("siang");
        const ph = u * 3;
        this.clean(A, clamp01(ph), clamp01(ph), clamp01(ph), 0.8, clamp01(ph - 0.6));
        this.clean(B, clamp01(ph - 1), clamp01(ph - 1), 0.4, 0.6, clamp01(ph - 1.6));
        this.clean(C, clamp01(ph - 2), clamp01(ph - 2), 0.6, 0.7, clamp01(ph - 2.6));
        const spots: [number, number][] = [[-0.05, 0.35], [1.25, 0.40], [2.28, 0.35]];
        const idx = Math.min(2, Math.floor(ph));
        const [hx, hz] = spots[idx];
        this.sweepWork(lf, hx, hz, -0.85, [-0.85, 0.45, 1.65][idx], -0.75);
        CAM_WIDE();
        break;
      }
      case 12: { // orang bertanya-tanya: dua warga masuk berjalan, gestur tanya
        this.light("siang");
        this.clean(A, 1, 1, 1, 1, 0.8);
        this.show(this.hero);
        this.hero.pose({
          x: -0.40, z: 0.55, rotY: 0.35, expr: "senyum", blink,
          armR: [-0.9 + Math.sin(lf * 0.18) * 0.22, 0.45, 0.7], armL: [0.25, 0.4, 0.8],
        });
        this.broomP.visible = true; this.broomP.position.set(-0.90, 0.72, 0.50); this.broomP.rotation.set(0.12, 0, -0.08);
        if (u < 0.30) {
          this.walk(this.crowd1, u, 0.02, 0.30, { x: 2.55, z: 1.60 }, { x: 0.60, z: 0.95 }, -1.65, { expr: "kaget" });
          this.walk(this.crowd2, u, 0.02, 0.30, { x: 2.85, z: 1.00 }, { x: 0.92, z: 0.55 }, -1.75, { expr: "netral" });
        } else {
          this.show(this.crowd1, this.crowd2);
          this.crowd1.pose({
            x: 0.60, z: 0.95, y: Math.abs(Math.sin(lf * 0.24)) * 0.022, rotY: -0.85, expr: "kaget",
            headRoll: 0.15 + Math.sin(lf * 0.19) * 0.07,
            armR: [-1.5 + Math.sin(lf * 0.28) * 0.26, 0.7, 0.9],
            armL: [-1.5 + Math.cos(lf * 0.28) * 0.26, 0.7, 0.9],
          });
          this.crowd2.pose({
            x: 0.92, z: 0.55, y: Math.abs(Math.cos(lf * 0.22)) * 0.018, rotY: -1.05, expr: "netral",
            headYaw: Math.sin(lf * 0.16) * 0.18,
            armR: [-0.8 + Math.sin(lf * 0.24) * 0.24, 0.5, 1.15],
            armL: [0.2 + Math.cos(lf * 0.24) * 0.12, 0.3, 0.5],
          });
        }
        CAM_B();
        break;
      }
      case 13: { // makam ibu Giriloyo: doa jongkok, bunga, kucing
        this.light("pagi");
        this.crouchWork(u, lf, -1.35, 0.28, -0.55, [-2.15, 0.5, -0.85], "doa", "sedih");
        this.basket.visible = true; this.basket.position.set(-0.95, 0, 0.55);
        this.w.catG.group.position.set(-2.95, 0, 0.35);
        CAM_C();
        break;
      }
      case 14: { // kilas balik senja: ibu menggandeng anak masuk, peluk
        this.light("senja");
        const t = seg(u, 0.02, 0.55);
        const mx = lerp(-0.75, 0.20, t), mz = lerp(-1.35, 0.85, t);
        this.show(this.mother, this.kid);
        const phase = t * 6.5;
        const amp = ease(clamp01(Math.min(t, 1 - t) * 5));
        const mBase: Pose = {
          x: mx, z: mz, rotY: 0.18, expr: "senyum",
          armR: [-0.75, 0.55, 0.35], armL: [0.15, 0.25, 0.4],
        };
        const kBase: Pose = {
          x: mx - 0.55, z: mz - 0.10, rotY: 0.18, expr: u > 0.7 ? "sedih" : "senyum",
          armL: [-0.95, 0.6, 0.25], armR: [0.15, 0.25, 0.4],
        };
        if (u > 0.68) { // pelukan perpisahan, lengan berinterpolasi
          const h = seg(u, 0.68, 0.92);
          const hugArm = (a: [number, number, number]): [number, number, number] =>
            [lerp(a[0], -1.15, h), lerp(a[1], 0.25, h), lerp(a[2], 0.75, h)];
          this.mother.pose({ ...mBase, rotY: lerp(0.18, -0.55, h), lean: 0.22 * h, armR: hugArm(mBase.armR!), armL: hugArm(mBase.armL!), expr: "senyum" });
          this.kid.pose({ ...kBase, x: mx - 0.52 + h * 0.18, rotY: lerp(0.18, 0.65, h), armL: hugArm(kBase.armL!), armR: hugArm(kBase.armR!), expr: "sedih" });
        } else {
          this.mother.pose(this.mother.walkPose(mBase, phase, amp));
          this.kid.pose(this.kid.walkPose(kBase, phase * 1.25, amp));
        }
        this.pack.visible = true;
        this.kid.group.updateMatrixWorld(true);
        const kp = V3(); this.kid.group.getWorldPosition(kp);
        this.pack.position.set(kp.x + 0.22, 0.45, kp.z + 0.20); this.pack.scale.setScalar(0.78);
        this.pack.rotation.y = -0.8;
        CAM_B();
        break;
      }
      case 15: { // masih SMP: anak berseragam jongkok di makam ibu
        this.light("senja");
        this.show(this.kid);
        const bow = seg(u, 0.15, 0.6);
        this.kid.pose({
          x: -1.30, z: 0.60, y: -0.26 + Math.sin(lf * 0.55) * 0.012, rotY: -0.55,
          lean: 0.30 + bow * 0.22 + Math.sin(lf * 0.55) * 0.018, expr: "sedih",
          headPitch: 0.35 + bow * 0.3 + Math.sin(lf * 0.55) * 0.025, legL: [-2.05, 2.25], legR: [-1.55, 1.95],
          handLTarget: [-0.07, 0.95, 0.28], handRTarget: [0.07, 0.95, 0.28],
        });
        this.pack.visible = true; this.pack.position.set(-0.85, 0, 0.85); this.pack.scale.setScalar(0.55);
        CAM_C();
        break;
      }
      case 16: { // menangis di pusara: bahu bergetar, tangan menutup wajah (CU)
        this.light("senja");
        this.show(this.kid);
        const shake = Math.sin(lf * 0.55) * 0.015;
        this.kid.pose({
          x: -1.30, z: 0.60, y: -0.26 + shake, rotY: -0.45, lean: 0.52, expr: "sedih",
          headPitch: 0.62, legL: [-2.05, 2.25], legR: [-1.55, 1.95],
          handLTarget: [-0.10, 1.22, 0.30], handRTarget: [0.10, 1.22, 0.30],
        });
        cam(-0.05, 1.55, 3.20, -1.55, 0.78, -0.40);
        break;
      }
      case 17: { // bertahun kemudian tetap ziarah: dewasa jalan bawa bunga
        this.light("pagi");
        this.walk(this.hero, u, 0.05, 0.72, { x: 1.55, z: 1.95 }, { x: -1.20, z: 0.55 }, -2.03,
          { expr: "netral", armL: [-0.85, 0.3, 0.5] });
        this.hero.group.rotation.y = lerp(-2.03, -0.6, seg(u, 0.68, 0.95));
        if (u > 0.78) this.crouchWork(u, lf, -1.35, 0.30, -0.55, [-2.15, 0.5, -0.85], "doa", "netral");
        this.attach(this.basket, this.hero, "L", 0, 0, 0, -0.34);
        if (u > 0.78) { this.basket.position.set(-0.90, 0, 0.60); this.basket.rotation.set(0, 0.4, 0); }
        const ck = seg(u, 0.55, 0.95);
        cam(lerp(1.70, 0.15, ck), lerp(1.88, 1.72, ck), lerp(4.90, 4.00, ck),
          lerp(-0.30, -1.65, ck), lerp(0.90, 0.85, ck), lerp(-0.30, -0.50, ck));
        break;
      }
      case 18: { // makam sekeliling ibu tak terawat: hero memandang barisan kotor
        this.light("siang");
        this.clean(A, 0, 0, 0, 0.1, 0);
        this.clean(B, 0.05, 0, 0, 0.1, 0);
        this.clean(C, 0.1, 0.05, 0.1, 0.2, 0);
        this.show(this.hero);
        const look = Math.sin(seg(u, 0.15, 0.9) * Math.PI * 1.6) * 0.5;
        this.hero.pose({
          x: -1.10, z: 1.05, rotY: -0.35, expr: "sedih", headYaw: look, headPitch: 0.18,
          armL: [0.2, 0.3, 0.6], armR: [0.2, 0.3, 0.6],
        });
        cam(0.90, 1.92, 5.00, -0.85, 0.88, -0.55);
        break;
      }
      case 19: { // keluarga mereka ke mana: hero garuk kepala, jalur kosong
        this.light("siang");
        this.clean(A, 0, 0, 0, 0.1, 0);
        this.show(this.hero);
        this.hero.pose({
          x: 0.15, z: 0.92, rotY: -0.5, expr: "netral", headRoll: 0.16, headYaw: Math.sin(lf * 0.10) * 0.26,
          armR: [-2.75, 0.35, 1.9], armL: [-0.7, 0.75, 0.25],
        });
        CAM_A();
        break;
      }
      case 20: { // mungkin jauh / ongkos mahal / lupa: tiga fase (dimorph)
        this.light("siang");
        this.clean(A, 0, 0, 0, 0.1, 0);
        if (u < 0.36) {
          this.walk(this.visitor2, u, 0.02, 0.36, { x: 0.65, z: 0.90 }, { x: 1.60, z: 1.65 }, 2.35, { expr: "sedih" });
          this.pack.visible = true;
          this.visitor2.group.updateMatrixWorld(true);
          const vp = V3(); this.visitor2.group.getWorldPosition(vp);
          this.pack.position.set(vp.x - 0.28, 0.62, vp.z - 0.22); this.pack.rotation.y = 0.8;
          this.show(this.hero);
          this.hero.pose({ x: -0.40, z: 0.65, rotY: 0.55, expr: "sedih", armR: [-0.9, 0.3, 0.2], armL: [0.2, 0.3, 0.5] });
        } else if (u < 0.68) {
          this.show(this.hero);
          this.hero.pose({
            x: 0.05, z: 0.92, rotY: -0.3, expr: "sedih", headPitch: 0.4,
            handLTarget: [-0.16, 1.02, 0.34], handRTarget: [0.16, 1.02, 0.34],
          });
          this.attach(this.wallet, this.hero, "L", 0.5, 0, 0.2, 0.02);
          this.money.visible = true; this.money.position.set(0.05, 0.02, 1.05); this.money.scale.setScalar(0.7);
        } else {
          this.show(this.hero);
          this.hero.pose({
            x: 0.15, z: 0.92, y: Math.abs(Math.sin(lf * 0.20)) * 0.016, rotY: -0.55, expr: "sedih",
            headPitch: 0.38, headYaw: Math.sin(lf * 0.20) * 0.26, lean: 0.14,
            armL: [0.25 - Math.abs(Math.sin(lf * 0.20)) * 0.32, 0.35, 0.4],
            armR: [0.25 - Math.abs(Math.sin(lf * 0.20)) * 0.32, 0.35, 0.4],
          });
        }
        CAM_B();
        break;
      }
      case 21: { // sejak 2024 bersihkan sendiri: transformasi penuh satu makam
        this.light("pagi");
        const t = seg(u, 0.10, 0.95);
        this.clean(A, t, t, t, t, seg(u, 0.78, 0.98));
        if (u < 0.5) {
          this.crouchWork(u, lf, 0.12, 0.30, -0.55, [-0.85, 0.42, -0.45], "potong");
          this.shearsP.bladeA.rotation.z = Math.sin(lf * 0.38) * 0.30;
          this.shearsP.bladeB.rotation.z = -Math.sin(lf * 0.38) * 0.30;
          this.attach(this.shearsP.group, this.hero, "R", 1.15, 0, 0.2);
        } else {
          this.sweepWork(lf, 0.32, 0.72, -0.85, -0.85, -0.65);
          this.leafPile.visible = true;
          const ps = 0.4 + t * 0.7;
          this.leafPile.position.set(-0.02, 0.06, 0.62); this.leafPile.scale.set(ps, 0.48 * ps, ps);
        }
        this.basket.visible = true; this.basket.position.set(0.55, 0, -0.20);
        CAM_A();
        break;
      }
      case 22: { // direkam tripod: hero bersih-bersih, sesekali lihat kamera
        this.light("siang");
        const t = seg(u, 0.08, 0.95);
        this.clean(A, t, t, t * 0.8, t, seg(u, 0.8, 0.98));
        this.tripod.group.visible = true;
        this.tripod.group.position.set(1.15, 0, 1.35); this.tripod.group.rotation.y = -2.45;
        this.sweepWork(lf, 0.32, 0.72, -0.85, -0.85, -0.65);
        this.hero.group.rotation.y = -0.85 + pulse(u, 0.55, 0.9) * 0.55;
        CAM_B();
        break;
      }
      case 23: { // viral: warga masuk menonton ponsel, menunjuk, tersenyum
        this.light("siang");
        this.clean(A, 1, 1, 1, 1, 1);
        this.sweepWork(lf, -0.20, 0.45, -0.95, -0.85, -0.65);
        if (u < 0.32) {
          this.walk(this.crowd1, u, 0.02, 0.32, { x: 2.60, z: 1.90 }, { x: 0.95, z: 1.25 }, -1.75, { expr: "kaget" });
          this.walk(this.crowd2, u, 0.02, 0.32, { x: 2.95, z: 1.20 }, { x: 1.35, z: 0.60 }, -1.85, { expr: "senyum" });
          this.walk(this.visitor, u, 0.02, 0.32, { x: 2.85, z: 2.45 }, { x: 1.45, z: 1.55 }, -1.85, { expr: "senyum" });
        } else {
          this.show(this.crowd1, this.crowd2, this.visitor);
          const bob1 = Math.abs(Math.sin(lf * 0.27)) * 0.04;
          this.crowd1.pose({
            x: 0.95, z: 1.25, y: bob1, rotY: -0.42, expr: "kaget",
            handLTarget: [-0.14, 1.15, 0.34], handRTarget: [0.14, 1.15, 0.34], headPitch: 0.3,
          });
          this.crowd2.pose({
            x: 1.35, z: 0.60, rotY: -0.62, expr: "senyum",
            armR: [-1.9, 0.4, 0.3], armL: [-0.85, 0.3, 0.5],
          });
          this.visitor.pose({
            x: 1.45, z: 1.55, rotY: -0.55, expr: "senyum",
            armR: [-1.35, 0.2, 0.1], armL: [0.2, 0.3, 0.5],
          });
        }
        this.attach(this.phone1, this.crowd1, "R", 0.4, 0, 0, 0.05);
        this.attach(this.phone2, this.crowd2, "L", 0.4, 0, 0, 0.05);
        CAM_B();
        break;
      }
      case 24: { // keluarga datang berterima kasih: salaman + bunga ditaruh
        this.light("pagi");
        this.clean(A, 1, 1, 1, 1, 1);
        this.show(this.hero, this.visitor);
        const arrive = seg(u, 0.05, 0.42);
        const vx = lerp(1.95, 0.72, arrive), vz = lerp(2.05, 0.82, arrive);
        const shake = u > 0.5 ? Math.sin(lf * 0.36) * 0.05 : 0;
        this.hero.pose({
          x: -0.05, z: 0.68, rotY: 0.55, expr: "senyum", blink, lean: 0.10,
          armR: [-1.05, 0.25, 0.25], armL: [0.2, 0.3, 0.5], headPitch: 0.12,
        });
        const vBase: Pose = {
          x: vx, z: vz, y: shake, rotY: -1.70, expr: "lega",
          armR: [-1.05, 0.25, 0.25], armL: [-0.75, 0.3, 0.45], headPitch: 0.18,
        };
        const vAmp = ease(clamp01(Math.min(arrive, 1 - arrive) * 5));
        this.visitor.pose(this.visitor.walkPose(vBase, arrive * 6, vAmp));
        this.basket.visible = true; this.basket.position.set(-0.40, 0, 0.95);
        CAM_B();
        break;
      }
      case 25: { // kehabisan uang: dompet kosong, koin sedikit
        this.light("siang");
        this.clean(A, 0.85, 0.8, 0.7, 0.8, 0.5);
        this.show(this.hero);
        this.hero.pose({
          x: 0.05, z: 0.85, y: Math.abs(Math.sin(lf * 0.30)) * 0.014, rotY: -0.25, expr: "sedih",
          headPitch: 0.45 + Math.sin(lf * 0.30) * 0.04, lean: 0.12,
          handLTarget: [-0.17, 1.04, 0.36], handRTarget: [0.17, 1.04, 0.36],
        });
        this.attach(this.wallet, this.hero, "L", 0.6, 0, 0.25, 0.02);
        this.pack.visible = true; this.pack.position.set(0.88, 0, 0.55);
        CAM_A();
        break;
      }
      case 26: { // berhenti sebulan, tak sanggup bensin: dorong motor
        this.light("siang");
        this.clean(A, 0.6, 0.55, 0.4, 0.6, 0.3);
        this.w.motorG.visible = true;
        const t = seg(u, 0.05, 0.9);
        const mx = lerp(1.35, 0.10, t), mz = lerp(0.70, 0.50, t);
        this.w.motorG.position.set(mx, 0, mz); this.w.motorG.rotation.y = -2.25;
        for (const wh of this.w.motorWheels) wh.rotation.z = t * 9;
        this.walk(this.hero, u, 0.05, 0.9, { x: 1.70, z: 0.85 }, { x: 0.55, z: 0.72 }, -2.3,
          { expr: "sedih", lean: 0.34, armL: [-1.15, 0.35, 0.25], armR: [-1.15, 0.35, 0.25] });
        this.jerry.visible = true; this.jerry.position.set(mx - 0.15, 0.48, mz - 0.1); this.jerry.rotation.y = 0.6;
        CAM_B();
        break;
      }
      case 27: { // kerja paruh waktu admin: laptop, keyboard musik, upah kecil
        this.light("ruang");
        this.w.catG.group.visible = false;
        this.show(this.hero);
        const type = Math.sin(lf * 0.6) * 0.025;
        this.hero.pose({
          x: 40.2, z: -0.38, y: -0.10, rotY: Math.PI - 0.85, expr: "serius", sit: 0.85, headPitch: 0.28,
          handLTarget: [-0.17, 1.06 + type, 0.38], handRTarget: [0.17, 1.06 - type, 0.38],
        });
        const mt = seg(u, 0.55, 0.72);
        this.money.visible = mt > 0;
        this.money.position.set(40.78, 0.83, -1.05);
        this.money.scale.setScalar(lerp(0.1, 1, mt));
        CAM_ROOM();
        break;
      }
      case 28: { // penonton meminta bantuan: pesan ponsel, hero packing (dimorph)
        this.light("ruang");
        this.w.catG.group.visible = false;
        this.show(this.hero);
        if (u < 0.55) {
          this.hero.pose({
            x: 40.2, z: -0.38, y: -0.10, rotY: Math.PI - 0.35, expr: u > 0.3 ? "senyum" : "netral", sit: 0.85, headPitch: 0.32,
            handLTarget: [-0.14, 1.12, 0.36], handRTarget: [0.14, 1.12, 0.36],
          });
          this.attach(this.phone1, this.hero, "R", 0.45, 0, 0, 0.06);
        } else {
          const t = seg(u, 0.55, 0.95);
          this.hero.pose({
            x: lerp(40.2, 39.65, t), z: lerp(-0.38, 0.45, t), rotY: lerp(Math.PI - 0.35, -2.6, t),
            expr: "senyum", lean: 0.25, armR: [-1.0, 0.3, 0.6], armL: [-0.8, 0.35, 0.7],
            legL: [-0.5, 0.8], legR: [0.25, 0.2],
          });
          this.pack.visible = true; this.pack.position.set(39.50, 0, 0.80); this.pack.rotation.y = 0.6;
          this.broomP.visible = true; this.broomP.position.set(39.25, 0.72, 0.70); this.broomP.rotation.set(0.15, 0, -0.12);
        }
        CAM_ROOM();
        break;
      }
      case 29: { // permintaan + bayaran seikhlasnya: amplop berpindah tangan
        this.light("siang");
        const t = seg(u, 0.08, 0.75);
        this.clean(A, t, t, t * 0.8, t, seg(u, 0.65, 0.9));
        if (u < 0.72) {
          this.sweepWork(lf, 0.32, 0.72, -0.85, -0.85, -0.65);
          if (u < 0.30) {
            this.walk(this.visitor2, u, 0.02, 0.30, { x: 2.65, z: 1.80 }, { x: 0.95, z: 0.95 }, -1.70, { expr: "senyum" });
          } else {
            this.show(this.visitor2);
            this.visitor2.pose({ x: 0.95, z: 0.95, rotY: -0.95, expr: "senyum", armL: [0.2, 0.3, 0.5], armR: [0.2, 0.3, 0.5] });
          }
        } else {
          const h = seg(u, 0.72, 0.95);
          this.show(this.hero, this.visitor2);
          this.hero.pose({
            x: 0.10, z: 0.55, rotY: 0.55, expr: "senyum", lean: 0.14 * h, headPitch: 0.2 * h,
            armR: [-1.0, 0.25, 0.3], armL: [-0.85, 0.3, 0.55],
          });
          this.visitor2.pose({
            x: lerp(0.95, 0.72, h), z: lerp(0.95, 0.85, h), rotY: -2.2, expr: "senyum",
            armR: [-1.05, 0.25, 0.25], armL: [0.2, 0.3, 0.5], headPitch: 0.15,
          });
          this.envelope.visible = true;
          this.envelope.position.set(lerp(0.62, 0.38, h), 1.08, 0.72);
          this.envelope.rotation.set(0.3, 0.5, 0.1);
        }
        CAM_B();
        break;
      }
      case 30: { // 530 makam: barisan bersih, hero berjalan menyentuh nisan
        this.light("pagi");
        this.clean(A, 1, 1, 1, 1, 1); this.clean(B, 1, 1, 1, 1, 1);
        this.clean(C, 1, 1, 1, 1, 1); this.clean(D, 1, 1, 1, 1, 1);
        this.walk(this.hero, u, 0.04, 0.96, { x: 2.35, z: 0.88 }, { x: -1.70, z: 0.88 }, -Math.PI / 2,
          { expr: "senyum", armL: [-0.85, 0.55, 0.3] });
        CAM_WIDE();
        break;
      }
      case 31: { // dulu menangis sendirian: anak di makam ibu, senja
        this.light("senja");
        this.show(this.kid);
        const shake = Math.sin(lf * 0.55) * 0.014;
        this.kid.pose({
          x: -1.30, z: 0.60, y: -0.26 + shake, rotY: -0.85, lean: 0.5, expr: "sedih",
          headPitch: 0.6, legL: [-2.05, 2.25], legR: [-1.55, 1.95],
          handLTarget: [-0.10, 1.2, 0.3], handRTarget: [0.10, 1.2, 0.3],
        });
        this.w.catG.group.position.set(-2.95, 0, 0.50);
        CAM_C();
        break;
      }
      case 32: { // sekarang merawat ingatan keluarga lain: tabur + keluarga masuk
        this.light("pagi");
        const t = seg(u, 0.1, 0.95);
        this.clean(A, 1, 1, 1, 1, t);
        this.crouchWork(u, lf, 0.15, 0.35, -0.6, [-0.85, 0.55, -0.60], "tabur", "senyum");
        this.basket.visible = true; this.basket.position.set(-0.18, 0, 0.60);
        if (u < 0.35) {
          this.walk(this.visitor, u, 0.02, 0.35, { x: 2.55, z: 1.70 }, { x: 0.90, z: 0.92 }, -1.70, { expr: "lega" });
          this.walk(this.child, u, 0.02, 0.35, { x: 2.15, z: 1.95 }, { x: 0.80, z: 1.15 }, -1.80, { expr: "senyum" });
        } else {
          this.show(this.visitor, this.child);
          this.visitor.pose({ x: 0.90, z: 0.92, rotY: -0.95, expr: "lega", armL: [0.2, 0.3, 0.5], armR: [-0.75, 0.35, 0.45], headPitch: 0.2 });
          const ct = seg(u, 0.35, 0.9);
          this.child.pose({
            x: lerp(0.80, 0.30, ct), z: lerp(1.15, 0.75, ct), y: -0.18 * ct, rotY: -0.8, expr: "senyum",
            lean: 0.35 * ct, armR: [-1.25, 0.2, 0.15], armL: [0.2, 0.3, 0.5],
            legL: [-1.4 * ct, 1.6 * ct], legR: [-0.9 * ct, 1.2 * ct],
          });
        }
        CAM_B();
        break;
      }
      default: { // 33 penutup: bunga di makam ibu + makam bersih, keluarga berziarah
        this.light("pagi");
        this.clean(A, 1, 1, 1, 1, 1); this.clean(B, 1, 1, 1, 1, 1);
        if (u < 0.5) {
          this.crouchWork(u, lf, -1.35, 0.30, -0.55, [-2.15, 0.55, -0.85], "tabur", "senyum");
          this.basket.visible = true; this.basket.position.set(-0.90, 0, 0.60);
          const t = seg(u, 0.08, 0.5);
          this.petals.forEach((p, i) => {
            const pt = clamp01(t * 1.3 - (i % 6) * 0.08);
            p.visible = pt > 0 && pt < 1;
            p.position.set(lerp(-1.25, -2.15 + Math.sin(i * 2.4) * 0.35, pt),
              lerp(0.95, 0.42, pt * pt) + Math.sin(pt * Math.PI) * 0.2,
              lerp(0.25, -0.85 + Math.cos(i * 1.7) * 0.75, pt));
            p.rotation.set(pt * 5 + i, i, pt * 3);
          });
        } else {
          this.show(this.hero);
          this.hero.pose({
            x: -1.30, z: 0.68, rotY: -0.35, expr: "senyum", blink, headPitch: 0.15,
            armL: [-0.65, 0.3, 0.7], armR: [-0.65, 0.3, 0.7],
          });
          this.basket.visible = true; this.basket.position.set(-0.90, 0, 0.65);
        }
        this.show(this.visitor, this.child);
        this.visitor.pose({ x: 0.72, z: 0.72, rotY: -1.0, expr: "lega", armL: [-0.65, 0.3, 0.7], armR: [-0.65, 0.3, 0.7], headPitch: 0.25 });
        this.child.pose({ x: 0.35, z: 1.05, rotY: -0.85, expr: "senyum", armR: [-1.1, 0.25, 0.3], armL: [0.2, 0.3, 0.5] });
        this.w.catG.group.position.set(-2.95, 0, 0.45);
        const pull = seg(u, 0.55, 1);
        cam(lerp(1.70, 1.95, pull), lerp(1.88, 2.08, pull), lerp(4.90, 5.60, pull), -0.70, 0.90, -0.50);
        break;
      }
    }
  }
}
