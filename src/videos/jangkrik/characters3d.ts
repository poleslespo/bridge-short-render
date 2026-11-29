// Tokoh 3D rigged (GLB Mixamo, hasil image-to-3D) + sprite desain latar
// untuk Katanya Warga ep.12 "Jangkrik" v2.
//
// 6 GLB SUDAH DI-RIG (Mixamo, 21-41 tulang, TANPA klip animasi):
//   boy, girl, ibuDesa, pakLurah, ibuWarung, pakTani
//   -> file *-lite.glb di public/glb/ (decimate ~90k tris, tekstur 1024,
//      Icosphere helper + peta normal/metallic dibuang saat kompresi).
// Pose HANYA lewat rotasi tulang ABSOLUT per frame (bind quat disimpan
// saat load, lalu q = bind x offset — idempotent, aman dirender 2x).
// Yang AMAN (terbukti di tes Blender 5 detik, 29 Nov 2026):
//   menoleh kepala ±18°, angguk kecil, condong badan kecil (spine),
//   tekuk siku ±25°, jalan kecil (geser root pelan + condong maju).
// Yang DILARANG (sobek/molor — terbukti di baju Pak Tani):
//   ayunan lengan besar, lengan terangkat ke bahu, langkah besar.
// Mulut + kedip TIDAK BISA digerakkan di GLB bertekstur ini (wajah
// menempel di tekstur; jalur decal + muka 3D SUDAH DITOLAK user 28 Nov).
//
// 3 SPRITE DESAIN (figuran latar, DIAM — aturan final user 29 Nov 14:00):
//   Bolang, Nenek Sari, Pak Karto — desain asli mereka (PNG transparan
//   hasil rembg u2netp di public/img/), tampil jauh di latar wide shot.
//   TIDAK dipakai untuk peran yang bergerak — peran gerak dipegang
//   stand-in rig: girl=Bolang, ibuDesa=Nenek Sari, pakLurah=Pak Karto.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { staticFile } from "remotion";

export type RigKind = "boy" | "girl" | "ibuDesa" | "pakLurah" | "ibuWarung" | "pakTani";
export type DesignName = "bolang" | "nenek" | "karto";

interface RigCfg {
  kind: RigKind;
  file: string;
  targetHeight: number; // meter di dunia (skala adegan v1: anak ~1,4, dewasa ~1,6-1,75)
  armFix?: { bone: string; rx: number }; // offset tulang statis (Pak Tani: lengan kiri turun)
}

const RIG_CFG: Record<RigKind, RigCfg> = {
  // Dani — anak laki-laki, polo kuning (desain yang disetujui user 28 Nov)
  // File *-norm.glb: 5 tokoh dibakukan di Blender (tinggi + kaki sudah
  // pas target, armature skala 1); Pak Tani memakai skala node armature
  // 0,0166 (bake Blender merusak modifier Armature-nya) dan dinormalisasi
  // di three.js. Skala parent (inner) DITERAPKAN SEKALI — girl skala
  // 1,221 render pas 1,40 m di f100c. YANG DILARANG: re-bind (memutar
  // tokoh 90° krn Armature file membawa rotasi X +90° — boy jadi
  // gumpalan rambut raksasa di f100c) dan ukur bbox mentah (matrixWorld
  // menukar Y dgn Z — boy terukur 0,45 m, skala jadi 3,2x, raksasa).
  boy: { kind: "boy", file: "glb/char-boy-norm.glb", targetHeight: 1.45 },
  // teman Dani (peran Bolang) — Anak Perempuan, gaun polkadot
  // (muka masih miring/pucat — cacat bawaan, TIDAK diperbaiki di ep ini)
  girl: { kind: "girl", file: "glb/char-girl-norm.glb", targetHeight: 1.4 },
  // peran Nenek Sari — Ibu Desa, kerudung putih, daster bunga biru
  ibuDesa: { kind: "ibuDesa", file: "glb/char-ibu-desa-norm.glb", targetHeight: 1.6 },
  // peran Pak Karto — Pak Lurah, kacamata, batik hijau, gulungan surat
  pakLurah: { kind: "pakLurah", file: "glb/char-pak-lurah-norm.glb", targetHeight: 1.75 },
  // warga pembantu — Ibu Warung, hijab ungu, nampan kue
  ibuWarung: { kind: "ibuWarung", file: "glb/char-ibu-warung-norm.glb", targetHeight: 1.6 },
  // warga pembantu — Pak Tani, topi + cangkul (lengan kiri TURUN, rx+35,
  // terbukti di tes Blender: tanpa ini lengannya terangkat, baju molor)
  pakTani: { kind: "pakTani", file: "glb/char-pak-tani-norm.glb", targetHeight: 1.7, armFix: { bone: "mixamorig:LeftArm", rx: 0.61 } },
};

// Tinggi tokoh desain (meter, = tinggi sprite v1) — figuran latar, diam.
const DESIGN_CFG: Record<DesignName, { file: string; aspect: number; height: number }> = {
  bolang: { file: "img/design-bolang.png", aspect: 0.473, height: 1.3 },
  nenek: { file: "img/design-nenek-sari.png", aspect: 0.448, height: 1.45 },
  karto: { file: "img/design-pak-karto.png", aspect: 0.384, height: 1.75 },
};

const B = (skeleton: THREE.Skeleton, name: string) => skeleton.getBoneByName(name) ?? null;

/** Satu tokoh rig: root (posisi + yaw) -> inner (skala) -> gltf.scene.
 *  Kaki menapak y=0: scene.position.y = -minY geometri (diukur saat load). */
export class RigChar {
  kind: RigKind;
  root = new THREE.Group();
  private inner = new THREE.Group();
  private skeleton: THREE.Skeleton;
  private head: THREE.Object3D | null = null;
  private headBind = new THREE.Quaternion();
  private spine: THREE.Object3D | null = null;
  private spineBind = new THREE.Quaternion();
  private elbowL: THREE.Object3D | null = null;
  private elbowLBind = new THREE.Quaternion();
  private elbowR: THREE.Object3D | null = null;
  private elbowRBind = new THREE.Quaternion();
  private armFixBone: THREE.Object3D | null = null;
  private armFixBind = new THREE.Quaternion();
  private armFixRx = 0;
  private meshes: THREE.SkinnedMesh[] = [];

  constructor(kind: RigKind, gltf: GLTF) {
    this.kind = kind;
    const cfg = RIG_CFG[kind];
    this.root.add(this.inner);
    this.inner.add(gltf.scene);
    gltf.scene.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) this.meshes.push(o as THREE.SkinnedMesh); });
    if (!this.meshes.length) throw new Error(`[${kind}] tidak ada SkinnedMesh di GLB`);
    this.skeleton = this.meshes[0].skeleton;
    this.head = B(this.skeleton, "mixamorig:Head");
    if (this.head) this.headBind.copy(this.head.quaternion);
    this.spine = B(this.skeleton, "mixamorig:Spine");
    if (this.spine) this.spineBind.copy(this.spine.quaternion);
    this.elbowL = B(this.skeleton, "mixamorig:LeftForeArm");
    if (this.elbowL) this.elbowLBind.copy(this.elbowL.quaternion);
    this.elbowR = B(this.skeleton, "mixamorig:RightForeArm");
    if (this.elbowR) this.elbowRBind.copy(this.elbowR.quaternion);
    if (cfg.armFix) {
      this.armFixBone = B(this.skeleton, cfg.armFix.bone);
      if (this.armFixBone) { this.armFixBind.copy(this.armFixBone.quaternion); this.armFixRx = cfg.armFix.rx; }
    }
    // --- normalisasi: ukur bbox SKINNED (boneMatrices x posisi, TANPA
    // mesh.matrixWorld — matrixWorld membawa rotasi Armature X +90° yang
    // menukar Y dgn Z sehingga bbox mentah mengukur kedalaman, bukan
    // tinggi; terbukti di still f100, 29 Nov: boy terukur 0,45 m) ---
    // Skala dipasang di PARENT (inner) — terbukti DITERAPKAN SEKALI
    // (bukan 2x seperti dugaan awal): girl dgn skala 1,221 render pas
    // 1,40 m di still f100c. JANGAN re-bind: re-bind memutar tokoh 90°
    // (boy jadi gumpalan rambut raksasa di f100c) karena bindMatrix baru
    // ikut rotasi Armature. File *-norm.glb: 5 tokoh sudah dibake ke
    // target di Blender (skala 1,0 / offset 0 — no-op di sini); Pak Tani
    // memakai skala node armature 0,0166 (bake Blender merusak modifier
    // Armature-nya, kaki melayang 49 m) jadi dinormalisasi di sini.
    this.inner.updateMatrixWorld(true);
    this.skeleton.update();
    let minY = Infinity, maxY = -Infinity;
    for (const m of this.meshes) {
      const geo = m.geometry as THREE.BufferGeometry;
      const pos = geo.attributes.position as THREE.BufferAttribute;
      const si = geo.attributes.skinIndex as THREE.BufferAttribute;
      const sw = geo.attributes.skinWeight as THREE.BufferAttribute;
      const bm = m.skeleton.boneMatrices;
      if (!bm) throw new Error(`[${kind}] boneMatrices kosong`);
      const v = new THREE.Vector3(), tmp = new THREE.Vector3(), sv = new THREE.Vector3();
      const mm = new THREE.Matrix4();
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i);
        tmp.set(0, 0, 0);
        for (let k = 0; k < 4; k++) {
          const bi = si.getComponent(i, k), w = sw.getComponent(i, k);
          if (!w) continue;
          mm.fromArray(bm, bi * 16);
          sv.copy(v).applyMatrix4(mm).multiplyScalar(w);
          tmp.add(sv);
        }
        minY = Math.min(minY, tmp.y); maxY = Math.max(maxY, tmp.y);
      }
    }
    if (!(maxY > minY)) throw new Error(`[${kind}] tinggi GLB tidak terukur`);
    const height = maxY - minY;
    if (height < 0.5 || height > 3.0) throw new Error(`[${kind}] tinggi SKINNED=${height.toFixed(2)}m tidak masuk akal — file GLB rusak?`);
    const s = cfg.targetHeight / height;
    this.inner.scale.setScalar(s);
    gltf.scene.position.y = -minY; // kaki menapak y=0
    this.inner.updateMatrixWorld(true);
    console.log(`[rig:${kind}] tinggi SKINNED=${height.toFixed(2)}m kaki=${minY.toFixed(2)} -> ${cfg.targetHeight}m (skala ${s.toFixed(3)}, TANPA re-bind)`);
  }

  /** Pose ABSOLUT per frame (idempotent). Semua sudut radian, kecil.
   *  headYaw: menoleh (Y), headPitch: angguk (X, + = menunduk),
   *  lean: condong badan via Spine (pitch X + roll Z),
   *  elbowL/R: tekuk siku (X, - = menekuk ke depan). */
  pose(p: { x: number; z: number; yaw?: number; headYaw?: number; headPitch?: number; leanX?: number; leanZ?: number; elbowL?: number; elbowR?: number }) {
    const _X = new THREE.Vector3(1, 0, 0), _Y = new THREE.Vector3(0, 1, 0);
    const q = (bind: THREE.Quaternion, axis: THREE.Vector3, ang: number) =>
      bind.clone().multiply(new THREE.Quaternion().setFromAxisAngle(axis, ang));
    if (this.head) {
      this.head.quaternion.copy(q(this.headBind, _Y, p.headYaw ?? 0));
      this.head.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(_X, p.headPitch ?? 0));
    }
    if (this.spine) {
      this.spine.quaternion.copy(q(this.spineBind, _X, p.leanX ?? 0));
      this.spine.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), p.leanZ ?? 0));
    }
    if (this.elbowL) this.elbowL.quaternion.copy(q(this.elbowLBind, _X, p.elbowL ?? 0));
    if (this.elbowR) this.elbowR.quaternion.copy(q(this.elbowRBind, _X, p.elbowR ?? 0));
    if (this.armFixBone) this.armFixBone.quaternion.copy(q(this.armFixBind, _X, this.armFixRx));
    this.root.position.set(p.x, 0, p.z);
    this.root.rotation.set(0, p.yaw ?? 0, 0);
    this.root.visible = true;
  }
  hide() { this.root.visible = false; }
}

/** Kumpulan 6 tokoh rig + 3 sprite desain latar. */
export class RigCast {
  root = new THREE.Group();
  chars: Record<RigKind, RigChar>;
  private designs = new Map<DesignName, THREE.Mesh>();

  private constructor(chars: Record<RigKind, RigChar>) {
    this.chars = chars;
    for (const k of Object.keys(chars) as RigKind[]) {
      this.root.add(chars[k].root);
      chars[k].hide();
    }
  }

  static async load(): Promise<RigCast> {
    const loader = new GLTFLoader();
    const entries = await Promise.all(
      (Object.keys(RIG_CFG) as RigKind[]).map(async (kind) => {
        const gltf = await loader.loadAsync(staticFile(RIG_CFG[kind].file));
        return [kind, new RigChar(kind, gltf)] as const;
      }),
    );
    const cast = new RigCast(Object.fromEntries(entries) as Record<RigKind, RigChar>);
    // --- sprite desain latar (billboard, kaki di y=0) ---
    const texLoader = new THREE.TextureLoader();
    for (const name of Object.keys(DESIGN_CFG) as DesignName[]) {
      const cfg = DESIGN_CFG[name];
      const tex = await texLoader.loadAsync(staticFile(cfg.file));
      tex.colorSpace = THREE.SRGBColorSpace;
      const geo = new THREE.PlaneGeometry(cfg.height * cfg.aspect, cfg.height);
      geo.translate(0, cfg.height / 2, 0);
      // MeshBasicMaterial (unlit, seperti sprite v1) tapi diredupkan 0,82
      // supaya tidak menyala di malam hari.
      const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.05, side: THREE.DoubleSide, color: new THREE.Color(0.82, 0.82, 0.82) });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      mesh.renderOrder = 5;
      cast.root.add(mesh);
      cast.designs.set(name, mesh);
    }
    return cast;
  }

  hideAll() {
    for (const k of Object.keys(this.chars) as RigKind[]) this.chars[k].hide();
    for (const m of this.designs.values()) m.visible = false;
  }

  show(kind: RigKind, p: { x: number; z: number; yaw?: number; headYaw?: number; headPitch?: number; leanX?: number; leanZ?: number; elbowL?: number; elbowR?: number }) {
    this.chars[kind].pose(p);
  }

  /** Figuran latar: sprite desain, DIAM (tanpa gerak). */
  showDesign(name: DesignName, x: number, z: number, height?: number) {
    const mesh = this.designs.get(name)!;
    const cfg = DESIGN_CFG[name];
    const h = height ?? cfg.height;
    mesh.scale.setScalar(h / cfg.height);
    mesh.position.set(x, 0, z);
    mesh.visible = true;
  }

  /** Billboard yaw-only (pelajaran Kentongan: JANGAN salin quaternion
   *  kamera — tokoh rebah saat kamera menatap sumbu ±x). */
  faceCamera(camera: THREE.Camera) {
    for (const mesh of this.designs.values()) {
      if (!mesh.visible) continue;
      const dx = camera.position.x - mesh.position.x, dz = camera.position.z - mesh.position.z;
      mesh.rotation.set(0, Math.atan2(dx, dz), 0);
    }
  }

  /** Condong kecil sprite latar (dipakai SETELAH faceCamera). */
  gestureDesign(name: DesignName, rz = 0, rx = 0) {
    const mesh = this.designs.get(name)!;
    if (!mesh.visible) return;
    mesh.rotateZ(rz);
    mesh.rotateX(rx);
  }
}
