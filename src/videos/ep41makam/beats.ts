// Koreografi 33 beat Ep.41: aksi berfase mulai kata kunci, framing sedang,
// transformasi makam kotor->bersih terbaca (ilalang/daun/lumut menyusut,
// tulisan nisan menebal, bunga muncul). Hard cut antar beat.
import * as THREE from "three";
import { Person, Pose, clamp01, ease, lerp, seg, pulse, mat, mesh, V3 } from "./people";
import {
  buildWorld, WorldParts, GraveParts, broom, shears, brush, marker, backpack,
  flowerBasket, jerrycan, tripodPhone, phoneProp, moneyStack,
} from "./world";
import { beatLocal } from "./timing";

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
    for (const g of [this.w.graveA, this.w.graveB, this.w.graveC, this.w.graveD])
      g.group.visible = false;
    this.w.motherGrave.group.visible = true;
    this.w.motorG.visible = false;
    this.w.catG.group.visible = true;
    // reset posisi makam hero ke zona aksi
    for (const g of [this.w.graveA, this.w.graveB, this.w.graveC, this.w.graveD]) {
      g.group.position.set(-0.55, 0, -0.55); g.group.rotation.y = 0.10;
    }
    this.clean(this.w.motherGrave, 1, 1, 1, 1, 1);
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
    const moving = t > 0.001 && t < 0.999;
    const phase = t * Math.hypot(to.x - from.x, to.z - from.z) * 4.2;
    const base: Pose = { x, z, rotY, expr: "serius", ...extra };
    person.pose(moving ? person.walkPose(base, phase) : base);
    return t;
  }
  /** Hero jongkok di samping makam, tangan bekerja ke titik target dunia. */
  private crouchWork(u: number, lf: number, hx: number, hz: number, rotY: number,
    target: [number, number, number], mode: "potong" | "sikat" | "spidol" | "tabur" | "doa" | "saputangan",
    expr: Pose["expr"] = "serius") {
    this.show(this.hero);
    const bob = Math.sin(lf * 0.55) * 0.02;
    const reach = mode === "doa" ? 0 : 0.10 + Math.sin(lf * (mode === "sikat" ? 0.9 : 0.55)) * 0.07;
    // target dunia -> lokal hero (rotasi Y saja)
    const dx = target[0] - hx, dz = target[2] - hz;
    const cos = Math.cos(-rotY), sin = Math.sin(-rotY);
    const lx = dx * cos - dz * sin, lz = dx * sin + dz * cos;
    const handY = target[1] + 0.38; // kompensasi jongkok y=-0.38
    const pose: Pose = {
      x: hx, z: hz, y: -0.38 + bob, rotY, lean: 0.30, expr,
      headPitch: 0.20, headYaw: -0.15,
      legL: [-2.05, 2.25], legR: [-1.55, 1.95],
    };
    if (mode === "doa") {
      pose.handLTarget = [-0.06, 1.18, 0.30]; pose.handRTarget = [0.06, 1.18, 0.30];
      pose.lean = 0.18; pose.headPitch = 0.30;
    } else if (mode === "tabur") {
      const swing = Math.sin(lf * 0.35) * 0.16;
      pose.handRTarget = [lx + swing, handY + 0.25, lz];
      pose.handLTarget = [-0.28, 0.85, 0.25];
      pose.lean = 0.25;
    } else {
      pose.handRTarget = [lx + reach * 0.6, handY, lz + reach];
      pose.handLTarget = [lx - 0.22, handY - 0.08, lz - 0.05];
    }
    this.hero.pose(pose);
  }
  /** Hero berdiri menyapu: sapu miring ke makam, ayunan berfase, daun ke tumpukan. */
  private sweepWork(lf: number, hx: number, hz: number, rotY: number, graveX: number, graveZ: number) {
    this.show(this.hero);
    const stroke = Math.sin(lf * 0.30);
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
  update(frame: number, camera: THREE.PerspectiveCamera) {
    const { beat, lf, u } = beatLocal(frame);
    this.hideAll();
    const cam = (px: number, py: number, pz: number, lx: number, ly: number, lz: number) => {
      camera.position.set(px, py + 0.22, pz + 0.28); camera.lookAt(lx, ly - 0.04, lz);
    };
    // kucing hidup halus + awan bergeser lambat
    this.w.catG.tail.rotation.z = -0.9 + Math.sin(frame * 0.06) * 0.25;
    this.w.catG.head.rotation.y = Math.sin(frame * 0.02) * 0.4;
    this.w.clouds.forEach((c, i) => { c.position.x += Math.sin(frame * 0.001 + i) * 0.0012; });
    const A = this.w.graveA, B = this.w.graveB, C = this.w.graveC, D = this.w.graveD, M = this.w.motherGrave;
    const blink = (lf % 90) > 84 ? 1 : 0;

    switch (beat) {
      case 1: { // hook: potong ilalang makam orang tak dikenal, mulai kata "membersihkan"
        this.light("pagi");
        const t = seg(u, 0.12, 0.92);
        this.clean(A, t, t * 0.7, 0, 0.15, 0);
        this.crouchWork(u, lf, 0.42, 0.28, -0.55, [-0.55, 0.42, -0.35], "potong");
        this.shearsP.bladeA.rotation.z = Math.sin(lf * 0.55) * 0.30;
        this.shearsP.bladeB.rotation.z = -Math.sin(lf * 0.55) * 0.30;
        this.attach(this.shearsP.group, this.hero, "R", 1.15, 0, 0.2);
        this.pack.visible = true; this.pack.position.set(1.18, 0, 0.30); this.pack.rotation.y = -0.4;
        this.basket.visible = true; this.basket.position.set(0.72, 0, -0.15);
        cam(1.35, 1.72, 3.85, -0.35, 0.88, -0.3);
        break;
      }
      case 2: { // perkenalan Ponggo depan makam bersih, motor + kucing
        this.light("siang");
        this.clean(A, 1, 1, 1, 1, 1);
        this.w.motorG.visible = true; this.w.motorG.position.set(2.45, 0, 1.55); this.w.motorG.rotation.y = -0.55;
        this.show(this.hero);
        const wave = u > 0.45 ? Math.sin(lf * 0.5) * 0.35 : 0;
        this.hero.pose({
          x: 0.45, z: 0.35, y: Math.abs(Math.sin(lf * 0.22)) * 0.02, rotY: -0.25 + Math.sin(lf * 0.11) * 0.06,
          expr: "senyum", blink, headPitch: Math.sin(lf * 0.22) * 0.07,
          armL: [0.15 + Math.sin(lf * 0.22) * 0.18, 0.25, 0.4],
          armR: u > 0.45 ? [-2.55, 0.55 + wave, 0.25] : [0.15 + Math.sin(lf * 0.22) * 0.18, 0.25, 0.4],
        });
        this.broomP.visible = true; this.broomP.position.set(0.08, 0.72 + Math.abs(Math.sin(lf * 0.22)) * 0.03, 0.30); this.broomP.rotation.set(0.12, 0, 0.10 + Math.sin(lf * 0.22) * 0.05);
        this.pack.visible = true; this.pack.position.set(1.22, 0, 0.50); this.pack.rotation.y = -0.4;
        cam(1.75, 1.80, 4.25, -0.25, 0.95, -0.2);
        break;
      }
      case 3: { // datang tiap dua hari: jalan masuk jalur bawa sapu + tas
        this.light("pagi");
        this.clean(B, 0.25, 0.2, 0, 0.1, 0);
        const t = this.walk(this.hero, u, 0.05, 0.88, { x: 1.50, z: -0.80 }, { x: 0.80, z: 0.95 }, -0.72,
          { expr: "serius", armR: [-0.55, 0.35, 0.55] });
        this.hero.group.rotation.y = lerp(-0.72, -0.85, seg(u, 0.8, 1));
        this.attach(this.broomP, this.hero, "R", 0.5, 0, 0.15, -0.15);
        this.pack.visible = true;
        this.hero.group.updateMatrixWorld(true);
        const bp = V3(); this.hero.group.getWorldPosition(bp);
        this.pack.position.set(bp.x - Math.sin(this.hero.group.rotation.y) * 0.30, 0.58, bp.z - Math.cos(this.hero.group.rotation.y) * 0.30);
        this.pack.rotation.y = this.hero.group.rotation.y + Math.PI;
        void t;
        cam(2.30, 1.95, 4.95, 0.20, 0.90, 0.0);
        break;
      }
      case 4: { // isi tas dikeluarkan satu-satu: sikat, gunting, spidol, bunga
        this.light("siang");
        this.clean(B, 0.3, 0.25, 0, 0.1, 0);
        this.crouchWork(u, lf, 0.55, 0.62, -0.65, [-0.1, 0.30, 0.25], "sikat", "netral");
        this.pack.visible = true; this.pack.position.set(1.08, 0, 1.02); this.pack.rotation.y = 0.5;
        const items: [THREE.Object3D, number, number][] = [
          [this.brushP, -0.15, 1.18], [this.shearsP.group, 0.18, 1.28],
          [this.markerP, 0.48, 1.2],
        ];
        items.forEach(([o, x, z], i) => {
          const t = seg(u, 0.15 + i * 0.2, 0.35 + i * 0.2);
          o.visible = t > 0;
          o.scale.setScalar(1.35); o.position.set(x, 0.10 + Math.sin(t * Math.PI) * 0.35, z);
          o.rotation.set(1.35, i * 0.6, 0);
        });
        const bt = seg(u, 0.72, 0.95);
        this.basket.visible = bt > 0;
        this.basket.scale.setScalar(0.85); this.basket.position.set(0.68, Math.sin(bt * Math.PI) * 0.3, 1.08);
        cam(1.45, 1.70, 3.9, -0.1, 0.82, 0.1);
        break;
      }
      case 5: { // memilih makam tertutup ilalang: kelilingi, tunjuk yang terparah
        this.light("siang");
        A.group.position.set(-1.85, 0, -0.85); B.group.position.set(-0.55, 0, -0.55); C.group.position.set(0.85, 0, -0.95);
        this.clean(A, 0.45, 0.4, 0.2, 0.4, 0.4);
        this.clean(B, 0, 0, 0, 0.08, 0);
        this.clean(C, 0.7, 0.65, 0.5, 0.6, 0.5);
        const t = this.walk(this.hero, u, 0.05, 0.62, { x: -1.95, z: 1.05 }, { x: 0.42, z: 0.58 }, 1.25, { expr: "serius" });
        if (u > 0.62) {
          this.hero.pose({
            x: 0.42, z: 0.58, rotY: -0.75, expr: "serius", headPitch: 0.22,
            headYaw: Math.sin(lf * 0.16) * 0.28,
            armR: [-1.35 + Math.sin(lf * 0.34) * 0.16, 0.15, 0.08],
            armL: [0.2 + Math.sin(lf * 0.2) * 0.12, 0.3, 0.5], lean: 0.12,
          });
        }
        void t;
        cam(1.95, 1.92, 4.85, -0.45, 0.88, -0.55);
        break;
      }
      case 6: { // potong rumput lalu sapu sampai bersih, tumpukan daun tumbuh
        this.light("siang");
        if (u < 0.48) {
          const t = seg(u, 0.05, 0.48);
          this.clean(B, t, t * 0.35, 0, 0.1, 0);
          this.crouchWork(u, lf, 0.42, 0.30, -0.55, [-0.55, 0.42, -0.3], "potong");
          this.shearsP.bladeA.rotation.z = Math.sin(lf * 0.6) * 0.32;
          this.shearsP.bladeB.rotation.z = -Math.sin(lf * 0.6) * 0.32;
          this.attach(this.shearsP.group, this.hero, "R", 1.15, 0, 0.2);
          cam(1.35, 1.72, 3.85, -0.35, 0.85, -0.3);
        } else {
          const t = seg(u, 0.52, 0.97);
          this.clean(B, 1, t, 0, 0.1, 0);
          this.sweepWork(lf, 0.62, 0.72, -0.85, -0.55, -0.55);
          this.leafPile.visible = true;
          const ps = 0.35 + t * 0.85;
          this.leafPile.position.set(0.28, 0.06, 0.62); this.leafPile.scale.set(ps, 0.48 * ps, ps);
          cam(1.65, 1.80, 4.15, -0.3, 0.88, -0.25);
        }
        break;
      }
      case 7: { // sikat lumut nisan -> tebalkan tulisan spidol (CU sedang)
        this.light("siang");
        if (u < 0.52) {
          const t = seg(u, 0.05, 0.52);
          this.clean(A, 1, 1, t, 0.15, 0);
          this.crouchWork(u, lf, 0.30, -0.05, -0.85, [-0.55, 0.55, -1.38], "sikat");
          this.attach(this.brushP, this.hero, "R", 1.3, 0, 0);
        } else {
          const t = seg(u, 0.55, 0.97);
          this.clean(A, 1, 1, 1, t, 0);
          this.crouchWork(u, lf, 0.30, -0.05, -0.85, [-0.55, 0.58, -1.38], "spidol", "serius");
          this.attach(this.markerP, this.hero, "R", 0.9, 0, 0.3);
        }
        cam(1.05, 1.62, 3.25, -0.42, 0.82, -0.65);
        break;
      }
      case 8: { // tabur bunga: kelopak melayang jatuh ke makam
        this.light("pagi");
        const t = seg(u, 0.18, 0.95);
        this.clean(A, 1, 1, 1, 1, t);
        this.crouchWork(u, lf, 0.45, 0.35, -0.6, [-0.55, 0.55, -0.5], "tabur", "senyum");
        this.basket.visible = true; this.basket.position.set(0.10, 0, 0.55);
        this.petals.forEach((p, i) => {
          const pt = clamp01(t * 1.25 - (i % 6) * 0.07);
          p.visible = pt > 0 && pt < 1;
          const sx = 0.15, sy = 0.95, sz = 0.35;
          const ex = -0.55 + Math.sin(i * 2.4) * 0.38, ez = -0.55 + Math.cos(i * 1.7) * 0.8;
          p.position.set(lerp(sx, ex, pt), lerp(sy, 0.42, pt * pt) + Math.sin(pt * Math.PI) * 0.22, lerp(sz, ez, pt));
          p.rotation.set(pt * 5 + i, i, pt * 3);
        });
        cam(1.30, 1.68, 3.7, -0.35, 0.85, -0.35);
        break;
      }
      case 9: { // sepuluh menit: makam selesai, pindah makam berikut mulai lagi
        this.light("siang");
        this.clean(A, 1, 1, 1, 1, 1);
        C.group.position.set(0.95, 0, -0.75);
        const t2 = seg(u, 0.55, 0.98);
        this.clean(C, t2 * 0.8, t2 * 0.6, 0, 0.1, 0);
        if (u < 0.45) {
          this.show(this.hero);
          this.hero.pose({
            x: 0.45, z: 0.4, rotY: -0.3, expr: "lega", blink,
            armR: [-2.3 + seg(u, 0.1, 0.45) * 0.9, 0.5, 0.9], armL: [0.2, 0.3, 0.5], headPitch: -0.12,
          });
          this.broomP.visible = true; this.broomP.position.set(0.02, 0.72, 0.35); this.broomP.rotation.set(0.12, 0, 0.1);
        } else {
          this.crouchWork(u, lf, 1.52, 0.18, -0.95, [0.95, 0.42, -0.55], "potong");
          this.shearsP.bladeA.rotation.z = Math.sin(lf * 0.6) * 0.32;
          this.shearsP.bladeB.rotation.z = -Math.sin(lf * 0.6) * 0.32;
          this.attach(this.shearsP.group, this.hero, "R", 1.15, 0, 0.2);
        }
        cam(2.20, 1.88, 4.85, 0.25, 0.9, -0.45);
        break;
      }
      case 10: { // bukan keluarga: pengunjung heran menunjuk, hero angkat bahu senyum
        this.light("siang");
        this.clean(C, seg(u, 0.1, 0.9), seg(u, 0.1, 0.9) * 0.8, 0.3, 0.3, 0.3);
        this.crouchWork(u, lf, 0.42, 0.30, -0.55, [-0.55, 0.42, -0.35], "potong", "senyum");
        this.attach(this.shearsP.group, this.hero, "R", 1.15, 0, 0.2);
        this.show(this.visitor);
        const q = pulse(u, 0.25, 0.85);
        this.visitor.pose({
          x: 1.12, z: 1.05, rotY: -0.95, expr: "kaget", headRoll: q * 0.18,
          armR: [-1.25, 0.2, 0.1], armL: [0.2, 0.35, 0.6],
        });
        cam(2.05, 1.85, 4.85, 0.0, 0.92, -0.2);
        break;
      }
      case 11: { // tak bedakan agama: tiga makam beda jenis dibersihkan bergantian
        this.light("siang");
        A.group.position.set(-1.85, 0, -0.85); B.group.position.set(-0.55, 0, -0.55); C.group.position.set(0.85, 0, -0.95);
        const ph = u * 3;
        this.clean(A, clamp01(ph), clamp01(ph), clamp01(ph), 0.8, clamp01(ph - 0.6));
        this.clean(B, clamp01(ph - 1), clamp01(ph - 1), 0.4, 0.6, clamp01(ph - 1.6));
        this.clean(C, clamp01(ph - 2), clamp01(ph - 2), 0.6, 0.7, clamp01(ph - 2.6));
        const spots: [number, number][] = [[-0.95, 0.18], [0.30, 0.48], [1.32, 0.12]];
        const idx = Math.min(2, Math.floor(ph));
        const [hx, hz] = spots[idx];
        this.sweepWork(lf, hx, hz, -0.85, [-1.85, -0.55, 0.85][idx], -0.75);
        cam(1.55, 2.05, 6.15, 0.05, 0.88, -0.6);
        break;
      }
      case 12: { // orang bertanya-tanya: dua warga gestur tanya, hero jawab senyum
        this.light("siang");
        this.clean(B, 1, 1, 1, 1, 0.8);
        this.show(this.hero, this.crowd1, this.crowd2);
        this.hero.pose({
          x: -0.15, z: 0.55, rotY: 0.35, expr: "senyum", blink,
          armR: [-0.9 + Math.sin(lf * 0.22) * 0.25, 0.45, 0.7], armL: [0.25, 0.4, 0.8],
        });
        this.broomP.visible = true; this.broomP.position.set(-0.62, 0.72, 0.5); this.broomP.rotation.set(0.12, 0, -0.08);
        this.crowd1.pose({
          x: 0.82, z: 0.95, y: Math.abs(Math.sin(lf * 0.3)) * 0.025, rotY: -0.85, expr: "kaget",
          headRoll: 0.15 + Math.sin(lf * 0.24) * 0.08,
          armR: [-1.5 + Math.sin(lf * 0.36) * 0.3, 0.7, 0.9],
          armL: [-1.5 + Math.cos(lf * 0.36) * 0.3, 0.7, 0.9],
        });
        this.crowd2.pose({
          x: 1.14, z: 0.55, y: Math.abs(Math.cos(lf * 0.27)) * 0.02, rotY: -1.05, expr: "netral",
          headYaw: Math.sin(lf * 0.2) * 0.2,
          armR: [-0.8 + Math.sin(lf * 0.3) * 0.28, 0.5, 1.15],
          armL: [0.2 + Math.cos(lf * 0.3) * 0.14, 0.3, 0.5],
        });
        cam(1.85, 1.82, 4.65, 0.32, 0.95, 0.15);
        break;
      }
      case 13: { // makam ibu Giriloyo: doa jongkok, bunga, kucing
        this.light("pagi");
        this.crouchWork(u, lf, -0.95, 0.28, -0.55, [-1.75, 0.5, -0.75], "doa", "sedih");
        this.basket.visible = true; this.basket.position.set(-0.55, 0, 0.55);
        this.w.catG.group.position.set(-2.5, 0, 0.35);
        cam(0.55, 1.72, 3.95, -1.25, 0.85, -0.45);
        break;
      }
      case 14: { // kilas balik senja: ibu menggandeng anak sekolah, peluk
        this.light("senja");
        this.clean(A, 0.5, 0.5, 0.4, 0.6, 0.5);
        const t = seg(u, 0.05, 0.55);
        const mx = lerp(0.15, 0.45, t), mz = lerp(-0.75, 0.85, t);
        this.show(this.mother, this.kid);
        const phase = t * 5.5;
        const moving = t > 0.01 && t < 0.99;
        const mBase: Pose = {
          x: mx, z: mz, rotY: 0.18, expr: "senyum",
          armR: [-0.75, 0.55, 0.35], armL: [0.15, 0.25, 0.4],
        };
        this.mother.pose(moving ? this.mother.walkPose(mBase, phase) : mBase);
        const kBase: Pose = {
          x: mx - 0.55, z: mz - 0.10, rotY: 0.18, expr: u > 0.7 ? "sedih" : "senyum",
          armL: [-0.95, 0.6, 0.25], armR: [0.15, 0.25, 0.4],
        };
        this.kid.pose(moving ? this.kid.walkPose(kBase, phase * 1.25) : kBase);
        if (u > 0.68) { // pelukan perpisahan
          const h = seg(u, 0.68, 0.92);
          this.mother.pose({ ...mBase, rotY: lerp(0.18, -0.55, h), lean: 0.22 * h, armR: [-1.15, 0.25, 0.75], armL: [-1.15, 0.25, 0.75], expr: "senyum" });
          this.kid.pose({ ...kBase, x: mx - 0.52 + h * 0.18, rotY: lerp(0.18, 0.65, h), armL: [-1.2, 0.3, 0.8], armR: [-1.2, 0.3, 0.8], expr: "sedih" });
        }
        this.pack.visible = true;
        this.kid.group.updateMatrixWorld(true);
        const kp = V3(); this.kid.group.getWorldPosition(kp);
        this.pack.position.set(kp.x + 0.22, 0.45, kp.z + 0.20); this.pack.scale.setScalar(0.78);
        this.pack.rotation.y = -0.8;
        cam(1.95, 1.85, 4.6, 0.05, 0.92, 0.1);
        break;
      }
      case 15: { // masih SMP: anak berseragam jongkok di makam ibu
        this.light("senja");
        this.show(this.kid);
        const bow = seg(u, 0.15, 0.6);
        this.kid.pose({
          x: -0.90, z: 0.60, y: -0.26 + Math.sin(lf * 0.8) * 0.014, rotY: -0.55,
          lean: 0.30 + bow * 0.22 + Math.sin(lf * 0.8) * 0.02, expr: "sedih",
          headPitch: 0.35 + bow * 0.3 + Math.sin(lf * 0.8) * 0.03, legL: [-2.05, 2.25], legR: [-1.55, 1.95],
          handLTarget: [-0.07, 0.95, 0.28], handRTarget: [0.07, 0.95, 0.28],
        });
        this.pack.visible = true; this.pack.position.set(-0.22, 0, 1.0); this.pack.scale.setScalar(0.65);
        cam(0.55, 1.68, 3.85, -1.25, 0.80, -0.4);
        break;
      }
      case 16: { // menangis di pusara: bahu bergetar, tangan menutup wajah (CU)
        this.light("senja");
        this.show(this.kid);
        const shake = Math.sin(lf * 0.85) * 0.018;
        this.kid.pose({
          x: -0.90, z: 0.60, y: -0.26 + shake, rotY: -0.45, lean: 0.52, expr: "sedih",
          headPitch: 0.62, legL: [-2.05, 2.25], legR: [-1.55, 1.95],
          handLTarget: [-0.10, 1.22, 0.30], handRTarget: [0.10, 1.22, 0.30],
        });
        cam(0.35, 1.55, 3.15, -1.15, 0.78, -0.35);
        break;
      }
      case 17: { // bertahun kemudian tetap ziarah: dewasa jalan bawa bunga ke makam ibu
        this.light("pagi");
        this.walk(this.hero, u, 0.05, 0.72, { x: 1.70, z: 1.95 }, { x: -0.80, z: 0.55 }, -2.25,
          { expr: "netral", armL: [-0.85, 0.3, 0.5] });
        this.hero.group.rotation.y = lerp(-2.25, -0.6, seg(u, 0.68, 0.95));
        if (u > 0.78) this.crouchWork(u, lf, -0.95, 0.30, -0.55, [-1.75, 0.5, -0.75], "doa", "netral");
        this.attach(this.basket, this.hero, "L", 0, 0, 0, -0.34);
        if (u > 0.78) { this.basket.position.set(-0.5, 0, 0.6); this.basket.rotation.set(0, 0.4, 0); }
        cam(1.60, 1.90, 4.95, -0.65, 0.9, -0.2);
        break;
      }
      case 18: { // makam sekeliling ibu tak terawat: hero berdiri memandang barisan kotor
        this.light("siang");
        A.group.position.set(-0.55, 0, -0.55); B.group.position.set(0.85, 0, -0.95); C.group.position.set(-3.15, 0, -0.85);
        this.clean(A, 0, 0, 0, 0.1, 0);
        this.clean(B, 0.05, 0, 0, 0.1, 0);
        this.clean(C, 0.1, 0.05, 0.1, 0.2, 0);
        this.show(this.hero);
        const look = Math.sin(seg(u, 0.15, 0.9) * Math.PI * 1.6) * 0.55;
        this.hero.pose({
          x: -1.0, z: 1.05, rotY: -0.35, expr: "sedih", headYaw: look, headPitch: 0.18,
          armL: [0.2, 0.3, 0.6], armR: [0.2, 0.3, 0.6],
        });
        cam(1.15, 1.95, 5.0, -0.85, 0.88, -0.55);
        break;
      }
      case 19: { // keluarga mereka ke mana: hero garuk kepala, jalur kosong
        this.light("siang");
        this.clean(A, 0, 0, 0, 0.1, 0);
        this.show(this.hero);
        this.hero.pose({
          x: 0.45, z: 0.92, rotY: -0.5, expr: "netral", headRoll: 0.16, headYaw: Math.sin(lf * 0.12) * 0.3,
          armR: [-2.75, 0.35, 1.9], armL: [-0.7, 0.75, 0.25],
        });
        cam(1.70, 1.80, 4.3, -0.25, 0.92, -0.25);
        break;
      }
      case 20: { // mungkin jauh / ongkos mahal / lupa: tiga fase visual
        this.light("siang");
        this.clean(A, 0, 0, 0, 0.1, 0);
        if (u < 0.36) { // keluarga jauh berjalan pergi membawa tas
          this.walk(this.visitor2, u, 0.02, 0.36, { x: 0.9, z: 0.9 }, { x: 1.80, z: 1.65 }, 2.35, { expr: "sedih" });
          this.pack.visible = true;
          this.visitor2.group.updateMatrixWorld(true);
          const vp = V3(); this.visitor2.group.getWorldPosition(vp);
          this.pack.position.set(vp.x - 0.28, 0.62, vp.z - 0.22); this.pack.rotation.y = 0.8;
          this.show(this.hero);
          this.hero.pose({ x: -0.15, z: 0.65, rotY: 0.55, expr: "sedih", armR: [-0.9, 0.3, 0.2], armL: [0.2, 0.3, 0.5] });
        } else if (u < 0.68) { // ongkos mahal: dompet tipis dibuka
          this.show(this.hero);
          this.hero.pose({
            x: 0.35, z: 0.92, rotY: -0.3, expr: "sedih", headPitch: 0.4,
            handLTarget: [-0.16, 1.02, 0.34], handRTarget: [0.16, 1.02, 0.34],
          });
          this.attach(this.wallet, this.hero, "L", 0.5, 0, 0.2, 0.02);
          this.money.visible = true; this.money.position.set(0.35, 0.02, 1.05); this.money.scale.setScalar(0.7);
        } else { // sudah lupa: makam kotor, tak ada yang datang, hero menunduk
          this.show(this.hero);
          this.hero.pose({
            x: 0.45, z: 0.92, y: Math.abs(Math.sin(lf * 0.26)) * 0.018, rotY: -0.55, expr: "sedih",
            headPitch: 0.38, headYaw: Math.sin(lf * 0.26) * 0.3, lean: 0.14,
            armL: [0.25 - Math.abs(Math.sin(lf * 0.26)) * 0.35, 0.35, 0.4],
            armR: [0.25 - Math.abs(Math.sin(lf * 0.26)) * 0.35, 0.35, 0.4],
          });
        }
        cam(1.75, 1.82, 4.4, -0.15, 0.92, -0.15);
        break;
      }
      case 21: { // sejak 2024 bersihkan sendiri: transformasi penuh satu makam
        this.light("pagi");
        const t = seg(u, 0.10, 0.95);
        this.clean(A, t, t, t, t, seg(u, 0.78, 0.98));
        if (u < 0.5) {
          this.crouchWork(u, lf, 0.42, 0.30, -0.55, [-0.55, 0.42, -0.35], "potong");
          this.shearsP.bladeA.rotation.z = Math.sin(lf * 0.6) * 0.32;
          this.shearsP.bladeB.rotation.z = -Math.sin(lf * 0.6) * 0.32;
          this.attach(this.shearsP.group, this.hero, "R", 1.15, 0, 0.2);
        } else {
          this.sweepWork(lf, 0.62, 0.72, -0.85, -0.55, -0.55);
          this.leafPile.visible = true;
          const ps = 0.4 + t * 0.7;
          this.leafPile.position.set(0.28, 0.06, 0.62); this.leafPile.scale.set(ps, 0.48 * ps, ps);
        }
        this.basket.visible = true; this.basket.position.set(0.85, 0, -0.2);
        cam(1.55, 1.78, 4.2, -0.3, 0.88, -0.3);
        break;
      }
      case 22: { // direkam tripod: hero bersih-bersih, sesekali lihat kamera
        this.light("siang");
        const t = seg(u, 0.08, 0.95);
        this.clean(B, t, t, t * 0.8, t, seg(u, 0.8, 0.98));
        this.tripod.group.visible = true;
        this.tripod.group.position.set(1.35, 0, 1.35); this.tripod.group.rotation.y = -2.45;
        this.sweepWork(lf, 0.62, 0.72, -0.85, -0.55, -0.55);
        this.hero.group.rotation.y = -0.85 + pulse(u, 0.55, 0.9) * 0.55;
        cam(2.15, 1.85, 4.55, -0.15, 0.9, -0.2);
        break;
      }
      case 23: { // viral: warga menonton ponsel, menunjuk, tersenyum
        this.light("siang");
        this.clean(B, 1, 1, 1, 1, 1);
        this.sweepWork(lf, 0.05, 0.45, -0.95, -0.55, -0.55);
        this.show(this.crowd1, this.crowd2, this.visitor);
        const bob1 = Math.abs(Math.sin(lf * 0.35)) * 0.05;
        this.crowd1.pose({
          x: 1.28, z: 1.15, y: bob1, rotY: -0.42, expr: "kaget",
          handLTarget: [-0.14, 1.15, 0.34], handRTarget: [0.14, 1.15, 0.34], headPitch: 0.3,
        });
        this.attach(this.phone1, this.crowd1, "R", 0.4, 0, 0, 0.05);
        this.crowd2.pose({
          x: 1.78, z: 0.55, rotY: -0.62, expr: "senyum",
          armR: [-1.9, 0.4, 0.3], armL: [-0.85, 0.3, 0.5],
        });
        this.attach(this.phone2, this.crowd2, "L", 0.4, 0, 0, 0.05);
        this.visitor.pose({
          x: 0.92, z: 1.85, rotY: -0.35, expr: "senyum",
          armR: [-1.35, 0.2, 0.1], armL: [0.2, 0.3, 0.5],
        });
        cam(2.35, 1.92, 5.15, 0.35, 0.92, -0.1);
        break;
      }
      case 24: { // keluarga datang berterima kasih: salaman + bunga ditaruh
        this.light("pagi");
        this.clean(B, 1, 1, 1, 1, 1);
        this.show(this.hero, this.visitor);
        const arrive = seg(u, 0.05, 0.42);
        const vx = lerp(2.15, 0.92, arrive), vz = lerp(2.05, 0.82, arrive);
        const shake = u > 0.5 ? Math.sin(lf * 0.45) * 0.06 : 0;
        this.hero.pose({
          x: 0.18, z: 0.68, rotY: 0.55, expr: "senyum", blink, lean: 0.10,
          armR: [-1.05, 0.25, 0.25], armL: [0.2, 0.3, 0.5], headPitch: 0.12,
        });
        const vBase: Pose = {
          x: vx, z: vz, y: shake, rotY: -1.70, expr: "lega",
          armR: [-1.05, 0.25, 0.25], armL: [-0.75, 0.3, 0.45], headPitch: 0.18,
        };
        this.visitor.pose(arrive > 0.01 && arrive < 0.99 ? this.visitor.walkPose(vBase, arrive * 6) : vBase);
        this.basket.visible = true; this.basket.position.set(-0.15, 0, 0.95);
        cam(1.95, 1.80, 4.35, 0.15, 0.92, 0.05);
        break;
      }
      case 25: { // kehabisan uang: dompet kosong, koin sedikit
        this.light("siang");
        this.clean(A, 0.85, 0.8, 0.7, 0.8, 0.5);
        this.show(this.hero);
        this.hero.pose({
          x: 0.35, z: 0.85, y: Math.abs(Math.sin(lf * 0.4)) * 0.015, rotY: -0.25, expr: "sedih", headPitch: 0.45 + Math.sin(lf * 0.4) * 0.05, lean: 0.12,
          handLTarget: [-0.17, 1.04, 0.36], handRTarget: [0.17, 1.04, 0.36],
        });
        this.attach(this.wallet, this.hero, "L", 0.6, 0, 0.25, 0.02);
        this.pack.visible = true; this.pack.position.set(1.18, 0, 0.55);
        cam(1.45, 1.70, 3.8, -0.05, 0.88, 0.0);
        break;
      }
      case 26: { // berhenti sebulan, tak sanggup bensin: dorong motor
        this.light("siang");
        this.clean(A, 0.6, 0.55, 0.4, 0.6, 0.3);
        this.w.motorG.visible = true;
        const t = seg(u, 0.05, 0.9);
        const mx = lerp(1.50, 0.30, t), mz = lerp(2.15, 1.05, t);
        this.w.motorG.position.set(mx, 0, mz); this.w.motorG.rotation.y = -2.25;
        for (const wh of this.w.motorWheels) wh.rotation.z = t * 9;
        this.walk(this.hero, u, 0.05, 0.9, { x: 2.05, z: 2.55 }, { x: 0.85, z: 1.45 }, -2.3,
          { expr: "sedih", lean: 0.34, armL: [-1.15, 0.35, 0.25], armR: [-1.15, 0.35, 0.25] });
        this.jerry.visible = true; this.jerry.position.set(mx - 0.15, 0.48, mz - 0.1); this.jerry.rotation.y = 0.6;
        cam(2.30, 1.95, 5.15, 0.35, 0.9, 0.3);
        break;
      }
      case 27: { // kerja paruh waktu admin: laptop, keyboard musik, upah kecil
        this.light("ruang");
        this.w.catG.group.visible = false;
        this.show(this.hero);
        const type = Math.sin(lf * 0.9) * 0.03;
        this.hero.pose({
          x: 40.2, z: -0.38, y: -0.10, rotY: Math.PI - 0.85, expr: "serius", sit: 0.85, headPitch: 0.28,
          handLTarget: [-0.17, 1.06 + type, 0.38], handRTarget: [0.17, 1.06 - type, 0.38],
        });
        this.money.visible = u > 0.55;
        this.money.position.set(40.78, 0.83, -1.05);
        cam(41.85, 1.82, 2.75, 40.35, 0.92, -0.7);
        break;
      }
      case 28: { // penonton meminta bantuan: pesan ponsel, hero tersenyum packing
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
            x: lerp(40.2, 39.35, t), z: lerp(-0.38, 0.55, t), rotY: lerp(Math.PI - 0.35, -2.6, t),
            expr: "senyum", lean: 0.25, armR: [-1.0, 0.3, 0.6], armL: [-0.8, 0.35, 0.7],
            legL: [-0.5, 0.8], legR: [0.25, 0.2],
          });
          this.pack.visible = true; this.pack.position.set(39.15, 0, 0.85); this.pack.rotation.y = 0.6;
          this.broomP.visible = true; this.broomP.position.set(38.85, 0.72, 0.75); this.broomP.rotation.set(0.15, 0, -0.12);
        }
        cam(41.9, 1.80, 2.9, 40.0, 0.92, -0.55);
        break;
      }
      case 29: { // permintaan + bayaran seikhlasnya: amplop berpindah tangan
        this.light("siang");
        const t = seg(u, 0.08, 0.75);
        this.clean(D, t, t, t * 0.8, t, seg(u, 0.65, 0.9));
        this.show(this.hero, this.visitor2);
        if (u < 0.72) {
          this.sweepWork(lf, 0.62, 0.72, -0.85, -0.55, -0.55);
          this.visitor2.pose({ x: 1.32, z: 1.0, rotY: -0.95, expr: "senyum", armL: [0.2, 0.3, 0.5], armR: [0.2, 0.3, 0.5] });
        } else {
          const h = seg(u, 0.72, 0.95);
          this.hero.pose({
            x: 0.35, z: 0.55, rotY: 0.55, expr: "senyum", lean: 0.14 * h, headPitch: 0.2 * h,
            armR: [-1.0, 0.25, 0.3], armL: [-0.85, 0.3, 0.55],
          });
          this.visitor2.pose({
            x: lerp(1.32, 0.98, h), z: lerp(1.0, 0.85, h), rotY: -2.2, expr: "senyum",
            armR: [-1.05, 0.25, 0.25], armL: [0.2, 0.3, 0.5], headPitch: 0.15,
          });
          this.envelope.visible = true;
          this.envelope.position.set(lerp(0.82, 0.58, h), 1.08, 0.72);
          this.envelope.rotation.set(0.3, 0.5, 0.1);
        }
        cam(2.0, 1.85, 4.5, 0.1, 0.9, -0.15);
        break;
      }
      case 30: { // 530 makam: barisan makam bersih, hero berjalan menyentuh nisan
        this.light("pagi");
        A.group.position.set(-2.05, 0, -0.85); B.group.position.set(-0.85, 0, -0.6);
        C.group.position.set(0.45, 0, -0.9); D.group.position.set(1.7, 0, -0.65);
        this.clean(A, 1, 1, 1, 1, 1); this.clean(B, 1, 1, 1, 1, 1);
        this.clean(C, 1, 1, 1, 1, 1); this.clean(D, 1, 1, 1, 1, 1);
        const t = this.walk(this.hero, u, 0.04, 0.96, { x: -1.65, z: 0.88 }, { x: 1.45, z: 0.88 }, Math.PI / 2,
          { expr: "senyum", armR: [-0.85, 0.55, 0.3] });
        void t;
        cam(0.70, 2.10, 6.05, -0.15, 0.88, -0.6);
        break;
      }
      case 31: { // dulu menangis sendirian: anak di makam ibu, senja (sudut lain)
        this.light("senja");
        this.show(this.kid);
        const shake = Math.sin(lf * 0.8) * 0.016;
        this.kid.pose({
          x: -0.90, z: 0.60, y: -0.26 + shake, rotY: -0.85, lean: 0.5, expr: "sedih",
          headPitch: 0.6, legL: [-2.05, 2.25], legR: [-1.55, 1.95],
          handLTarget: [-0.10, 1.2, 0.3], handRTarget: [0.10, 1.2, 0.3],
        });
        this.w.catG.group.position.set(-2.55, 0, 0.5);
        cam(-0.15, 1.62, 3.6, -1.35, 0.8, -0.45);
        break;
      }
      case 32: { // sekarang merawat ingatan keluarga lain: tabur + anak keluarga ikut
        this.light("pagi");
        const t = seg(u, 0.1, 0.95);
        this.clean(C, 1, 1, 1, 1, t);
        this.crouchWork(u, lf, 0.45, 0.35, -0.6, [-0.55, 0.55, -0.5], "tabur", "senyum");
        this.basket.visible = true; this.basket.position.set(0.12, 0, 0.6);
        this.show(this.visitor, this.child);
        this.visitor.pose({ x: 1.14, z: 0.92, rotY: -0.95, expr: "lega", armL: [0.2, 0.3, 0.5], armR: [-0.75, 0.35, 0.45], headPitch: 0.2 });
        const ct = seg(u, 0.35, 0.9);
        this.child.pose({
          x: lerp(1.05, 0.55, ct), z: lerp(1.15, 0.75, ct), y: -0.18 * ct, rotY: -0.8, expr: "senyum",
          lean: 0.35 * ct, armR: [-1.25, 0.2, 0.15], armL: [0.2, 0.3, 0.5],
          legL: [-1.4 * ct, 1.6 * ct], legR: [-0.9 * ct, 1.2 * ct],
        });
        cam(1.95, 1.85, 4.85, -0.05, 0.9, -0.2);
        break;
      }
      default: { // 33 penutup: bunga di makam ibu + makam bersih, keluarga berziarah
        this.light("pagi");
        A.group.position.set(-0.55, 0, -0.55); B.group.position.set(0.85, 0, -0.95);
        this.clean(A, 1, 1, 1, 1, 1); this.clean(B, 1, 1, 1, 1, 1);
        if (u < 0.5) {
          this.crouchWork(u, lf, -0.95, 0.30, -0.55, [-1.75, 0.55, -0.75], "tabur", "senyum");
          this.basket.visible = true; this.basket.position.set(-0.5, 0, 0.6);
          const t = seg(u, 0.08, 0.5);
          this.petals.forEach((p, i) => {
            const pt = clamp01(t * 1.3 - (i % 6) * 0.08);
            p.visible = pt > 0 && pt < 1;
            p.position.set(lerp(-0.85, -1.75 + Math.sin(i * 2.4) * 0.35, pt),
              lerp(0.95, 0.42, pt * pt) + Math.sin(pt * Math.PI) * 0.2,
              lerp(0.25, -0.75 + Math.cos(i * 1.7) * 0.75, pt));
            p.rotation.set(pt * 5 + i, i, pt * 3);
          });
        } else {
          this.show(this.hero);
          this.hero.pose({
            x: -0.90, z: 0.68, rotY: -0.35, expr: "senyum", blink, headPitch: 0.15,
            armL: [-0.65, 0.3, 0.7], armR: [-0.65, 0.3, 0.7],
          });
          this.basket.visible = true; this.basket.position.set(-0.5, 0, 0.65);
        }
        this.show(this.visitor, this.child);
        this.visitor.pose({ x: 0.98, z: 0.72, rotY: -1.0, expr: "lega", armL: [-0.65, 0.3, 0.7], armR: [-0.65, 0.3, 0.7], headPitch: 0.25 });
        this.child.pose({ x: 0.60, z: 1.05, rotY: -0.85, expr: "senyum", armR: [-1.1, 0.25, 0.3], armL: [0.2, 0.3, 0.5] });
        this.w.catG.group.position.set(-2.55, 0, 0.45);
        const pull = seg(u, 0.55, 1);
        cam(lerp(1.15, 1.45, pull), lerp(1.85, 2.1, pull), lerp(4.7, 5.5, pull), -0.55, 0.9, -0.45);
        break;
      }
    }
  }
}
