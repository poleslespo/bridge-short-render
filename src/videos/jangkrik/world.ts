import * as THREE from "three";
import { SHOTS, camAt, musangAt, clamp01, smooth } from "./story";
import type { RigCast, RigKind } from "./characters3d";

export type Kit = Record<string, never>;
export const loadKit = async (): Promise<Kit> => ({});
const mat = (color: string, roughness = 1) => new THREE.MeshStandardMaterial({ color, roughness });
const basic = (color: string) => new THREE.MeshBasicMaterial({ color });
const box = (w: number, h: number, d: number, _m?: THREE.Material) => new THREE.BoxGeometry(w, h, d);
const sphere = new THREE.SphereGeometry(1, 12, 8);
const cylinder = (r: number, h: number) => new THREE.CylinderGeometry(r, r, h, 12);
/** Teks canvas WAJIB muat dgn margin (pelajaran Kedutan ep.11: teks
 *  kepotong "IYOKYMI"/"UKAN KABAR DUK"). Di sini font DIKECILKAN otomatis
 *  sampai baris terpanjang muat dgn margin >= 24px tiap sisi. */
const makeTextTexture = (lines: string[], w = 512, h = 256, font = "bold 64px Arial", fg = "#fff4c9", bg: string | null = null) => {
  const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d")!;
  if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); }
  const family = font.replace(/^bold \d+px /, "");
  let size = parseInt(font.match(/(\d+)px/)?.[1] ?? "64", 10);
  const fits = (s: number) => {
    g.font = `bold ${s}px ${family}`;
    return lines.every((ln) => g.measureText(ln).width <= w - 48);
  };
  while (size > 12 && !fits(size)) size -= 2;
  g.font = `bold ${size}px ${family}`;
  g.textAlign = "center"; g.fillStyle = fg; g.strokeStyle = "#20170f"; g.lineWidth = Math.max(4, size / 6);
  g.lineJoin = "round"; g.lineCap = "round"; // join miter bikin duri di huruf kapital
  const lh = size * 1.15;
  const y0 = (h - lh * (lines.length - 1)) / 2 + lh * 0.36;
  lines.forEach((ln, i) => { g.strokeText(ln, w / 2, y0 + i * lh); g.fillText(ln, w / 2, y0 + i * lh); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
};
/** Jalan meluncur TANPA bobbing (v5 living rig Kedutan): y=0 selalu.
 *  Di v2 tokoh 3D digeser root-nya (glide); langkah TIDAK dianimasikan
 *  (kaki rig sobek kalau diayun) — gerak dibaca dari geser + condong. */
const walk = (x0: number, z0: number, x1: number, z1: number, local: number, t0: number, t1: number) => {
  // v3 (1 Des 22.05): jalan 40% lebih cepat — v2 terlalu lambat, tokoh kebaca diam.
  const u = clamp01((local - t0) / ((t1 - t0) * 0.6)); const s = smooth(u);
  const len = Math.hypot(x1 - x0, z1 - z0);
  return { x: x0 + (x1 - x0) * s, z: z0 + (z1 - z0) * s, dist: s * len, moving: local > t0 && local < t0 + (t1 - t0) * 0.6 };
};
/** Wajah GLB bertekstur TIDAK bisa digerakkan (mulut + kedip menempel di
 *  tekstur; jalur decal + muka 3D DITOLAK user 28 Nov). Ekspresi dibaca
 *  dari BAHASA TUBUH: condong, menoleh, angguk (lihat EXPR di update). */

export class World {
  root = new THREE.Group(); rig: RigCast;
  private cameraPos = new THREE.Vector3();
  private look = new THREE.Vector3();
  private moon: THREE.DirectionalLight;
  private lampLight: THREE.PointLight;
  private lampGroup: THREE.Group;
  private ambient: THREE.AmbientLight;
  private stars: THREE.Points;
  private sky: THREE.Mesh;
  private windowMats: THREE.MeshBasicMaterial[] = [];
  private crowns: { mesh: THREE.Mesh; baseX: number; phase: number }[] = [];
  private fireflies: THREE.Points;
  private ffBase: Float32Array;
  private clouds: THREE.Mesh[] = [];
  private mist: THREE.Mesh[] = [];
  // prop Jangkrik
  private jangkrik: THREE.Group; // jantan di bambu (sayap bergetar saat bunyi)
  private wingL: THREE.Mesh; private wingR: THREE.Mesh;
  private jangkrikBetina: THREE.Group;
  private semakCrickets: THREE.Group[] = [];
  private musang: THREE.Group;
  private musangEyeL: THREE.Mesh; private musangEyeR: THREE.Mesh;
  private chickens: { g: THREE.Group; baseX: number; baseZ: number; phase: number }[] = [];
  private sisir: THREE.Group;
  private senter: THREE.Group;
  private senterLight: THREE.SpotLight;
  private senterTarget: THREE.Object3D;
  private alarmText: THREE.Mesh;
  private stridText: THREE.Mesh;
  private hitungText: THREE.Mesh;
  private thermoMercury: THREE.Mesh;
  constructor(_kit: Kit, rig: RigCast) {
    // --- tanah malam: halaman desa gelap, jalan tanah ke kota ---
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(180, 180), mat("#1d2b1f")); ground.rotation.x = -Math.PI / 2; ground.position.y = -0.04; this.root.add(ground);
    const road = new THREE.Mesh(new THREE.PlaneGeometry(5, 90), mat("#4a3a28")); road.rotation.x = -Math.PI / 2; road.position.set(0, 0.005, -16); this.root.add(road);
    for (let i = 0; i < 7; i++) { const p = new THREE.Mesh(new THREE.PlaneGeometry(16, 5), mat(i % 2 ? "#22331f" : "#2a3d26")); p.rotation.x = -Math.PI / 2; p.position.set((i % 2 ? 1 : -1) * 13, 0.01, -25 - Math.floor(i / 2) * 9); this.root.add(p); }
    // rumah-rumah jauh di sisi jalan (jendela UNLIT supaya lampu tak bikin putih)
    for (let i = 0; i < 8; i++) {
      const side = i % 2 ? 1 : -1, z = -22 + Math.floor(i / 2) * 10, x = side * (6.5 + (i % 3) * 1.1);
      const house = new THREE.Group(); house.position.set(x, 0, z);
      const body = new THREE.Mesh(box(4, 2.6, 3.8), mat("#4a3826")); body.position.y = 1.3; house.add(body);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(3.3, 1.6, 4), mat("#241a16")); roof.rotation.y = Math.PI / 4; roof.position.y = 3.35; house.add(roof);
      const door = new THREE.Mesh(box(.85, 1.65, .08), mat("#1e1712")); door.position.set(0, .85, 1.95); house.add(door);
      for (const sx of [-1.1, 1.1]) { const wm = basic("#8a6428"); this.windowMats.push(wm); const win = new THREE.Mesh(box(.65, .6, .08), wm); win.position.set(sx, 1.7, 1.96); house.add(win); }
      this.root.add(house);
    }
    // gerbang desa di ujung jalan (dua tiang + balok atas)
    for (const sx of [-1.6, 1.6]) { const post = new THREE.Mesh(box(.35, 2.6, .35), mat("#3a2a1c")); post.position.set(sx, 1.3, -12); this.root.add(post); }
    const beam = new THREE.Mesh(box(3.9, .35, .35), mat("#3a2a1c")); beam.position.set(0, 2.7, -12); this.root.add(beam);
    // pohon-pohon (tajuk bergoyang di update); dijauhkan dari garis pandang utama
    for (let i = 0; i < 14; i++) {
      const x = (i % 2 ? 1 : -1) * (8 + (i % 4) * 2), z = -30 + Math.floor(i / 2) * 5;
      const trunk = new THREE.Mesh(cylinder(.18, 2.4), mat("#2e2015")); trunk.position.set(x, 1.2, z); this.root.add(trunk);
      const crown = new THREE.Mesh(sphere, mat("#16281a")); crown.scale.set(1.35, 1.2, 1.25); crown.position.set(x, 2.8, z); this.root.add(crown);
      this.crowns.push({ mesh: crown, baseX: x, phase: i * 1.1 });
    }
    // langit malam + bintang
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(100, 16, 12), new THREE.MeshBasicMaterial({ color: "#0a1424", side: THREE.BackSide })); this.root.add(this.sky);
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i < 180; i++) { const a = i * 2.399963229728653, y = 8 + ((i * 17) % 35), r = 55; pts.push(new THREE.Vector3(Math.cos(a) * r, y, -Math.abs(Math.sin(a) * r) - 10)); }
    const sg = new THREE.BufferGeometry().setFromPoints(pts);
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: "#dce8ff", size: .18, sizeAttenuation: true, transparent: true, opacity: .85 })); this.root.add(this.stars);
    // bulan (cakram pucat di langit) — bukan sekadar cahaya
    const moonDisc = new THREE.Mesh(new THREE.CircleGeometry(2.2, 24), basic("#e8e4c8")); moonDisc.position.set(-18, 22, -45); moonDisc.lookAt(0, 1, 0); this.root.add(moonDisc);

    // ============ LUMBUNG (pusat adegan) di (0,0,-5) ============
    // panggung kayu di atas tiang (lumbung khas: badan terangkat)
    for (const [sx, sz] of [[-2.2, -6.6], [2.2, -6.6], [-2.2, -3.4], [2.2, -3.4]] as const) {
      const stilt = new THREE.Mesh(cylinder(.14, .9), mat("#3a2a1c")); stilt.position.set(sx, .45, sz); this.root.add(stilt);
    }
    const floor = new THREE.Mesh(box(5.2, .18, 4.2), mat("#5a4632")); floor.position.set(0, .95, -5); this.root.add(floor);
    const lumbung = new THREE.Group(); lumbung.position.set(0, 0, -5); this.root.add(lumbung);
    const body = new THREE.Mesh(box(5, 2.3, 4), mat("#6b4a2f")); body.position.y = 2.2; lumbung.add(body);
    // dinding depan anyaman bambu (lebih terang dari badan supaya kebaca malam)
    const front = new THREE.Mesh(box(5, 2.3, .08), mat("#8a6f3a")); front.position.set(0, 2.2, 2.02); lumbung.add(front);
    for (let i = 0; i < 6; i++) { const slat = new THREE.Mesh(box(5, .06, .02), mat("#5a4632")); slat.position.set(0, 1.3 + i * .32, 2.07); lumbung.add(slat); }
    const roof = new THREE.Mesh(new THREE.ConeGeometry(3.9, 1.7, 4), mat("#2e2015")); roof.rotation.y = Math.PI / 4; roof.position.y = 4.2; lumbung.add(roof);
    // pintu + gembok (CU shot 2)
    const door = new THREE.Mesh(box(1.0, 1.8, .08), mat("#2e2015")); door.position.set(-.8, 1.9, 2.06); lumbung.add(door);
    const padlock = new THREE.Mesh(box(.18, .24, .08), mat("#c9a86a")); padlock.position.set(-.8, 1.95, 2.12); lumbung.add(padlock);
    const shackle = new THREE.Mesh(new THREE.TorusGeometry(.09, .03, 8, 16, Math.PI), mat("#c9a86a")); shackle.position.set(-.8, 2.1, 2.12); lumbung.add(shackle);
    // tangga kayu ke pintu lumbung
    for (let i = 0; i < 4; i++) { const step = new THREE.Mesh(box(1.0, .08, .3), mat("#5a4632")); step.position.set(-.8, .25 + i * .22, -2.2 + i * .28); this.root.add(step); }
    // karung padi bertumpuk di depan + di dalam pintu (terbuka sedikit)
    for (let i = 0; i < 6; i++) {
      const sack = new THREE.Mesh(box(.7, .5, .55), mat(i % 2 ? "#b8a06a" : "#a88f5a"));
      sack.position.set(2.2 + (i % 2) * .15, .3 + Math.floor(i / 2) * .5, -2.4 + (i % 3) * .4);
      sack.rotation.y = (i % 2 ? .12 : -.08); this.root.add(sack);
    }
    // bangku kayu tempat Dani duduk (shot 2)
    const bench = new THREE.Mesh(box(1.2, .08, .4), mat("#5a4632")); bench.position.set(-1.8, .45, -1.8); this.root.add(bench);
    for (const [lx, lz] of [[-2.3, -1.95], [-1.3, -1.95], [-2.3, -1.65], [-1.3, -1.65]] as const) {
      const leg = new THREE.Mesh(box(.08, .45, .08), mat("#3a2a1c")); leg.position.set(lx, .22, lz); this.root.add(leg);
    }
    // termometer di dinding depan lumbung (shot 11) — papan putih + kolom merah
    const thermoBoard = new THREE.Mesh(box(.34, .9, .04), mat("#f0ead8")); thermoBoard.position.set(1.6, 1.9, -2.94); this.root.add(thermoBoard);
    this.thermoMercury = new THREE.Mesh(box(.07, .55, .02), basic("#c22e2e")); this.thermoMercury.position.set(1.6, 1.78, -2.91); this.root.add(this.thermoMercury);
    const thermoBulb = new THREE.Mesh(sphere, basic("#c22e2e")); thermoBulb.scale.set(.09, .09, .05); thermoBulb.position.set(1.6, 1.48, -2.91); this.root.add(thermoBulb);
    const thermoText = new THREE.Mesh(new THREE.PlaneGeometry(.5, .16), new THREE.MeshBasicMaterial({ map: makeTextTexture(["26°"], 256, 80, "bold 56px Arial", "#252329", "#f0ead8"), transparent: true }));
    thermoText.position.set(1.6, 2.2, -2.91); this.root.add(thermoText);

    // ============ BAMBU + JANGKRIK (hook, shot 1/7/8/16) di (-3.2,0,1.5) ============
    for (const [bx, bz] of [[-3.2, 1.5], [-3.6, 1.2], [-2.9, 1.9]] as const) {
      const pole = new THREE.Mesh(cylinder(.09, 3.4), mat("#557a30")); pole.position.set(bx, 1.7, bz); this.root.add(pole);
      for (let i = 0; i < 3; i++) { const ring = new THREE.Mesh(new THREE.TorusGeometry(.095, .015, 6, 16), mat("#47682c")); ring.rotation.x = Math.PI / 2; ring.position.set(bx, .8 + i * 1.1, bz); this.root.add(ring); }
    }
    // jangkrik jantan: badan lonjong + kepala + kaki + DUA SAYAP yang
    // bergesekan (stridulasi) — sayap berputar di update saat berbunyi.
    const mkCricket = (scale: number) => {
      const g = new THREE.Group();
      // PERBAIKAN CAHAYA v2 (komplain user 29 Nov 15:40: jangkrik gelap
      // banget nggak kelihatan): badan jangkrik dicerahkan dari #3a2a1a
      // (cokelat hampir hitam) ke #6b5233 (cokelat tan) + kaki/antena
      // dicerahkan, supaya kontras dgn bambu/semak gelap di malam hari.
      const bodyM = mat("#6b5233");
      const bdy = new THREE.Mesh(sphere, bodyM); bdy.scale.set(.09 * scale, .07 * scale, .16 * scale); g.add(bdy);
      const head = new THREE.Mesh(sphere, bodyM); head.scale.set(.06 * scale, .05 * scale, .06 * scale); head.position.set(0, .01, .17 * scale); g.add(head);
      const antMat = mat("#4a3826");
      for (const s of [-1, 1]) {
        const ant = new THREE.Mesh(cylinder(.006, .22 * scale), antMat); ant.position.set(s * .03, .06, .24 * scale); ant.rotation.x = -.6; ant.rotation.z = s * .5; g.add(ant);
        const leg = new THREE.Mesh(cylinder(.012, .18 * scale), antMat); leg.position.set(s * .09, -.04, .02); leg.rotation.z = s * 1.1; g.add(leg);
        const hind = new THREE.Mesh(cylinder(.014, .22 * scale), antMat); hind.position.set(s * .1, .02, -.1 * scale); hind.rotation.z = s * .9; hind.rotation.x = .5; g.add(hind);
      }
      return g;
    };
    this.jangkrik = mkCricket(1);
    this.jangkrik.position.set(-3.2, 1.25, 1.62); this.jangkrik.rotation.y = .4; this.root.add(this.jangkrik);
    const wingMat = new THREE.MeshStandardMaterial({ color: "#6b5a3a", roughness: .8, side: THREE.DoubleSide, transparent: true, opacity: .92 });
    this.wingL = new THREE.Mesh(new THREE.PlaneGeometry(.07, .2), wingMat);
    this.wingL.position.set(-.035, .06, -.02); this.wingL.rotation.x = -Math.PI / 2 + .25; this.jangkrik.add(this.wingL);
    this.wingR = new THREE.Mesh(new THREE.PlaneGeometry(.07, .2), wingMat);
    this.wingR.position.set(.035, .06, -.02); this.wingR.rotation.x = -Math.PI / 2 + .25; this.jangkrik.add(this.wingR);
    // jangkrik betina (diam, tanpa sayap terangkat) — shot 7
    this.jangkrikBetina = mkCricket(.85);
    this.jangkrikBetina.position.set(-2.85, 1.05, 1.68); this.jangkrikBetina.rotation.y = -.6; this.root.add(this.jangkrikBetina);
    // semak + jangkrik-jangkrik kecil yang berbunyi ramai (shot 9/14)
    // PERBAIKAN v2 (cacat v1): semak lama (3.0,1.8) + kamera shot 9
    // [3.0,1.8,5.0] menembus semak — semak DIPINDAH ke (3.6,2.6),
    // dikecilkan, kamera shot 9 + shot 14 cut-B ikut pindah (story.ts).
    // PERBAIKAN CAHAYA v2: semak dicerahkan supaya jangkrik di atasnya
    // tidak jadi gumpalan hitam (komplain user 29 Nov 15:40).
    const bush = new THREE.Mesh(sphere, mat("#27502e")); bush.scale.set(.75, .5, .65); bush.position.set(3.6, .3, 2.6); this.root.add(bush);
    const bush2 = new THREE.Mesh(sphere, mat("#224327")); bush2.scale.set(.9, .6, .8); bush2.position.set(-4.2, .3, -.5); this.root.add(bush2);
    for (let i = 0; i < 5; i++) {
      const c = mkCricket(.6);
      c.position.set(3.3 + (i % 3) * .35, .62 + (i % 2) * .08, 2.3 + Math.floor(i / 3) * .4);
      c.rotation.y = i * 1.3; this.root.add(c); this.semakCrickets.push(c);
    }

    // ============ KANDANG AYAM (4.6,0,-3.5) + AYAM ============
    const coop = new THREE.Group(); coop.position.set(4.6, 0, -3.5); this.root.add(coop);
    const coopFloor = new THREE.Mesh(box(2.2, .1, 1.6), mat("#5a4632")); coopFloor.position.y = .05; coop.add(coopFloor);
    for (let i = 0; i < 5; i++) { const bar = new THREE.Mesh(box(.05, .9, .05), mat("#6b4a2f")); bar.position.set(-1 + i * .5, .55, .78); coop.add(bar); }
    for (let i = 0; i < 4; i++) { const bar = new THREE.Mesh(box(.05, .9, .05), mat("#6b4a2f")); bar.position.set(-1 + i * .66, .55, -.78); coop.add(bar); }
    const coopRoof = new THREE.Mesh(box(2.4, .08, 1.8), mat("#2e2015")); coopRoof.position.y = 1.05; coopRoof.rotation.z = .08; coop.add(coopRoof);
    const mkChicken = () => {
      const g = new THREE.Group();
      const bdy = new THREE.Mesh(sphere, mat("#e8e0d0")); bdy.scale.set(.16, .13, .2); bdy.position.y = .18; g.add(bdy);
      const head = new THREE.Mesh(sphere, mat("#e8e0d0")); head.scale.set(.07, .07, .07); head.position.set(0, .32, .14); g.add(head);
      const comb = new THREE.Mesh(sphere, basic("#c22e2e")); comb.scale.set(.03, .04, .03); comb.position.set(0, .39, .14); g.add(comb);
      const beak = new THREE.Mesh(new THREE.ConeGeometry(.02, .06, 6), basic("#e8a83a")); beak.rotation.x = Math.PI / 2; beak.position.set(0, .31, .22); g.add(beak);
      return g;
    };
    const chickenSpots: [number, number][] = [[4.3, -3.3], [4.9, -3.7], [4.6, -3.2]];
    chickenSpots.forEach(([cx, cz], i) => {
      const ch = mkChicken(); ch.position.set(cx, 0, cz); ch.rotation.y = i * 1.9; this.root.add(ch);
      this.chickens.push({ g: ch, baseX: cx, baseZ: cz, phase: i * 2.1 });
    });

    // ============ MUSANG (hanya shot 13-14) ============
    this.musang = new THREE.Group();
    const mBody = new THREE.Mesh(sphere, mat("#5a4632")); mBody.scale.set(.14, .12, .34); mBody.position.y = .16; this.musang.add(mBody);
    const mHead = new THREE.Mesh(sphere, mat("#5a4632")); mHead.scale.set(.09, .08, .1); mHead.position.set(0, .24, .32); this.musang.add(mHead);
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(.035, .08, 6), mat("#3a2a1c")); ear.position.set(s * .05, .32, .3); this.musang.add(ear);
      const leg = new THREE.Mesh(cylinder(.03, .14), mat("#3a2a1c")); leg.position.set(s * .08, .07, .18); this.musang.add(leg);
      const leg2 = new THREE.Mesh(cylinder(.03, .14), mat("#3a2a1c")); leg2.position.set(s * .08, .07, -.18); this.musang.add(leg2);
    }
    const tail = new THREE.Mesh(cylinder(.05, .55), mat("#3a2a1c")); tail.rotation.x = Math.PI / 2 - .5; tail.position.set(0, .2, -.5); this.musang.add(tail);
    // mata memantul cahaya senter (basic terang — kebaca di gelap)
    this.musangEyeL = new THREE.Mesh(sphere, basic("#d8e86a")); this.musangEyeL.scale.set(.018, .018, .01); this.musangEyeL.position.set(-.04, .26, .41); this.musang.add(this.musangEyeL);
    this.musangEyeR = new THREE.Mesh(sphere, basic("#d8e86a")); this.musangEyeR.scale.set(.018, .018, .01); this.musangEyeR.position.set(.04, .26, .41); this.musang.add(this.musangEyeR);
    this.musang.visible = false; this.root.add(this.musang);

    // ============ SISIR (Pak Karto meniru, shot 8 cut B) ============
    // PERBAIKAN v2 (cacat v1): sisir lama nempel di dada Pak Karto
    // (0.8,1.15,-0.5) sehingga giginya kebaca "gigi hitam". Lalu
    // dipindah ke (1.35,1.2,-0.6) — TAPI di still f1300 sisir TIDAK
    // kelihatan (di tepi kanan, ketutup prop hijau). Sekarang di depan
    // dada Pak Karto, di antara dia dan Dani, dekat ke kamera:
    // (0.55,1.05,-0.25), warna terang #c9a86a, gigi tebal 0,025.
    this.sisir = new THREE.Group();
    const combBase = new THREE.Mesh(box(.24, .06, .03), mat("#c9a86a")); this.sisir.add(combBase);
    for (let i = 0; i < 7; i++) { const tooth = new THREE.Mesh(box(.025, .07, .02), mat("#c9a86a")); tooth.position.set(-.09 + i * .03, -.06, 0); this.sisir.add(tooth); }
    this.sisir.position.set(0.55, 1.05, -.25); this.sisir.visible = false; this.root.add(this.sisir);

    // ============ SENTER (kerucut cahaya + spotlight) ============
    this.senter = new THREE.Group();
    const coneGeo = new THREE.ConeGeometry(.55, 3.2, 16, 1, true);
    const coneMat = new THREE.MeshBasicMaterial({ color: "#fff4c9", transparent: true, opacity: .10, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
    const cone = new THREE.Mesh(coneGeo, coneMat); cone.rotation.x = Math.PI / 2; cone.position.z = -1.6; this.senter.add(cone);
    const torch = new THREE.Mesh(cylinder(.05, .22), mat("#2a2a2a")); torch.rotation.x = Math.PI / 2; this.senter.add(torch);
    this.senterLight = new THREE.SpotLight("#fff2c0", 30, 14, .5, .5, 1.6);
    this.senterTarget = new THREE.Object3D(); this.root.add(this.senterTarget);
    this.senterLight.target = this.senterTarget;
    this.senter.add(this.senterLight);
    this.senter.visible = false; this.root.add(this.senter);

    // ============ LAMPU GANTUNG (bergoyang, cahaya utama halaman) ============
    this.lampGroup = new THREE.Group(); this.lampGroup.position.set(0, 2.7, -2.6); this.root.add(this.lampGroup);
    const cord = new THREE.Mesh(cylinder(.015, .5), mat("#1a1a1a")); cord.position.y = .25; this.lampGroup.add(cord);
    const shade = new THREE.Mesh(new THREE.ConeGeometry(.22, .18, 12, 1, true), mat("#2e4a3a")); shade.position.y = -.05; this.lampGroup.add(shade);
    const bulb = new THREE.Mesh(sphere, basic("#ffd98a")); bulb.scale.set(.07, .07, .07); bulb.position.y = -.12; this.lampGroup.add(bulb);
    this.lampLight = new THREE.PointLight("#ffbf65", 14, 13, 2); this.lampLight.position.set(0, 2.55, -2.6); this.root.add(this.lampLight);

    // ============ TEKS DI DALAM ADEGAN ============
    this.alarmText = new THREE.Mesh(new THREE.PlaneGeometry(1.9, .48), new THREE.MeshBasicMaterial({ map: makeTextTexture(["DIAM = ALARM"], 640, 160, "bold 72px Arial", "#fff4c9"), transparent: true }));
    this.alarmText.position.set(0, 2.2, -2.0); this.root.add(this.alarmText);
    // PERBAIKAN FRAMING v2b-2: turun saja tidak cukup — teks di z=1,55
    // TEPAT DI BELAKANG batang bambu tengah (x=-3,2), jadi "DULASI"
    // ketutup tiang. Pindah ke DEPAN bambu (z=2,2) + plane dikecilkan
    // (1,1 -> 0,95) supaya utuh di dalam frame.
    this.stridText = new THREE.Mesh(new THREE.PlaneGeometry(0.95, .26), new THREE.MeshBasicMaterial({ map: makeTextTexture(["STRIDULASI"], 560, 160, "bold 64px Arial", "#f6f3e9"), transparent: true }));
    this.stridText.position.set(-3.2, 1.9, 2.2); this.root.add(this.stridText);
    this.hitungText = new THREE.Mesh(new THREE.PlaneGeometry(1.2, .3), new THREE.MeshBasicMaterial({ map: makeTextTexture(["8 DETIK + 5"], 560, 160, "bold 64px Arial", "#f6f3e9"), transparent: true }));
    this.hitungText.position.set(1.6, 2.75, -2.9); this.root.add(this.hitungText);

    // kunang-kunang + awan + kabut (suasana hidup malam)
    // PERBAIKAN v2 (cacat v1): PointsMaterial tanpa map = titik KOTAK.
    // Tekstur radial (lingkaran lembut) dipakai sebagai map.
    const ffCanvas = document.createElement("canvas"); ffCanvas.width = ffCanvas.height = 64;
    const fg = ffCanvas.getContext("2d")!;
    const grad = fg.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, "rgba(255,255,255,1)"); grad.addColorStop(0.4, "rgba(255,255,255,.6)"); grad.addColorStop(1, "rgba(255,255,255,0)");
    fg.fillStyle = grad; fg.fillRect(0, 0, 64, 64);
    const ffTex = new THREE.CanvasTexture(ffCanvas);
    this.ffBase = new Float32Array(36 * 3);
    for (let i = 0; i < 36; i++) { this.ffBase[i * 3] = -6 + ((i * 2.399963) % 12); this.ffBase[i * 3 + 1] = 0.6 + ((i * 7) % 20) / 10; this.ffBase[i * 3 + 2] = -8 + ((i * 13) % 12); }
    const ffGeo = new THREE.BufferGeometry(); ffGeo.setAttribute("position", new THREE.BufferAttribute(this.ffBase.slice(), 3));
    this.fireflies = new THREE.Points(ffGeo, new THREE.PointsMaterial({ color: "#cfe89a", size: .14, map: ffTex, transparent: true, opacity: .85, blending: THREE.AdditiveBlending, depthWrite: false, alphaTest: 0.01 })); this.root.add(this.fireflies);
    for (let i = 0; i < 2; i++) { const cl = new THREE.Mesh(new THREE.PlaneGeometry(24, 5), new THREE.MeshBasicMaterial({ color: "#101c30", transparent: true, opacity: .35, depthWrite: false })); cl.position.set(-10 + i * 18, 26 + i * 4, -45 - i * 10); this.root.add(cl); this.clouds.push(cl); }
    for (let i = 0; i < 2; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(26, 1.4), new THREE.MeshBasicMaterial({ color: "#93a8bd", transparent: true, opacity: .05, depthWrite: false })); m.position.set(0, 0.7, -6 + i * 8); this.root.add(m); this.mist.push(m); }

    // ============ LENTERA TAMBAHAN (PERBAIKAN CAHAYA v2, 29 Nov 15:40) ============
    // Komplain user: "Jangkrik gelap banget nggak kelihatan, kandang ayam
    // juga." Akar masalah: satu-satunya lampu hangat (lampu gantung) di
    // (0,2.55,-2.6) — jangkrik di bambu (-3.2,1.5) dan kandang (4.6,-3.5)
    // + semak (3.6,2.6) jauh dari lampu itu, cuma kena ambient/bulan.
    // Perbaikan: 3 lentera hangat dgn SUMBER TERLIHAT (tiang + bohlam),
    // satu di tiap zona gelap. Tetap malam — tidak ada yang dibuat siang.
    const mkLantern = (px: number, pz: number, bulbX: number, bulbY: number, bulbZ: number, intensity: number, dist: number) => {
      const post = new THREE.Mesh(cylinder(.06, 2.4), mat("#3a2a1c")); post.position.set(px, 1.2, pz); this.root.add(post);
      const arm = new THREE.Mesh(box(.5, .06, .06), mat("#3a2a1c")); arm.position.set((px + bulbX) / 2, bulbY + .18, (pz + bulbZ) / 2); arm.rotation.y = Math.atan2(bulbZ - pz, bulbX - px); this.root.add(arm);
      const cord = new THREE.Mesh(cylinder(.012, .2), mat("#1a1a1a")); cord.position.set(bulbX, bulbY + .1, bulbZ); this.root.add(cord);
      const shade = new THREE.Mesh(new THREE.ConeGeometry(.14, .12, 10, 1, true), mat("#2e4a3a")); shade.position.set(bulbX, bulbY + .02, bulbZ); this.root.add(shade);
      const bulb = new THREE.Mesh(sphere, basic("#ffd98a")); bulb.scale.set(.06, .06, .06); bulb.position.set(bulbX, bulbY - .04, bulbZ); this.root.add(bulb);
      const light = new THREE.PointLight("#ffc27a", intensity, dist, 2); light.position.set(bulbX, bulbY - .1, bulbZ); this.root.add(light);
    };
    // lentera bambu: tiang di (-3.9,1.0), bohlam di atas jangkrik (-3.35,2.1,1.7)
    mkLantern(-3.9, 1.0, -3.35, 2.1, 1.7, 10, 8);
    // lentera kandang: tiang di (5.5,-2.4), bohlam di depan kandang (5.0,1.9,-2.7)
    mkLantern(5.5, -2.4, 5.0, 1.9, -2.7, 12, 9);
    // lentera semak: tiang di (4.6,3.4), bohlam di atas semak (4.1,2.0,2.9)
    mkLantern(4.6, 3.4, 4.1, 2.0, 2.9, 10, 8);

    // cahaya malam: bulan biru redup + ambient dingin + lampu gantung hangat.
    // (Pelajaran Kedutan: video final terlalu gelap/murky — ambient malam
    // di sini sengaja tidak di bawah 0,55 dan lampu gantung kuat.)
    // PERBAIKAN CAHAYA v2: ambient 0,55 -> 0,68 dan bulan 1,1 -> 1,35
    // (angkat dasar supaya zona gelap tidak hitam pekat; tetap malam).
    this.ambient = new THREE.AmbientLight("#8ea0bd", .68); this.root.add(this.ambient);
    this.moon = new THREE.DirectionalLight("#9bb8ee", 1.35); this.moon.position.set(-8, 12, 5); this.root.add(this.moon);
    // tokoh 3D rigged + sprite desain latar (dimuat di Jangkrik.tsx)
    this.rig = rig;
    this.root.add(rig.root);
  }

  update(id: number, f: number, camera: THREE.PerspectiveCamera, _scene?: THREE.Scene) {
    const s = SHOTS[id - 1]; const local = Math.max(0, f - s.a);
    const pose = camAt(id, f); this.cameraPos.set(...pose.position); this.look.set(...pose.target);
    camera.position.set(this.cameraPos.x, this.cameraPos.y, this.cameraPos.z);
    camera.lookAt(this.look); camera.fov = pose.fov; camera.updateProjectionMatrix();
    // lampu gantung bergoyang pelan + flicker halus
    this.lampGroup.rotation.z = Math.sin(f * 0.02) * 0.06;
    this.lampLight.intensity = 14 * (1 + 0.05 * Math.sin(f * 0.31) + 0.03 * Math.sin(f * 0.117 + 1.3));
    this.lampLight.position.x = Math.sin(f * 0.02) * 0.15;
    // sayap jangkrik: BERGETAR saat berbunyi, DIAM saat diam.
    // Bunyi: shot 6-9 (penjelasan + ramai), 13B, 14B, 15B, 16B.
    // Diam: shot 1 (hook), 10B (injak ranting), 11, 12 (alarm), 13A (musang).
    // (Ambang cut-B disesuaikan ke timeline Autonoe — lihat story.ts.)
    const chirp = (id >= 6 && id <= 9) || (id === 13 && local >= 89) || (id === 14 && local >= 83) || (id === 15 && local >= 76) || (id === 16 && local >= 108);
    const wingOsc = chirp ? 0.45 * Math.abs(Math.sin(f * 0.9)) : 0;
    this.wingL.rotation.z = wingOsc; this.wingR.rotation.z = -wingOsc;
    // jangkrik di semak ikut berbunyi ramai saat chirp (goyang kecil)
    for (let i = 0; i < this.semakCrickets.length; i++) {
      const c = this.semakCrickets[i];
      c.position.y = (0.75 + (i % 2) * 0.12) + (chirp ? Math.abs(Math.sin(f * 0.5 + i)) * 0.02 : 0);
    }
    this.jangkrikBetina.visible = id === 7; // hanya shot 7: dua jangkrik, satu diam
    // musang: hanya shot 13-14; posisi dari story.musangAt (sinkron dgn kamera)
    const mpos = musangAt(f);
    this.musang.visible = id === 13 || id === 14;
    if (this.musang.visible) {
      this.musang.position.set(mpos.x, 0, mpos.z);
      this.musang.rotation.y = mpos.running ? Math.atan2(5.5 - 4.2, 2.5 + 3.0) : Math.atan2(-1.2 - 4.2, -1.5 + 3.0);
      // mata memantul: berkedip pelan saat mengendap, menyala saat senter kena
      const glow = id === 13 ? 1 : .8;
      (this.musangEyeL.material as THREE.MeshBasicMaterial).color.setScalar(0).setRGB(0.85 * glow, 0.91 * glow, 0.42 * glow);
    }
    // ayam: gelisah (lompat kecil + patuk cepat) saat musang dekat (shot 13),
    // tenang kembali shot 14 bagian B
    const restless = id === 13 || (id === 12 && local >= 78);
    for (const ch of this.chickens) {
      ch.g.position.y = restless ? Math.abs(Math.sin(f * 0.35 + ch.phase)) * 0.08 : 0;
      ch.g.rotation.y = ch.phase + (restless ? Math.sin(f * 0.2 + ch.phase) * 0.5 : 0);
    }
    // sisir: hanya shot 8 cut B (Pak Karto meniru dgn kuku di sisir)
    this.sisir.visible = id === 8 && local >= 81;
    if (this.sisir.visible) this.sisir.rotation.z = Math.sin(f * 0.5) * 0.15; // gerakan menggesek
    // senter: di tangan Pak Karto (shot 6), Dani (shot 12-13); menyapu di shot 12B
    const senterOn = id === 6 || id === 12 || id === 13;
    this.senter.visible = senterOn;
    if (senterOn) {
      if (id === 6) { this.senter.position.set(0.2, 1.2, -1.0); this.senter.rotation.set(-.2, .6, 0); this.senterTarget.position.set(0, .8, -2.5); }
      else if (id === 12 && local >= 78) {
        // senter menyapu halaman: arah berayun kiri-kanan
        const sw = Math.sin(local * 0.045) * 1.2;
        this.senter.position.set(-0.9, 1.3, -1.5); this.senter.rotation.set(-.15, sw, 0);
        this.senterTarget.position.set(-0.9 + sw * 2.5, .5, -6);
      } else { this.senter.position.set(-0.9, 1.3, -1.5); this.senter.rotation.set(-.2, -.4, 0); this.senterTarget.position.set(4.2, .4, -3.0); }
    }
    // teks di dalam adegan
    this.alarmText.visible = id === 15 && local >= 76;
    this.stridText.visible = id === 8;
    this.hitungText.visible = id === 11 && local >= 101;

    // ===== TOKOH 3D RIGGED (v2) — casting + gerak aman saja =====
    // Casting (aturan final user 29 Nov 14:00):
    //   boy = Dani, girl = teman Dani (peran Bolang), ibuDesa = Nenek Sari,
    //   pakLurah = Pak Karto; pakTani + ibuWarung = warga latar (wide shot).
    //   Desain asli Bolang / Nenek Sari / Pak Karto = sprite 2D DIAM di
    //   latar (S2, S5, S12) — BUKAN peran bergerak.
    // Wajah GLB tidak bisa digerakkan (mulut/kedip menempel di tekstur) —
    // ekspresi dibaca dari BAHASA TUBUH (EXPR: condong/menoleh/angguk).
    // DUDUK TIDAK BISA (rig tidak bisa tekuk pinggul/lutut tanpa sobek):
    // Dani di shot 2 BERDIRI di samping bangku, bukan duduk.
    // Ayunan lengan besar DILARANG — gerak = menoleh, angguk, condong,
    // jalan kecil (geser root + condong maju 0,06). Tekuk siku maks 0,35.
    this.rig.hideAll();
    const faceCam = (x: number, z: number) => Math.atan2(pose.position[0] - x, pose.position[2] - z);
    const faceTo = (x: number, z: number, tx: number, tz: number) => Math.atan2(tx - x, tz - z);
    type PoseO = { headYaw?: number; headPitch?: number; leanX?: number; leanZ?: number; elbowL?: number; elbowR?: number; yaw?: number };
    const EXPR: Record<string, PoseO> = {
      smile: { headPitch: 0, leanX: 0, leanZ: 0, headYaw: 0 },
      worry: { headPitch: 0.06, leanX: 0.05, leanZ: 0, headYaw: 0 },
      shock: { headPitch: -0.06, leanX: -0.1, leanZ: 0, headYaw: 0 },
      serious: { headPitch: 0.02, leanX: 0.08, leanZ: 0, headYaw: 0 },
      puzzled: { headPitch: 0.03, leanX: 0.02, leanZ: 0.06, headYaw: 0.12 },
    };
    // Nenek (ibuDesa): condong MAKS 2 derajat (0,035 rad) — aturan user.
    // v3 (1 Des 22.05): tokoh WAJIB hidup — napas (leanX sin) + menoleh pelan
    // (headYaw/headPitch sin) di SEMUA shot. v2 ditolak user karena tokoh
    // diem: gerak cuma push-in kamera + angguk kecil di beberapa shot.
    const R = (kind: RigKind, x: number, z: number, expr: keyof typeof EXPR, o: PoseO = {}) => {
      const e = EXPR[expr];
      const cap = (v: number) => kind === "ibuDesa" ? Math.max(-0.035, Math.min(0.035, v)) : v;
      this.rig.show(kind, {
        x, z, yaw: o.yaw ?? faceCam(x, z),
        headYaw: (o.headYaw ?? e.headYaw ?? 0) + 0.07 * Math.sin(local * 0.05 + 1.3),
        headPitch: (o.headPitch ?? e.headPitch ?? 0) + 0.03 * Math.sin(local * 0.07 + 0.6),
        leanX: cap((o.leanX ?? e.leanX ?? 0) + 0.028 * Math.sin(local * 0.15)),
        leanZ: cap(o.leanZ ?? e.leanZ ?? 0),
        elbowL: o.elbowL, elbowR: o.elbowR,
      });
    };
    const W = (x0: number, z0: number, x1: number, z1: number, t0: number, t1: number) => walk(x0, z0, x1, z1, local, t0, t1);
    // Jalan kecil: geser root + condong maju 0,06; yaw = arah gerak (atau
    // faceCam bila diberikan — mis. Pak Karto masuk halaman menghadap kamera).
    const WALK = (kind: RigKind, w: { x: number; z: number; moving: boolean }, expr: keyof typeof EXPR, x0: number, z0: number, x1: number, z1: number, o: PoseO = {}) => {
      // v3: ayun siku berlawanan fase saat berjalan (maks 0,35 — batas aman).
      const sw = w.moving ? 0.14 : 0;
      R(kind, w.x, w.z, expr, { ...o, leanX: (o.leanX ?? EXPR[expr].leanX ?? 0) + (w.moving ? 0.06 : 0), yaw: o.yaw ?? Math.atan2(x1 - x0, z1 - z0),
        elbowR: o.elbowR ?? (sw ? -sw * Math.abs(Math.sin(local * 0.55)) : undefined),
        elbowL: o.elbowL ?? (sw ? -sw * Math.abs(Math.cos(local * 0.55)) : undefined) });
    };

    if (id === 1 && local >= 63) { // Dani & Bolang kaget di depan lumbung
      const env = local < 78 ? 0 : local < 98 ? Math.sin(Math.PI * (local - 78) / 20) : 0; // recoil sesaat
      R("boy", -0.9, -1.2, "shock", { leanX: -0.12 * env, headPitch: -0.06 });
      R("girl", 0.6, -1.2, "shock", { leanX: -0.1 * env, headPitch: -0.06 });
    }
    if (id === 2) { // Dani BERDIRI di samping bangku (duduk tidak bisa);
      // Bolang bersandar karung; Pak Tani + desain Bolang jauh di latar.
      // PERBAIKAN (still f233): Pak Tani (-5.5,-8) + Bolang (5,-10)
      // ternyata DI LUAR frame / ketutup lumbung (kamera wide S2 hanya
      // mencakup ±4,2 m di z=-8). Pindah ke dalam frustum, tetap jauh.
      // PERBAIKAN 3 (still f233g): Pak Tani (-2,5,-5) TIDAK kelihatan —
      // dia di zona gelap DI BELAKANG lumbung (z=-5, tak kena lampu).
      // File GLB-nya SEHAT (tes close-up: tegak 1,70 m, cangkul utuh).
      // Pindah ke (-2,0,-3,0): masih di latar kiri, tapi kena cahaya.
      // PERBAIKAN 4: (-2,0,-3,0) ternyata TEPAT di belakang Dani (x sama)
      // — cuma topi + muka yg kelihatan. Geser ke (-2,6,-3,0) supaya
      // terpisah dari Dani, tetap di tepi kiri frame.
      R("boy", -1.8, -1.8, "worry", { leanZ: 0.04 * Math.sin(local * 0.06), leanX: 0.05 });
      R("girl", 1.6, -2.2, "worry", { leanX: -0.06 });
      R("pakTani", -2.6, -3.0, "serious", { yaw: faceTo(-2.6, -3.0, 0, -1) });
      // PERBAIKAN FRAMING v2b: sprite Bolang di (-1.8,-4.2) kelihatan dari
      // CELAH BAWAH lumbung di CU gembok (cut-B, local>=84) — cuma badannya
      // yang ngintip di tepi kiri. Sembunyikan selama cut-B.
      if (local < 84) this.rig.showDesign("bolang", -1.8, -4.2, 1.1);
    }
    if (id === 3) { // Nenek di ambang pintu (condong KECIL, maks 2°);
      // Dani menelan ludah; Bolang memeluk lutut (condong ke depan).
      // PERBAIKAN (still f403): tokoh di z=-2,0..-2,4 BERDIRI DI
      // BELAKANG bangku (z=-1,8) — bangku memotong badan mereka setinggi
      // pinggang. Pindah ke DEPAN bangku (z=-1,1..-1,3); kamera S3 ikut
      // mundur di story.ts supaya framing tetap medium.
      R("ibuDesa", -0.8, -1.3, "serious", { leanX: 0.03, headPitch: 0.02 * Math.sin(local * 0.08) });
      R("boy", -1.4, -1.1, "worry", { headPitch: 0.05 + 0.02 * Math.sin(local * 0.8) });
      R("girl", 0.6, -1.1, "worry", { leanX: 0.06 });
    }
    if (id === 4) { // Dani mundur ke gerbang (punggung ke kamera);
      // Bolang menarik lengannya.
      const d = W(-1.2, -1.5, 0, -6.5, 0, 76); WALK("boy", d, "worry", -1.2, -1.5, 0, -6.5);
      if (local >= 65) { const b = W(0.8, -1.2, 0.3, -3.5, 65, 120); WALK("girl", b, "worry", 0.8, -1.2, 0.3, -3.5, { leanZ: -0.08 }); }
      else R("girl", 0.8, -1.2, "worry");
    }
    if (id === 5) { // Dani menatap karung, lalu jalan menatap jauh ke kota
      if (local < 74) R("boy", 1.6, -2.2, "worry");
      else { const d = W(1.6, -2.2, 0, -7.0, 74, 128); WALK("boy", d, "worry", 1.6, -2.2, 0, -7.0); }
      R("girl", 2.2, -2.4, "serious");
      this.rig.showDesign("karto", 0.5, -9, 1.5); // warga jauh di jalan
    }
    if (id === 6) { // Pak Karto masuk bawa senter; Dani kembali ke bangku
      const k = W(3.5, 0.5, 0.2, -1.0, 0, 65); WALK("pakLurah", k, "serious", 3.5, 0.5, 0.2, -1.0, { yaw: faceCam(k.x, k.z) });
      if (local >= 96) {
        const d = W(-1.8, -1.8, -0.8, -1.4, 96, 140); WALK("boy", d, "puzzled", -1.8, -1.8, -0.8, -1.4, { yaw: faceCam(d.x, d.z) });
        R("pakLurah", 0.2, -1.0, "serious", { leanX: 0.1, yaw: faceTo(0.2, -1.0, -0.8, -1.4) }); // condong ke Dani
      } else R("boy", -1.8, -1.8, "worry");
      R("girl", 0.8, -1.2, "puzzled");
    }
    if (id === 7) { // Karto menunjuk dua jangkrik (di luar frame — kamera
      // di bambu); Dani mendekat lalu angguk.
      R("pakLurah", 0.8, -0.5, "serious", { leanX: 0.1, headPitch: 0.08 * Math.sin(local * 0.1), yaw: faceTo(0.8, -0.5, -3.2, 1.5) });
      // PERBAIKAN FRAMING v2b: titik akhir lama (-2.2,0.5) masuk ke tepi
      // kanan frame ECU setelah fov dilebarkan (f1121g: setengah kepala +
      // tangan Dani kepotong tepi). Pindah ke (-1.6,-0.5): tetap mendekat
      // ke arah bambu, tapi di luar frame ECU (sudut ~18° > halfH 13.5°).
      const d = W(-1.2, -1.5, -1.6, -0.5, 68, 137); WALK("boy", d, "puzzled", -1.2, -1.5, -1.6, -0.5);
      if (local >= 137) R("boy", -1.6, -0.5, "puzzled", { headPitch: 0.08 * Math.sin((local - 137) * 0.08) });
    }
    if (id === 8) { // ECU sayap, lalu Karto meniru dgn sisir; Dani meniru
      if (local < 81) R("boy", -1.6, -0.5, "puzzled"); // v2b: sama dgn shot 7 — jangan di tepi frame ECU
      else {
        R("pakLurah", 0.8, -0.5, "smile", { leanX: 0.08, headPitch: 0.06 * Math.sin(local * 0.12), elbowR: -0.35 });
        R("boy", 0.0, -0.1, "smile", { leanZ: -0.06, headPitch: 0.05 * Math.sin(local * 0.12), elbowR: -0.3 });
      }
    }
    if (id === 9) { // Dani lega; halaman tenang (napas pelan)
      R("boy", -1.2, -1.5, "smile", { leanX: -0.08, headPitch: 0.04 * Math.sin(local * 0.05), elbowL: -0.2, elbowR: -0.2 });
      R("girl", 0.3, -1.3, "smile", { leanX: -0.06, headPitch: 0.03 * Math.sin(local * 0.05 + 1) });
    }
    if (id === 10) { // Karto menunjuk telinga; kaki Dani injak ranting
      R("pakLurah", 0.8, -0.5, "serious");
      const env = local < 99 ? 0 : local < 119 ? Math.sin(Math.PI * (local - 99) / 20) : 0; // terkejut sesaat
      R("boy", 0.0, -0.9, "shock", { leanX: -0.1 * env, headPitch: -0.06 });
    }
    if (id === 11) { // Karto menghitung; Dani ikut menghitung (angguk irama)
      R("pakLurah", 0.8, -0.5, "serious", { headPitch: 0.06 * Math.sin(local * 0.15), elbowR: -0.35 });
      R("boy", 0.0, -0.7, "puzzled", { headPitch: 0.06 * Math.sin(local * 0.15 + 1) });
    }
    if (id === 12) { // semua membeku; senter menyapu; warga di latar
      // PERBAIKAN (still f1948): Dani (-0,9,-1,5) berdiri TEPAT di depan
      // tangga lumbung — papan tangga memotong mukanya. Maju ke (-0,9,-0,8).
      // Girl (0,8,-1,2) TEPAT di belakang Pak Lurah (0,8,-0,5) — cuma
      // mukanya mengintip. Geser ke (0,3,-1,3) supaya kelihatan.
      R("boy", -0.9, -0.8, "shock", { leanZ: 0.01 * Math.sin(local * 0.05) });
      R("girl", 0.3, -1.3, "shock");
      R("pakLurah", 0.8, -0.5, "serious");
      R("ibuWarung", 6.5, -6, "serious", { yaw: faceTo(6.5, -6, 4.6, -3.5) });
      this.rig.showDesign("nenek", -0.8, -2.4, 1.2); // Nenek jauh di pintu lumbung
    }
    if (id === 13) { // musang mengendap; Dani tegang
      R("boy", -1.2, -1.5, "shock", { leanX: 0.04, headPitch: -0.06 });
      R("pakLurah", 0.8, -0.5, "serious");
    }
    if (id === 14) { // Dani berlari ke kandang (ayun badan, tanpa lengan)
      // PERBAIKAN (still f2301b): titik akhir lari (2,5,-2,5) TEPAT di
      // belakang tumpukan karung padi (2,2,-2,4, setinggi ±1,5 m) — Dani
      // ketutup karung. Pindah akhir ke (1,5,-2,2), di samping karung.
      const d = W(-1.2, -1.5, 1.5, -2.2, 0, 74); WALK("boy", d, "serious", -1.2, -1.5, 1.5, -2.2);
      if (local < 37) { const sw = Math.sin(Math.PI * local / 37); R("boy", d.x, d.z, "serious", { leanZ: 0.1 * sw, leanX: 0.08 * sw, yaw: Math.atan2(1.5 + 1.2, -2.2 + 1.5) }); }
      R("pakLurah", 0.8, -0.5, "smile");
    }
    if (id === 15) { // Dani tersenyum; Nenek mengangguk (KECIL)
      // PERBAIKAN (still f2470): Dani (-0,5,-1,5) di depan tangga — papan
      // tangga memotong mukanya. Maju ke (-0,5,-0,9).
      R("boy", -0.5, -0.9, "smile", { headPitch: 0.08 * Math.sin(local * 0.05) });
      const nod = local >= 34 ? 0.03 * Math.sin((local - 34) * 0.06) : 0;
      R("ibuDesa", -1.5, -2.0, "smile", { headPitch: nod });
    }
    if (id === 16) { // Dani menatap kamera; senyum penutup
      const smile = local >= 91 ? 0.1 * Math.sin((local - 91) * 0.08) : 0;
      R("boy", 0, -1.0, "smile", { headPitch: smile });
    }
    // suasana hidup: bintang berkelip, awan + kabut hanyut, tajuk bergoyang,
    // jendela berdenyut, kunang-kunang beterbangan
    (this.stars.material as THREE.PointsMaterial).opacity = 0.7 + 0.3 * Math.sin(f * 0.03);
    for (let i = 0; i < this.clouds.length; i++) { const cl = this.clouds[i]; cl.position.x = -15 + ((((f * 0.006 + i * 17) % 30) + 30) % 30); }
    for (let i = 0; i < this.mist.length; i++) { const m = this.mist[i]; m.position.x = ((((f * 0.008 + i * 13) % 26) + 26) % 26) - 13; }
    for (const c of this.crowns) c.mesh.position.x = c.baseX + Math.sin(f * 0.028 + c.phase) * 0.12;
    for (let i = 0; i < this.windowMats.length; i++) this.windowMats[i].color.setHex(0x8a6428).multiplyScalar(0.9 + 0.1 * Math.sin(f * 0.02 + i * 1.7));
    const fp = this.fireflies.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < 36; i++) fp.setXYZ(i,
      this.ffBase[i * 3] + Math.sin(f * 0.021 + i * 1.3) * 0.35,
      this.ffBase[i * 3 + 1] + Math.sin(f * 0.017 + i * 2.1) * 0.25,
      this.ffBase[i * 3 + 2] + Math.cos(f * 0.019 + i * 0.7) * 0.35);
    fp.needsUpdate = true;
    this.rig.faceCamera(camera);
    return this.look;
  }
}
