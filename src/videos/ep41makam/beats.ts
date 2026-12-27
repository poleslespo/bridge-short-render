// Koreografi 33 beat Ep.41 v4 — tangan anti-silang (IK clamp sisi di
// people.ts + target kiri/kanan dipisah per mode kerja), kepala menoleh
// ke kamera saat bekerja profil, background variatif (world.ts), kamera
// divariasikan per beat (sudut/jarak/tinggi beda, framing tetap sedang).
// Koreografi 33 beat Ep.41 v3 — PERBAIKAN AKSI (keluhan Rangga 27 Des 07.58:
// "Apa sih jongkok2 g jelas maksutny apa??" pada preview v2).
// Diagnosis v3: pose jongkok lama (y=-0,38, leg pitch -2,05/-1,55) membuat
// paha naik ke depan, kaki terlipat melayang, pantat tak bertumpu; target
// tangan 0,9-1,2 m dari bahu sehingga IK clamp dan alat tak pernah sampai
// makam; celah antar makam cuma 0,25 sehingga hero terjepit di sudut.
// Perbaikan: layout dilebarkan (ibu -2,60, A -1,00, B 0,80, C 2,30, D 3,60,
// gang kerja 0,75), pose berlutut satu lutut / dua lutut / bersila dengan
// sendi eksplisit + bayangan kontak (people.ground), hero di gang SAMPING
// makam menghadap target, alat BESAR ditempatkan persis di target dan
// tangan IK ke gagangnya, keadaan makam berubah progresif dalam beat.
// Kontinuitas morph/kamera meluncur v2 dipertahankan penuh.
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
  petals: THREE.Mesh[] = []; leafPile: THREE.Mesh; weedPile: THREE.Mesh;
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
    this.leafPile = mesh(new THREE.IcosahedronGeometry(0.24, 1), mat("#8a5f30", 0.98, { flatShading: true }), 0, -5, 0);
    this.leafPile.scale.set(1, 0.48, 1); this.root.add(this.leafPile);
    this.weedPile = mesh(new THREE.IcosahedronGeometry(0.23, 1), mat("#5d7d34", 0.98, { flatShading: true }), 0, -5, 0);
    this.weedPile.scale.set(1, 0.5, 1); this.root.add(this.weedPile);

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
      this.envelope, this.wallet, this.leafPile, this.weedPile, this.w.motorG, ...this.petals]) {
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
    this.leafPile.visible = false; this.weedPile.visible = false;
    // skala alat tetap besar & deterministik tiap beat (v3)
    this.shearsP.group.scale.setScalar(1.25);
    this.brushP.scale.setScalar(1.45);
    this.markerP.scale.setScalar(1.25);
    this.broomP.scale.setScalar(1.05);
    this.pack.scale.setScalar(0.8);
    this.basket.scale.setScalar(1);
    for (const r of this.propRoots) r.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      if (m && typeof m.opacity === "number") { m.opacity = 1; m.transparent = false; }
    });
    this.w.motorG.visible = false;
    this.w.catG.group.visible = true;
    this.w.catG.group.position.set(-3.35, 0, 0.55);
    // LAYOUT MAKAM TETAP (v2): tidak pernah disusun ulang antar beat.
    const layout: [GraveParts, number, number][] = [
      [this.w.motherGrave, -2.60, -0.85], [this.w.graveA, -1.00, -0.65],
      [this.w.graveB, 0.80, -0.85], [this.w.graveC, 2.30, -0.70],
      [this.w.graveD, 3.60, -0.90],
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
      ln.scale.y = 0.55 + t * 1.5;
      (ln.material as THREE.MeshStandardMaterial).opacity = 0.35 + 0.65 * t;
      (ln.material as THREE.MeshStandardMaterial).transparent = true;
    });
    g.flowers.forEach((f, i) => { f.visible = flower > (i + 1) / (g.flowers.length + 2); f.scale.set(1.25, 0.62, 1.25); });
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
  /** Dunia -> lokal tokoh (utk hand target IK). gy = offset grup pose tanah. */
  private toLocal(hx: number, hz: number, rotY: number, gy: number, lean: number,
    w: [number, number, number]): [number, number, number] {
    const dx = w[0] - hx, dz = w[2] - hz;
    const cos = Math.cos(rotY), sin = Math.sin(rotY);
    // invers Ry(rotY): lx=dx*cos-dz*sin, lz=dx*sin+dz*cos.
    // arm() menambah sin(lean)*0,18 ke z pergelangan: kompensasi di sini.
    return [dx * cos - dz * sin, w[1] - gy, dx * sin + dz * cos - Math.sin(lean) * 0.18];
  }
  /** Hero BERLUTUT di gang samping makam, alat besar persis di target,
   *  tangan kanan IK ke gagang alat, tangan kiri memegang/menopang.
   *  Mengembalikan posisi dunia tangan kanan (utk kelopak tabur). */
  private kneelWork(u: number, lf: number, hx: number, hz: number, rotY: number,
    target: [number, number, number],
    mode: "potong" | "sikat" | "spidol" | "tabur" | "doa",
    expr: Pose["expr"] = "serius",
    opts: { basket?: [number, number]; ground?: Pose["ground"] } = {}): THREE.Vector3 {
    this.show(this.hero);
    const ground: Pose["ground"] = opts.ground ?? (mode === "doa" ? "cross" : "kneel");
    const gy = ground === "kneel" ? -0.30 : ground === "kneel2" ? -0.42 : -0.44;
    const lean = mode === "doa" ? 0.16 : mode === "tabur" ? 0.24 : 0.34;
    // arah hero -> target (dunia)
    const dir = V3(target[0] - hx, 0, target[2] - hz).normalize();
    // v4: sisi kanan/kiri hero di dunia — tangan kanan selalu di sisi
    // kanan sumbu badan, kiri di sisi kiri (tidak membentuk X).
    const rightD = V3(Math.cos(rotY), 0, -Math.sin(rotY));
    const leftD = rightD.clone().multiplyScalar(-1);
    let handR: [number, number, number], handL: [number, number, number];
    if (mode === "potong") {
      // gunting mencacah rumpun ilalang: ayunan kecil maju-mundur di rumpun
      const chop = Math.sin(lf * 0.42) * 0.055;
      const tip: [number, number, number] = [target[0] + dir.x * chop, target[1] + Math.abs(Math.sin(lf * 0.42)) * 0.04, target[2] + dir.z * chop];
      handR = [tip[0] - dir.x * 0.34 + rightD.x * 0.07, tip[1] + 0.05, tip[2] - dir.z * 0.34 + rightD.z * 0.07];
      // tangan kiri memegang rumpun dari sisi KIRI badan (utara), terpisah
      // jelas dari lengan kanan (selatan) — tidak menyilang di profil.
      handL = [target[0] + leftD.x * 0.20 - dir.x * 0.06, target[1] + 0.16, target[2] + leftD.z * 0.20 - dir.z * 0.06];
      this.hero.pose({
        x: hx, z: hz, rotY, lean, expr, ground, headPitch: 0.30, headYaw: 0.32,
        handRTarget: this.toLocal(hx, hz, rotY, gy, lean, handR),
        handLTarget: this.toLocal(hx, hz, rotY, gy, lean, handL),
      });
      this.shearsP.group.visible = true;
      this.shearsP.bladeA.rotation.z = Math.sin(lf * 0.42) * 0.30;
      this.shearsP.bladeB.rotation.z = -Math.sin(lf * 0.42) * 0.30;
      const bladeDir = V3(tip[0] - handR[0], tip[1] - handR[1] - 0.06, tip[2] - handR[2]).normalize();
      this.shearsP.group.position.set(handR[0] + bladeDir.x * 0.13, handR[1] + bladeDir.y * 0.13, handR[2] + bladeDir.z * 0.13);
      this.shearsP.group.quaternion.setFromUnitVectors(V3(0, 1, 0), bladeDir);
    } else if (mode === "sikat") {
      // sikat menempel permukaan nisan, gerak naik-turun besar & jelas
      const stroke = Math.sin(lf * 0.40) * 0.13;
      const brushPos: [number, number, number] = [target[0], target[1] + stroke, target[2] + 0.10];
      handR = [brushPos[0] + 0.13, brushPos[1] - 0.03, brushPos[2] + 0.15];
      handL = [hx + leftD.x * 0.30 + dir.x * 0.18, 0.50, hz + leftD.z * 0.30 + dir.z * 0.18]; // tangan kiri di lutut kiri
      this.hero.pose({
        x: hx, z: hz, rotY, lean, expr, ground, headPitch: 0.28, headYaw: 0.30,
        handRTarget: this.toLocal(hx, hz, rotY, gy, lean, handR),
        handLTarget: this.toLocal(hx, hz, rotY, gy, lean, handL),
      });
      this.brushP.visible = true;
      this.brushP.position.set(brushPos[0], brushPos[1], brushPos[2]);
      // bulu sikat (+z lokal) menghadap nisan (-z dunia), blok tegak
      this.brushP.rotation.set(Math.sin(lf * 0.40) * 0.10, Math.PI - 0.18, 0.06);
    } else if (mode === "spidol") {
      // ujung spidol menempel garis tulisan, coretan kiri-kanan menebalkan
      const stroke = Math.sin(lf * 0.34) * 0.11;
      const tip: [number, number, number] = [target[0] + stroke, target[1] - Math.abs(Math.sin(lf * 0.17)) * 0.05, target[2]];
      const bodyDir = V3(0.42, 0.72, 0.55).normalize();
      handR = [tip[0] + bodyDir.x * 0.30, tip[1] + bodyDir.y * 0.30, tip[2] + bodyDir.z * 0.30];
      // tangan kiri di lutut kiri (dulu menahan tepi jauh nisan -> menyilang)
      handL = [hx + leftD.x * 0.30 + dir.x * 0.18, 0.50, hz + leftD.z * 0.30 + dir.z * 0.18];
      this.hero.pose({
        x: hx, z: hz, rotY, lean, expr, ground, headPitch: 0.28, headYaw: 0.30,
        handRTarget: this.toLocal(hx, hz, rotY, gy, lean, handR),
        handLTarget: this.toLocal(hx, hz, rotY, gy, lean, handL),
      });
      this.markerP.visible = true;
      this.markerP.position.set(tip[0] + bodyDir.x * 0.29, tip[1] + bodyDir.y * 0.29, tip[2] + bodyDir.z * 0.29);
      this.markerP.quaternion.setFromUnitVectors(V3(0, 1, 0), bodyDir);
    } else if (mode === "tabur") {
      // siklus jelas: ambil dari keranjang -> angkat -> tabur di atas makam
      const bk = opts.basket ?? [hx, hz + 0.55];
      const cyc = (lf % 36) / 36;
      const dip: [number, number, number] = [bk[0], 0.44, bk[1]];
      const over: [number, number, number] = [target[0] + Math.sin(lf * 0.22) * 0.16, target[1] + 0.34, target[2] + Math.cos(lf * 0.19) * 0.14];
      const k = cyc < 0.30 ? seg(cyc, 0.05, 0.30) : cyc < 0.78 ? 1 : 1 - seg(cyc, 0.78, 0.98);
      handR = [lerp(dip[0], over[0], k), lerp(dip[1], over[1], k) + Math.sin(k * Math.PI) * 0.16, lerp(dip[2], over[2], k)];
      // tangan kiri di lutut kiri; keranjang di sisi kanan dekat tangan kanan
      handL = [hx + leftD.x * 0.30 + dir.x * 0.16, 0.50, hz + leftD.z * 0.30 + dir.z * 0.16];
      this.hero.pose({
        x: hx, z: hz, rotY, lean, expr, ground, headPitch: 0.28, headYaw: 0.32,
        handRTarget: this.toLocal(hx, hz, rotY, gy, lean, handR),
        handLTarget: this.toLocal(hx, hz, rotY, gy, lean, handL),
      });
    } else { // doa: bersila, tangan berdoa di dada, kepala menunduk
      handR = [hx + dir.x * 0.30, 0.82, hz + dir.z * 0.30];
      handL = handR;
      const breath = Math.sin(lf * 0.28);
      this.hero.pose({
        x: hx, z: hz, rotY, lean: lean + breath * 0.05, roll: breath * 0.035, expr, ground,
        headPitch: 0.34 + breath * 0.06, headYaw: 0.28,
        handLTarget: [-0.04, 1.15 + breath * 0.03, 0.34], handRTarget: [0.04, 1.15 + breath * 0.03, 0.34],
      });
    }
    return V3(handR[0], handR[1], handR[2]);
  }
  /** Hero berdiri membungkuk menyapu: kipas lidi MENYENTUH atas pusara,
   *  dua tangan menggenggam gagang, ayunan menyapu daun ke tepi. */
  private sweepWork(lf: number, hx: number, hz: number, rotY: number, graveX: number, graveZ: number) {
    this.show(this.hero);
    const stroke = Math.sin(lf * 0.27);
    // ujung kipas di atas pusara, menyapu sepanjang makam
    const tip = V3(graveX + 0.10 + Math.cos(lf * 0.27) * 0.10, 0.40, graveZ + 0.30 + stroke * 0.46);
    const gripTop = V3(hx + Math.sin(rotY) * 0.38, 1.24, hz + Math.cos(rotY) * 0.38);
    const shaft = gripTop.clone().sub(tip).normalize();
    this.broomP.visible = true;
    // origin sapu: kipas lokal -0,86..-0,28, gagang +0,35..+0,98 (skala 1,05)
    this.broomP.position.copy(tip).addScaledVector(shaft, 0.88);
    this.broomP.quaternion.setFromUnitVectors(V3(0, 1, 0), shaft);
    const lean = 0.36 + stroke * 0.04;
    // grip terpisah sisi: kanan bawah-sisi kanan, kiri atas-sisi kiri,
    // lengan sejajar mengikuti gagang (dulu dua tangan segaris -> X).
    const rightD = V3(Math.cos(rotY), 0, -Math.sin(rotY));
    const handR = tip.clone().addScaledVector(shaft, 0.95).addScaledVector(rightD, 0.09);
    const handL = tip.clone().addScaledVector(shaft, 1.28).addScaledVector(rightD, -0.09);
    this.hero.pose({
      x: hx, z: hz, rotY, lean, expr: "serius", headPitch: 0.30, headYaw: 0.30,
      legL: [0.16, 0.22], legR: [-0.20, 0.14],
      handRTarget: this.toLocal(hx, hz, rotY, 0, lean, [handR.x, handR.y, handR.z]),
      handLTarget: this.toLocal(hx, hz, rotY, 0, lean, [handL.x, handL.y, handL.z]),
    });
  }
  /** Sapu lidi disandarkan: kipas di tanah, gagang tegak miring. */
  private broomRest(x: number, z: number, tiltZ = 0.16) {
    this.broomP.visible = true;
    this.broomP.position.set(x, 0.92, z);
    this.broomP.rotation.set(0.06, 0.4, tiltZ);
  }
  /** Sapu dibawa jalan: kipas di atas bahu, gagang di genggaman tangan kanan. */
  private broomCarry(person: Person) {
    this.broomP.visible = true;
    person.group.updateMatrixWorld(true);
    const hand = V3(); person.handRObj.getWorldPosition(hand);
    const back = V3(-Math.sin(person.group.rotation.y), 0, -Math.cos(person.group.rotation.y));
    const dir = V3(back.x * 0.38, -1, back.z * 0.38).normalize(); // +y lokal ke bawah-belakang
    this.broomP.position.copy(hand).addScaledVector(dir, -0.52);
    this.broomP.quaternion.setFromUnitVectors(V3(0, 1, 0), dir);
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
    // v4 kamera variatif: sudut/jarak/tinggi berganti per beat (morph
    // meluncurkan antar framing), framing tetap sedang 45-60%.
    const CAM_A = () => cam(1.05, 1.62, 4.35, -0.78, 0.82, -0.35);   // tenggara sedang
    const CAM_A2 = () => cam(0.55, 1.45, 3.85, -0.85, 0.78, -0.40);  // selatan lebih dekat/rendah
    const CAM_A3 = () => cam(1.65, 1.85, 4.90, -0.70, 0.88, -0.35);  // tenggara jauh/tinggi
    const CAM_B = () => cam(1.85, 1.75, 5.10, -0.18, 0.88, -0.30);   // grup
    const CAM_B2 = () => cam(2.35, 1.55, 4.65, -0.30, 0.85, -0.25);  // grup dari timur rendah
    const CAM_C = () => cam(-0.45, 1.58, 4.10, -2.08, 0.80, -0.45);  // makam ibu
    const CAM_C2 = () => cam(-1.15, 1.42, 3.70, -2.20, 0.76, -0.50); // makam ibu dekat rendah
    const CAM_WIDE = () => cam(1.75, 1.90, 6.05, 0.22, 0.86, -0.60);
    const CAM_ROOM = () => cam(42.95, 1.72, 1.15, 40.05, 0.92, -0.85); // ruang dari timur: wajah profil + keyboard + poster
    // kucing hidup halus + awan bergeser deterministik (v1 akumulatif per
    // panggilan -> lompat di batas chunk render)
    this.w.catG.tail.rotation.z = -0.9 + Math.sin(frame * 0.045) * 0.22;
    this.w.catG.head.rotation.y = Math.sin(frame * 0.016) * 0.35;
    this.w.clouds.forEach((c, i) => { c.position.x = this.cloudBase[i] + Math.sin(frame * 0.0035 + i * 1.7) * 0.45; });
    const A = this.w.graveA, B = this.w.graveB, C = this.w.graveC, D = this.w.graveD;
    const blinkPh = lf % 90;
    const blink = blinkPh > 82 ? Math.sin(((blinkPh - 82) / 8) * Math.PI) : 0;

    switch (beat) {
      case 1: { // hook: berlutut di gang, gunting memotong ilalang makam asing
        this.light("pagi");
        const t = seg(u, 0.12, 0.92);
        this.clean(A, t, t * 0.6, 0, 0.15, 0);
        this.kneelWork(u, lf, -0.08, -0.10, -1.28, [-0.72, 0.58, -0.30], "potong");
        this.weedPile.visible = true;
        const wp = 0.35 + t * 0.9;
        this.weedPile.position.set(-0.28, 0.05, 0.42); this.weedPile.scale.set(wp, 0.72 * wp, wp);
        this.pack.visible = true; this.pack.position.set(0.30, 0, 0.62); this.pack.rotation.y = -0.4;
        this.basket.visible = true; this.basket.position.set(0.02, 0, 0.98); this.basket.scale.setScalar(0.85);
        CAM_A2();
        break;
      }
      case 2: { // perkenalan Ponggo: berdiri samping makam bersih, sapu di tangan kiri, melambai
        this.light("siang");
        this.clean(A, 1, 1, 1, 1, 1);
        this.w.motorG.visible = true; this.w.motorG.position.set(2.95, 0, 0.95); this.w.motorG.rotation.y = -0.55;
        this.show(this.hero);
        const waveT = seg(u, 0.42, 0.60);
        const wave = Math.sin(lf * 0.42) * 0.32 * waveT;
        const armDown: [number, number, number] = [0.15 + Math.sin(lf * 0.18) * 0.15, 0.25, 0.4];
        this.hero.pose({
          x: -0.05, z: 0.72, y: Math.abs(Math.sin(lf * 0.18)) * 0.018, rotY: -0.30 + Math.sin(lf * 0.09) * 0.05,
          expr: "senyum", blink, headPitch: Math.sin(lf * 0.18) * 0.06,
          handLTarget: [-0.42, 1.02, 0.10],
          armR: [lerp(armDown[0], -2.55, waveT), lerp(armDown[1], 0.78 + wave, waveT), lerp(armDown[2], 0.25, waveT)],
        });
        this.broomRest(-0.52, 0.80, 0.10);
        this.pack.visible = true; this.pack.position.set(0.55, 0, 0.95); this.pack.rotation.y = -0.4;
        cam(0.85, 1.55, 4.35, -0.55, 0.90, -0.10);
        break;
      }
      case 3: { // datang tiap dua hari: jalan masuk gang bawa sapu lidi (kipas di bahu) + tas punggung
        this.light("pagi");
        this.clean(A, 0.25, 0.2, 0, 0.1, 0);
        this.walk(this.hero, u, 0.05, 0.88, { x: 1.60, z: 2.05 }, { x: 0.10, z: 1.02 }, -2.05,
          { expr: "serius", armR: [-0.55, 0.35, 0.55] });
        this.hero.group.rotation.y = lerp(-2.05, -1.15, seg(u, 0.8, 1));
        this.broomCarry(this.hero);
        this.pack.visible = true;
        this.hero.group.updateMatrixWorld(true);
        const bp = V3(); this.hero.group.getWorldPosition(bp);
        this.pack.position.set(bp.x - Math.sin(this.hero.group.rotation.y) * 0.30, 0.58, bp.z - Math.cos(this.hero.group.rotation.y) * 0.30);
        this.pack.rotation.y = this.hero.group.rotation.y + Math.PI;
        CAM_B();
        break;
      }
      case 4: { // isi tas: berlutut, keluarkan sikat/gunting/spidol/bunga satu-satu, jejer di tanah
        this.light("siang");
        this.clean(A, 0.3, 0.25, 0, 0.1, 0);
        this.pack.visible = true; this.pack.position.set(0.42, 0, 0.92); this.pack.rotation.y = 0.5;
        const items: [THREE.Object3D, number, number, number][] = [
          [this.brushP, -0.62, 1.22, 1.5], [this.shearsP.group, -0.22, 1.30, 1.45],
          [this.markerP, 0.14, 1.24, 1.55],
        ];
        // tangan kanan mengikuti benda yang sedang dikeluarkan dari tas
        let handNow: [number, number, number] = [0.42, 0.55, 0.92];
        items.forEach(([o, x, z, sc], i) => {
          const t = seg(u, 0.12 + i * 0.21, 0.34 + i * 0.21);
          o.visible = t > 0;
          o.scale.setScalar(lerp(0.7, sc, t));
          const px = lerp(0.42, x, t), pz = lerp(0.92, z, t);
          const py = lerp(0.55, 0.24, t) + Math.sin(t * Math.PI) * 0.34;
          o.position.set(px, py, pz);
          o.rotation.set(-0.18, i * 0.5 - 0.3, i === 1 ? 0.48 : 0.10);
          if (t > 0 && t < 1) handNow = [px, py + 0.06, pz];
          else if (t >= 1 && i === items.length - 1 && u < 0.78) handNow = [x, 0.30, z];
        });
        const bt = seg(u, 0.74, 0.96);
        this.basket.visible = bt > 0;
        this.basket.scale.setScalar(lerp(0.4, 0.95, bt));
        const bx = lerp(0.42, 0.62, bt), bz = lerp(0.92, 1.28, bt);
        this.basket.position.set(bx, Math.sin(bt * Math.PI) * 0.26, bz);
        if (bt > 0 && bt < 1) handNow = [bx, 0.55, bz];
        this.show(this.hero);
        const lean4 = 0.30;
        this.hero.pose({
          x: -0.02, z: 0.48, rotY: 0.28, lean: lean4, expr: "netral", ground: "kneel",
          headPitch: 0.42, headYaw: 0.15,
          handRTarget: this.toLocal(-0.02, 0.48, 0.28, -0.30, lean4, handNow),
          handLTarget: this.toLocal(-0.02, 0.48, 0.28, -0.30, lean4, [-0.38, 0.46, 0.78]),
        });
        cam(0.75, 1.50, 4.05, -0.40, 0.70, 0.20);
        break;
      }
      case 5: { // memilih makam ilalang: menyusuri gang selatan, berhenti, sentuh ilalang terparah
        this.light("siang");
        this.clean(A, 0, 0, 0, 0.08, 0);
        this.clean(B, 0.45, 0.4, 0.2, 0.4, 0.4);
        this.clean(C, 0.75, 0.7, 0.5, 0.65, 0.55);
        if (u <= 0.58) {
          this.walk(this.hero, u, 0.03, 0.58, { x: 0.55, z: 1.05 }, { x: -0.42, z: 0.88 }, -1.62,
            { expr: "serius", headYaw: Math.sin(lf * 0.13) * 0.3, headPitch: 0.15 });
        } else {
          // berputar menghadap makam A, tangan menyentuh rumpun ilalang tinggi
          const k = seg(u, 0.58, 0.80);
          this.show(this.hero);
          const lean5 = 0.20 * k;
          const touch: [number, number, number] = [-0.82, 0.66 + Math.sin(lf * 0.30) * 0.05, 0.30];
          const rest: [number, number, number] = [-0.68, 0.78, 0.92];
          const handL: [number, number, number] = [
            lerp(rest[0], touch[0], k), lerp(rest[1], touch[1], k), lerp(rest[2], touch[2], k)];
          this.hero.pose({
            x: -0.40, z: 0.90, rotY: lerp(-1.62, -0.35, k), expr: "serius", lean: lean5,
            headPitch: 0.24 * k, headYaw: 0.25 * k,
            // sentuh ilalang pakai tangan KIRI (sisi makam); kanan di sisi badan
            handLTarget: this.toLocal(-0.40, 0.90, lerp(-1.62, -0.35, k), 0, lean5, handL),
            armR: [0.2 + Math.sin(lf * 0.17) * 0.10, 0.35, 0.5],
          });
        }
        cam(1.35, 1.70, 5.05, -0.62, 0.86, -0.25);
        break;
      }
      case 6: { // potong ilalang (berlutut, rumpun berkurang + tumpukan tumbuh) lalu sapu pusara
        this.light("siang");
        if (u < 0.48) {
          const t = seg(u, 0.05, 0.48);
          this.clean(A, t, t * 0.3, 0, 0.1, 0);
          this.kneelWork(u, lf, -0.08, -0.10, -1.28, [-0.72, 0.58, -0.30], "potong");
          this.weedPile.visible = true;
          const wp = 0.35 + t * 0.95;
          this.weedPile.position.set(-0.28, 0.05, 0.42); this.weedPile.scale.set(wp, 0.72 * wp, wp);
        } else {
          const t = seg(u, 0.52, 0.97);
          this.clean(A, 1, t, 0, 0.1, 0);
          this.sweepWork(lf, -0.02, 0.30, -1.28, -1.00, -0.65);
          this.leafPile.visible = true;
          const ps = 0.35 + t * 0.9;
          this.leafPile.position.set(-0.30, 0.06, 0.62); this.leafPile.scale.set(ps, 0.66 * ps, ps);
          this.weedPile.visible = true;
          this.weedPile.position.set(-0.28, 0.07, 0.42); this.weedPile.scale.set(1.25, 0.9, 1.25);
        }
        CAM_A3();
        break;
      }
      case 7: { // sikat lumut nisan (lumut hilang) lalu tebalkan tulisan spidol
        this.light("siang");
        if (u < 0.52) {
          const t = seg(u, 0.05, 0.52);
          this.clean(A, 1, 1, t, 0.15, 0);
          this.kneelWork(u, lf, -0.10, -1.18, -1.55, [-0.88, 0.60, -1.47], "sikat");
        } else {
          const t = seg(u, 0.55, 0.97);
          this.clean(A, 1, 1, 1, t, 0);
          this.kneelWork(u, lf, -0.10, -1.18, -1.55, [-1.00, 0.62, -1.45], "spidol", "serius");
        }
        cam(0.95, 1.48, 3.25, -0.82, 0.76, -1.00);
        break;
      }
      case 8: { // tabur bunga: ambil dari keranjang -> tabur, bunga bertambah di makam
        this.light("pagi");
        const t = seg(u, 0.18, 0.95);
        this.clean(A, 1, 1, 1, 1, t);
        const hand = this.kneelWork(u, lf, -0.06, 0.02, -1.28, [-0.95, 0.42, -0.45], "tabur", "senyum",
          { basket: [0.20, 0.58] });
        this.basket.visible = true; this.basket.position.set(0.20, 0, 0.58); this.basket.scale.setScalar(0.88);
        this.petals.forEach((p, i) => {
          const pt = clamp01(t * 1.3 - (i % 6) * 0.08);
          p.visible = pt > 0 && pt < 1;
          const ex = -1.00 + Math.sin(i * 2.4) * 0.36, ez = -0.65 + Math.cos(i * 1.7) * 0.75;
          p.position.set(lerp(hand.x, ex, pt), lerp(hand.y, 0.42, pt * pt) + Math.sin(pt * Math.PI) * 0.18, lerp(hand.z, ez, pt));
          p.rotation.set(pt * 5 + i, i, pt * 3);
          p.scale.setScalar(1.5);
        });
        CAM_A();
        break;
      }
      case 9: { // sepuluh menit selesai: makam A bersih vs B kotor, lap keringat, lalu garap B
        this.light("siang");
        this.clean(A, 1, 1, 1, 1, 1);
        this.clean(B, 0, 0, 0, 0.1, 0);
        if (u < 0.45) {
          this.show(this.hero);
          const wipe = seg(u, 0.12, 0.38);
          this.hero.pose({
            x: -0.08, z: 0.78, rotY: -0.45, expr: "lega", blink, headPitch: -0.08,
            handRTarget: [lerp(0.38, 0.24, wipe), lerp(0.85, 1.64, wipe), 0.28],
            armL: [0.15, 0.40, 0.40], lean: 0.08,
          });
          this.broomRest(-0.55, 0.88, 0.10);
          this.basket.visible = true; this.basket.position.set(0.28, 0, 1.05);
        } else {
          const t2 = seg(u, 0.55, 0.98);
          this.clean(B, t2 * 0.85, t2 * 0.5, 0, 0.1, 0);
          this.kneelWork(u, lf, -0.08, -0.30, 1.28, [0.52, 0.58, -0.50], "potong");
          this.weedPile.visible = true;
          const wp = 0.3 + t2 * 0.8;
          this.weedPile.position.set(0.02, 0.05, 0.30); this.weedPile.scale.set(wp, 0.72 * wp, wp);
        }
        cam(1.85, 1.70, 5.15, -0.30, 0.86, -0.35);
        break;
      }
      case 10: { // bukan keluarga: pengunjung masuk, heran menunjuk hero yang memotong ilalang
        this.light("siang");
        const t = seg(u, 0.1, 0.9);
        this.clean(A, t, t * 0.7, 0.3, 0.3, 0.3);
        this.kneelWork(u, lf, -0.08, -0.10, -1.28, [-0.72, 0.58, -0.30], "potong", "senyum");
        if (u < 0.34) {
          this.walk(this.visitor, u, 0.02, 0.34, { x: 2.30, z: 2.05 }, { x: 1.05, z: 1.38 }, -1.85, { expr: "kaget" });
        } else {
          this.show(this.visitor);
          const q = pulse(u, 0.4, 0.9);
          this.visitor.pose({
            x: 1.05, z: 1.38, rotY: -1.05, expr: "kaget", headRoll: q * 0.16, lean: 0.10,
            armR: [-1.38 + Math.sin(lf * 0.30) * 0.10, 0.38, 0.05],
            armL: [0.2, 0.35, 0.6],
          });
        }
        CAM_B();
        break;
      }
      case 11: { // tak bedakan agama: menyapu makam muslim, keramik, salib bergantian
        this.light("siang");
        const ph = u * 3;
        this.clean(A, clamp01(ph), clamp01(ph), clamp01(ph), 0.8, clamp01(ph - 0.6));
        this.clean(B, clamp01(ph - 1), clamp01(ph - 1), 0.4, 0.6, clamp01(ph - 1.6));
        this.clean(C, clamp01(ph - 2), clamp01(ph - 2), 0.6, 0.7, clamp01(ph - 2.6));
        const spots: [number, number, number, number][] = [
          [-0.02, 0.30, -1.28, -1.00], [0.02, 0.10, 1.28, 0.80], [1.52, 0.15, 1.28, 2.30]];
        const idx = Math.min(2, Math.floor(ph));
        const [hx, hz, ry, gx] = spots[idx];
        this.sweepWork(lf, hx, hz, ry, gx, idx === 0 ? -0.65 : idx === 1 ? -0.85 : -0.70);
        cam(1.05 + idx * 0.9, 1.62, 4.75, -0.60 + idx * 0.85, 0.85, -0.30);
        break;
      }
      case 12: { // orang bertanya-tanya: dua warga masuk, gestur tanya ke hero
        this.light("siang");
        this.clean(A, 1, 1, 1, 1, 0.8);
        this.show(this.hero);
        this.hero.pose({
          x: -0.55, z: 0.95, rotY: 0.30, expr: "senyum", blink,
          armR: [-0.9 + Math.sin(lf * 0.18) * 0.22, 0.45, 0.7], armL: [0.25, 0.4, 0.8],
        });
        this.broomRest(-1.00, 1.02, -0.08);
        if (u < 0.30) {
          this.walk(this.crowd1, u, 0.02, 0.30, { x: 2.55, z: 2.05 }, { x: 0.72, z: 1.32 }, -1.80, { expr: "kaget" });
          this.walk(this.crowd2, u, 0.02, 0.30, { x: 2.90, z: 1.45 }, { x: 1.12, z: 0.98 }, -1.90, { expr: "netral" });
        } else {
          this.show(this.crowd1, this.crowd2);
          this.crowd1.pose({
            x: 0.72, z: 1.32, y: Math.abs(Math.sin(lf * 0.24)) * 0.022, rotY: -0.95, expr: "kaget",
            headRoll: 0.15 + Math.sin(lf * 0.19) * 0.07,
            armR: [-0.75 + Math.sin(lf * 0.28) * 0.18, 1.0, 0.55],
            armL: [-0.75 + Math.cos(lf * 0.28) * 0.18, 1.0, 0.55],
          });
          this.crowd2.pose({
            x: 1.12, z: 0.98, y: Math.abs(Math.cos(lf * 0.22)) * 0.018, rotY: -1.15, expr: "netral",
            headYaw: Math.sin(lf * 0.16) * 0.18,
            armR: [-0.85 + Math.sin(lf * 0.24) * 0.24, 0.65, 0.75],
            armL: [0.2 + Math.cos(lf * 0.24) * 0.12, 0.3, 0.5],
          });
        }
        CAM_B();
        break;
      }
      case 13: { // makam ibu Giriloyo: bersila berdoa di samping makam ibu, keranjang bunga, kucing
        this.light("pagi");
        this.kneelWork(u, lf, -1.92, 0.38, -0.78, [-2.60, 0.5, -0.85], "doa", "sedih");
        this.basket.visible = true; this.basket.position.set(-1.30, 0, 0.98); this.basket.scale.setScalar(0.88);
        this.w.catG.group.position.set(-3.35, 0, 0.45);
        CAM_C2();
        break;
      }
      case 14: { // kilas balik senja: ibu menggandeng anak masuk, peluk
        this.light("senja");
        const t = seg(u, 0.02, 0.55);
        const mx = lerp(-1.85, -0.35, t), mz = lerp(0.55, 1.30, t);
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
          const sway = Math.sin(lf * 0.32) * 0.085 * h;
          const swayX = Math.sin(lf * 0.32) * 0.045 * h;
          this.mother.pose({ ...mBase, x: mx + swayX, y: Math.abs(Math.sin(lf * 0.32)) * 0.035 * h, rotY: lerp(0.18, -0.55, h), roll: sway, lean: 0.22 * h, headPitch: 0.18 * h + Math.sin(lf * 0.32) * 0.08 * h, headRoll: sway * 0.7, armR: hugArm(mBase.armR!), armL: hugArm(mBase.armL!), expr: "senyum" });
          this.kid.pose({ ...kBase, x: mx - 0.52 + h * 0.18 + swayX, y: Math.abs(Math.sin(lf * 0.32 + 0.4)) * 0.028 * h, rotY: lerp(0.18, 0.65, h), roll: sway * 1.25, headPitch: 0.22 * h + Math.sin(lf * 0.32) * 0.06 * h, armL: hugArm(kBase.armL!), armR: hugArm(kBase.armR!), expr: "sedih" });
        } else {
          this.mother.pose(this.mother.walkPose(mBase, phase, amp));
          this.kid.pose(this.kid.walkPose(kBase, phase * 1.25, amp));
        }
        this.pack.visible = true;
        this.kid.group.updateMatrixWorld(true);
        const kp = V3(); this.kid.group.getWorldPosition(kp);
        this.pack.position.set(kp.x + 0.22, 0.45, kp.z + 0.20); this.pack.scale.setScalar(0.78);
        this.pack.rotation.y = -0.8;
        cam(1.15, 1.68, 5.00, -0.95, 0.86, -0.10);
        break;
      }
      case 15: { // masih SMP: anak berseragam bersila berdoa di makam ibu
        this.light("senja");
        this.show(this.kid);
        const bow = seg(u, 0.15, 0.6);
        this.kid.pose({
          x: -1.92, z: 0.42, y: Math.sin(lf * 0.40) * 0.008, rotY: -0.92,
          lean: 0.18 + bow * 0.16, expr: "sedih", ground: "cross",
          headPitch: 0.38 + bow * 0.22,
          handLTarget: [-0.04, 1.06, 0.32], handRTarget: [0.04, 1.06, 0.32],
        });
        this.pack.visible = true; this.pack.position.set(-1.42, 0, 0.85); this.pack.scale.setScalar(0.55);
        cam(-0.85, 1.45, 3.80, -2.05, 0.72, -0.35);
        break;
      }
      case 16: { // menangis di pusara ibu: bersila, bahu bergetar, tangan menutup wajah
        this.light("senja");
        this.show(this.kid);
        const shake = Math.sin(lf * 0.55) * 0.012;
        this.kid.pose({
          x: -1.92, z: 0.42, y: shake, rotY: -0.82, lean: 0.34, expr: "sedih", ground: "cross",
          headPitch: 0.58,
          handLTarget: [-0.10, 1.30, 0.30], handRTarget: [0.10, 1.30, 0.30],
        });
        cam(-0.95, 1.38, 3.35, -2.00, 0.68, -0.30);
        break;
      }
      case 17: { // bertahun kemudian tetap ziarah: jalan bawa keranjang, lalu bersila berdoa
        this.light("pagi");
        if (u <= 0.78) {
          this.walk(this.hero, u, 0.05, 0.72, { x: 1.70, z: 2.05 }, { x: -1.70, z: 0.72 }, -2.15,
            { expr: "netral", armL: [-0.85, 0.3, 0.5] });
          this.hero.group.rotation.y = lerp(-2.15, -0.95, seg(u, 0.68, 0.78));
          this.attach(this.basket, this.hero, "L", 0, 0, 0, -0.34);
        } else {
          this.kneelWork(u, lf, -1.92, 0.38, -0.78, [-2.60, 0.5, -0.85], "doa", "netral");
          this.basket.visible = true; this.basket.position.set(-1.30, 0, 0.98); this.basket.scale.setScalar(0.88); this.basket.rotation.set(0, 0.4, 0);
        }
        const ck = seg(u, 0.32, 0.85);
        cam(lerp(1.85, -0.45, ck), lerp(1.72, 1.56, ck), lerp(5.10, 4.10, ck),
          lerp(-0.55, -2.08, ck), lerp(0.88, 0.80, ck), lerp(-0.30, -0.45, ck));
        break;
      }
      case 18: { // makam sekeliling ibu tak terawat: hero memandang barisan kotor vs ibu bersih
        this.light("siang");
        this.clean(A, 0, 0, 0, 0.1, 0);
        this.clean(B, 0.05, 0, 0, 0.1, 0);
        this.clean(C, 0.1, 0.05, 0.1, 0.2, 0);
        this.show(this.hero);
        const look = Math.sin(seg(u, 0.15, 0.9) * Math.PI * 1.6) * 0.5;
        this.hero.pose({
          x: -1.38, z: 1.12, rotY: -0.30, expr: "sedih", headYaw: look, headPitch: 0.18,
          armL: [0.2, 0.4, 0.6], armR: [-0.85, 0.55, 0.25],
        });
        cam(0.95, 1.80, 5.60, -1.25, 0.86, -0.55);
        break;
      }
      case 19: { // keluarga mereka ke mana: garuk kepala, memandang gang kosong
        this.light("siang");
        this.clean(A, 0, 0, 0, 0.1, 0);
        this.show(this.hero);
        this.hero.pose({
          x: -0.15, z: 1.02, rotY: -0.45, expr: "netral", headRoll: 0.14,
          headYaw: Math.sin(lf * 0.10) * 0.26,
          handRTarget: [0.30, 1.68 + Math.sin(lf * 0.45) * 0.03, 0.12],
          armL: [-0.7, 0.85, 0.25],
        });
        CAM_A3();
        break;
      }
      case 20: { // mungkin jauh / ongkos mahal / lupa: tiga fase (dimorph)
        this.light("siang");
        this.clean(A, 0, 0, 0, 0.1, 0);
        if (u < 0.36) {
          this.walk(this.visitor2, u, 0.02, 0.36, { x: 0.55, z: 1.02 }, { x: 1.85, z: 1.95 }, 2.15, { expr: "sedih" });
          this.pack.visible = true;
          this.visitor2.group.updateMatrixWorld(true);
          const vp = V3(); this.visitor2.group.getWorldPosition(vp);
          this.pack.position.set(vp.x - 0.28, 0.62, vp.z - 0.22); this.pack.rotation.y = 0.8;
          this.show(this.hero);
          this.hero.pose({ x: -0.52, z: 0.95, rotY: 0.55, expr: "sedih", armR: [-0.9, 0.3, 0.2], armL: [0.2, 0.3, 0.5] });
        } else if (u < 0.68) {
          this.show(this.hero);
          this.hero.pose({
            x: -0.15, z: 1.02, rotY: -0.3, expr: "sedih", headPitch: 0.4,
            handLTarget: [-0.14, 0.94, 0.38], handRTarget: [0.14, 0.94, 0.38],
          });
          this.attach(this.wallet, this.hero, "L", 0.5, 0, 0.2, 0.02);
          this.money.visible = true; this.money.position.set(-0.15, 0.02, 1.28); this.money.scale.setScalar(0.7);
        } else {
          this.show(this.hero);
          this.hero.pose({
            x: -0.15, z: 1.02, y: Math.abs(Math.sin(lf * 0.20)) * 0.016, rotY: -0.55, expr: "sedih",
            headPitch: 0.38, headYaw: Math.sin(lf * 0.20) * 0.26, lean: 0.14,
            armL: [0.25 - Math.abs(Math.sin(lf * 0.20)) * 0.32, 0.35, 0.4],
            armR: [0.25 - Math.abs(Math.sin(lf * 0.20)) * 0.32, 0.35, 0.4],
          });
        }
        CAM_B();
        break;
      }
      case 21: { // sejak 2024 bersihkan sendiri: potong ilalang lalu sapu, makam berubah penuh
        this.light("pagi");
        const t = seg(u, 0.10, 0.95);
        this.clean(A, t, t, t, t, seg(u, 0.78, 0.98));
        if (u < 0.5) {
          this.kneelWork(u, lf, -0.08, -0.10, -1.28, [-0.72, 0.58, -0.30], "potong");
          this.weedPile.visible = true;
          const wp = 0.35 + t * 1.1;
          this.weedPile.position.set(-0.28, 0.05, 0.42); this.weedPile.scale.set(wp, 0.72 * wp, wp);
        } else {
          this.sweepWork(lf, -0.02, 0.30, -1.28, -1.00, -0.65);
          this.leafPile.visible = true;
          const ps = 0.4 + t * 0.85;
          this.leafPile.position.set(-0.30, 0.06, 0.62); this.leafPile.scale.set(ps, 0.66 * ps, ps);
        }
        this.basket.visible = true; this.basket.position.set(0.24, 0, 0.92); this.basket.scale.setScalar(0.9);
        CAM_A();
        break;
      }
      case 22: { // direkam tripod: menyapu makam, sesekali menoleh ke kamera ponsel
        this.light("siang");
        const t = seg(u, 0.08, 0.95);
        this.clean(A, t, t, t * 0.8, t, seg(u, 0.8, 0.98));
        this.tripod.group.visible = true;
        this.tripod.group.position.set(1.28, 0, 1.98); this.tripod.group.rotation.y = 1.15; this.tripod.group.scale.setScalar(0.82);
        this.sweepWork(lf, -0.02, 0.30, -1.28, -1.00, -0.65);
        this.hero.group.rotation.y = -1.28 + pulse(u, 0.55, 0.9) * 0.85;
        CAM_B();
        break;
      }
      case 23: { // viral: warga menonton ponsel sambil hero menyapu di latar gang
        this.light("siang");
        this.clean(A, 1, 1, 1, 1, 1);
        this.sweepWork(lf, -0.02, 0.30, -1.28, -1.00, -0.65);
        if (u < 0.32) {
          this.walk(this.crowd1, u, 0.02, 0.32, { x: 2.65, z: 2.10 }, { x: 0.88, z: 1.28 }, -1.85, { expr: "kaget" });
          this.walk(this.crowd2, u, 0.02, 0.32, { x: 3.00, z: 1.45 }, { x: 1.32, z: 0.80 }, -1.95, { expr: "senyum" });
          this.walk(this.visitor, u, 0.02, 0.32, { x: 2.90, z: 2.55 }, { x: 1.30, z: 1.62 }, -1.95, { expr: "senyum" });
        } else {
          this.show(this.crowd1, this.crowd2, this.visitor);
          const bob1 = Math.abs(Math.sin(lf * 0.27)) * 0.04;
          this.crowd1.pose({
            x: 0.88, z: 1.28, y: bob1, rotY: -0.55, expr: "kaget",
            handLTarget: [-0.11, 1.12, 0.36], handRTarget: [0.11, 1.12, 0.36], headPitch: 0.3,
          });
          this.crowd2.pose({
            x: 1.32, z: 0.80, rotY: -0.75, expr: "senyum",
            armR: [-2.1, 0.65, 0.3], armL: [-0.85, 0.45, 0.5],
          });
          this.visitor.pose({
            x: 1.30, z: 1.62, rotY: -0.65, expr: "senyum",
            armR: [-1.35, 0.45, 0.1], armL: [0.2, 0.4, 0.5],
          });
        }
        this.attach(this.phone1, this.crowd1, "R", 0.4, 0, 0, 0.05);
        this.attach(this.phone2, this.crowd2, "L", 0.4, 0, 0, 0.05);
        CAM_B();
        break;
      }
      case 24: { // keluarga datang berterima kasih: salaman di gang selatan makam bersih
        this.light("pagi");
        this.clean(A, 1, 1, 1, 1, 1);
        this.show(this.hero, this.visitor);
        const arrive = seg(u, 0.05, 0.42);
        const vx = lerp(1.95, 0.58, arrive), vz = lerp(2.10, 1.18, arrive);
        const shake = u > 0.5 ? Math.sin(lf * 0.36) * 0.04 : 0;
        this.hero.pose({
          x: -0.45, z: 0.88, rotY: 0.85, expr: "senyum", blink, lean: 0.10,
          handRTarget: this.toLocal(-0.45, 0.88, 0.85, 0, 0.10, [0.04, 1.02 + shake, 1.02]),
          armL: [0.2, 0.3, 0.5], headPitch: 0.12,
        });
        const vBase: Pose = {
          x: vx, z: vz, rotY: -1.95, expr: "lega",
          handRTarget: this.toLocal(vx, vz, -1.95, 0, 0.08, [0.04, 1.02 + shake, 1.02]),
          armL: [-0.75, 0.3, 0.45], headPitch: 0.18, lean: 0.08,
        };
        const vAmp = ease(clamp01(Math.min(arrive, 1 - arrive) * 5));
        this.visitor.pose(this.visitor.walkPose(vBase, arrive * 6, vAmp));
        this.basket.visible = true; this.basket.position.set(-0.85, 0, 1.12);
        CAM_B();
        break;
      }
      case 25: { // kehabisan uang: dompet kosong dibuka dua tangan
        this.light("siang");
        this.clean(A, 0.85, 0.8, 0.7, 0.8, 0.5);
        this.show(this.hero);
        this.hero.pose({
          x: -0.15, z: 1.02, y: Math.abs(Math.sin(lf * 0.30)) * 0.014, rotY: -0.25, expr: "sedih",
          headPitch: 0.45 + Math.sin(lf * 0.30) * 0.04, lean: 0.12,
          handLTarget: [-0.19, 0.97, 0.40], handRTarget: [0.27, 0.90, 0.34],
        });
        this.attach(this.wallet, this.hero, "L", 0.6, 0, 0.25, 0.02);
        this.pack.visible = true; this.pack.position.set(0.55, 0, 0.95);
        CAM_A2();
        break;
      }
      case 26: { // berhenti sebulan, tak sanggup bensin: dorong motor
        this.light("siang");
        this.clean(A, 0.6, 0.55, 0.4, 0.6, 0.3);
        this.w.motorG.visible = true;
        const t = seg(u, 0.05, 0.9);
        const mx = lerp(0.82, 0.02, t), mz = lerp(1.05, 0.92, t);
        this.w.motorG.position.set(mx, 0, mz); this.w.motorG.rotation.y = -2.25;
        for (const wh of this.w.motorWheels) wh.rotation.z = t * 9;
        this.walk(this.hero, u, 0.05, 0.9, { x: 1.18, z: 1.22 }, { x: 0.44, z: 1.10 }, -2.3,
          { expr: "sedih", lean: 0.34, armL: [-1.05, 0.62, 0.18], armR: [-1.05, 0.62, 0.18] });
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
          x: 40.2, z: -0.38, rotY: Math.PI - 0.85, expr: "serius", sit: 1, headPitch: 0.28,
          handLTarget: [-0.15, 1.04 + type, 0.38], handRTarget: [0.15, 1.04 - type, 0.38],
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
            x: 40.2, z: -0.38, rotY: Math.PI - 0.35, expr: u > 0.3 ? "senyum" : "netral", sit: 1, headPitch: 0.32,
            handLTarget: [-0.11, 1.10, 0.38], handRTarget: [0.11, 1.10, 0.38],
          });
          this.attach(this.phone1, this.hero, "R", 0.45, 0, 0, 0.06);
        } else {
          const t = seg(u, 0.55, 0.95);
          this.hero.pose({
            x: lerp(40.2, 39.80, t), z: lerp(-0.38, 0.35, t), rotY: lerp(Math.PI - 0.35, -2.6, t),
            expr: "senyum", lean: 0.25, armR: [-1.0, 0.5, 0.6], armL: [-0.8, 0.55, 0.7],
            legL: [-0.5, 0.8], legR: [0.25, 0.2],
          });
          this.pack.visible = true; this.pack.position.set(39.95, 0, 0.62); this.pack.rotation.y = 0.6;
          this.broomRest(39.55, 0.55, -0.12);
        }
        if (u < 0.55) CAM_ROOM(); else cam(42.55, 1.62, 2.35, 39.95, 0.88, 0.05);
        break;
      }
      case 29: { // permintaan + bayaran seikhlasnya: menyapu, lalu amplop berpindah tangan
        this.light("siang");
        const t = seg(u, 0.08, 0.75);
        this.clean(A, t, t, t * 0.8, t, seg(u, 0.65, 0.9));
        if (u < 0.72) {
          this.sweepWork(lf, -0.02, 0.30, -1.28, -1.00, -0.65);
          if (u < 0.30) {
            this.walk(this.visitor2, u, 0.02, 0.30, { x: 2.65, z: 2.05 }, { x: 0.92, z: 1.28 }, -1.85, { expr: "senyum" });
          } else {
            this.show(this.visitor2);
            this.visitor2.pose({ x: 0.92, z: 1.28, rotY: -1.05, expr: "senyum", armL: [0.2, 0.3, 0.5], armR: [0.2, 0.3, 0.5] });
          }
        } else {
          const h = seg(u, 0.72, 0.95);
          this.show(this.hero, this.visitor2);
          this.hero.pose({
            x: -0.25, z: 0.85, rotY: 0.80, expr: "senyum", lean: 0.14 * h, headPitch: 0.2 * h,
            handRTarget: this.toLocal(-0.25, 0.85, 0.80, 0, 0.14 * h, [lerp(0.40, 0.12, h), 1.08, 1.02]),
            armL: [-0.85, 0.3, 0.55],
          });
          this.visitor2.pose({
            x: lerp(0.92, 0.72, h), z: lerp(1.28, 1.18, h), rotY: -2.05, expr: "senyum",
            handRTarget: this.toLocal(lerp(0.92, 0.72, h), lerp(1.28, 1.18, h), -2.05, 0, 0.08, [lerp(0.40, 0.12, h), 1.08, 1.02]),
            armL: [0.2, 0.3, 0.5], headPitch: 0.15, lean: 0.08,
          });
          this.envelope.visible = true;
          this.envelope.position.set(lerp(0.40, 0.12, h), 1.10, 1.02);
          this.envelope.rotation.set(0.3, 0.5, 0.1);
          this.envelope.scale.setScalar(1.35);
        }
        CAM_B();
        break;
      }
      case 30: { // 530 makam: barisan bersih, hero berjalan menyusuri sambil menyentuh nisan kaki
        this.light("pagi");
        this.clean(A, 1, 1, 1, 1, 1); this.clean(B, 1, 1, 1, 1, 1);
        this.clean(C, 1, 1, 1, 1, 1); this.clean(D, 1, 1, 1, 1, 1);
        this.walk(this.hero, u, 0.04, 0.96, { x: 1.55, z: 1.05 }, { x: -0.85, z: 1.05 }, -Math.PI / 2,
          { expr: "senyum", handLTarget: [-0.52, 0.92, 0.10], armR: [0.15, 0.4, 0.45] });
        const ck30 = seg(u, 0.05, 0.95);
        cam(lerp(2.15, 0.55, ck30), 1.82, 5.85, lerp(0.55, -0.85, ck30), 0.86, -0.55);
        break;
      }
      case 31: { // dulu menangis sendirian: anak bersila menutup wajah di makam ibu, senja
        this.light("senja");
        this.show(this.kid);
        const shake = Math.sin(lf * 0.55) * 0.012;
        this.kid.pose({
          x: -1.92, z: 0.42, y: shake, rotY: -0.82, lean: 0.34, expr: "sedih", ground: "cross",
          headPitch: 0.58,
          handLTarget: [-0.10, 1.30, 0.30], handRTarget: [0.10, 1.30, 0.30],
        });
        this.w.catG.group.position.set(-3.35, 0, 0.50);
        cam(-0.95, 1.38, 3.35, -2.00, 0.68, -0.30);
        break;
      }
      case 32: { // sekarang merawat ingatan keluarga lain: tabur bunga, keluarga datang, anak menaruh bunga
        this.light("pagi");
        const t = seg(u, 0.1, 0.95);
        this.clean(A, 1, 1, 1, 1, t);
        this.kneelWork(u, lf, -0.06, 0.02, -1.28, [-0.95, 0.42, -0.45], "tabur", "senyum",
          { basket: [0.20, 0.58] });
        this.basket.visible = true; this.basket.position.set(0.20, 0, 0.58); this.basket.scale.setScalar(0.88);
        if (u < 0.35) {
          this.walk(this.visitor, u, 0.02, 0.35, { x: 2.65, z: 2.15 }, { x: 1.18, z: 1.38 }, -1.85, { expr: "lega" });
          this.walk(this.child, u, 0.02, 0.35, { x: 2.15, z: 2.30 }, { x: 0.55, z: 1.30 }, -1.95, { expr: "senyum" });
        } else {
          this.show(this.visitor, this.child);
          this.visitor.pose({ x: 1.18, z: 1.38, rotY: -1.05, expr: "lega", handLTarget: [-0.085, 1.12, 0.30], handRTarget: [0.085, 1.12, 0.30], headPitch: 0.25 });
          const ct = seg(u, 0.35, 0.9);
          const cx = lerp(0.55, -0.55, ct), cz = lerp(1.30, 0.68, ct);
          this.child.pose({
            x: cx, z: cz, rotY: -0.85, expr: "senyum", ground: ct > 0.55 ? "kneel2" : undefined,
            lean: 0.30 * ct, headPitch: 0.30 * ct,
            // taruh bunga pakai tangan KIRI (sisi makam), kanan di sisi badan
            handLTarget: this.toLocal(cx, cz, -0.85, ct > 0.55 ? -0.42 * 0.60 : 0, 0.30 * ct,
              [lerp(0.25, -0.80, ct), lerp(0.75, 0.44, ct), lerp(1.05, 0.32, ct)]),
            armR: [0.2, 0.45, 0.5],
          });
        }
        CAM_B();
        break;
      }
      default: { // 33 penutup: tabur bunga makam ibu, lalu berdiri berdoa bersama keluarga
        this.light("pagi");
        this.clean(A, 1, 1, 1, 1, 1); this.clean(B, 1, 1, 1, 1, 1);
        if (u < 0.5) {
          const hand = this.kneelWork(u, lf, -1.90, 0.30, -0.95, [-2.55, 0.42, -0.55], "tabur", "senyum",
            { basket: [-1.58, 0.55] });
          this.basket.visible = true; this.basket.position.set(-1.58, 0, 0.55); this.basket.scale.setScalar(0.88);
          const t = seg(u, 0.08, 0.5);
          this.petals.forEach((p, i) => {
            const pt = clamp01(t * 1.3 - (i % 6) * 0.08);
            p.visible = pt > 0 && pt < 1;
            p.position.set(lerp(hand.x, -2.60 + Math.sin(i * 2.4) * 0.35, pt),
              lerp(hand.y, 0.42, pt * pt) + Math.sin(pt * Math.PI) * 0.18,
              lerp(hand.z, -0.85 + Math.cos(i * 1.7) * 0.72, pt));
            p.rotation.set(pt * 5 + i, i, pt * 3);
            p.scale.setScalar(1.5);
          });
        } else {
          this.show(this.hero);
          this.hero.pose({
            x: -1.62, z: 0.72, rotY: -0.55, expr: "senyum", blink, headPitch: 0.22,
            handLTarget: [-0.085, 1.12, 0.30], handRTarget: [0.085, 1.12, 0.30],
          });
          this.basket.visible = true; this.basket.position.set(-1.45, 0, 0.82);
        }
        this.show(this.visitor, this.child);
        this.visitor.pose({ x: 0.42, z: 1.18, rotY: -1.05, expr: "lega", handLTarget: [-0.085, 1.12, 0.30], handRTarget: [0.085, 1.12, 0.30], headPitch: 0.25 });
        this.child.pose({ x: -0.05, z: 1.45, rotY: -0.90, expr: "senyum", handLTarget: [-0.08, 1.12, 0.28], handRTarget: [0.08, 1.12, 0.28], headPitch: 0.22 });
        this.w.catG.group.position.set(-3.35, 0, 0.45);
        const pull = seg(u, 0.55, 1);
        cam(lerp(1.30, 1.60, pull), lerp(1.72, 1.92, pull), lerp(5.45, 6.05, pull), -1.18, 0.88, -0.50);
        break;
      }
    }
  }
}
