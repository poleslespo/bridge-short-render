import * as THREE from "three";
import { Cast, lidAt, CHAR_IDX } from "./cast";
import type { Expr, ActorName, Anim } from "./cast";
import { SHOTS, camAt, musangAt, clamp01, smooth } from "./story";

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
/** Jalan meluncur TANPA bobbing (v5 living rig Kedutan): y=0 selalu,
 *  langkah dibaca dari KAKI yang digambar per fase (cast.ts). */
const STRIDE = 1.1;
const walk = (x0: number, z0: number, x1: number, z1: number, local: number, t0: number, t1: number) => {
  const u = clamp01((local - t0) / (t1 - t0)); const s = smooth(u);
  const len = Math.hypot(x1 - x0, z1 - z0);
  return { x: x0 + (x1 - x0) * s, z: z0 + (z1 - z0) * s, dist: s * len, moving: local > t0 && local < t1 };
};
/** Pembicara tiap shot = tokoh FOKUS shot itu (narator orang ketiga —
 *  mulut tokoh fokus bergetar saat baris narasinya berbunyi, tertutup
 *  di jeda antar baris). */
const SPEAKER: Record<number, ActorName> = {
  1: "Dani", 2: "Dani", 3: "Nenek Sari", 4: "Dani", 5: "Dani", 6: "Pak Karto",
  7: "Pak Karto", 8: "Pak Karto", 9: "Dani", 10: "Pak Karto", 11: "Pak Karto",
  12: "Dani", 13: "Dani", 14: "Dani", 15: "Dani", 16: "Dani",
};
const mouthAt = (id: number, f: number, name: ActorName) => {
  const s = SHOTS[id - 1];
  if (name !== SPEAKER[id]) return 0;
  if (f < s.a || f >= s.b) return 0;
  const t = f / 30;
  return 0.3 + 0.7 * Math.abs(Math.sin(2 * Math.PI * 4.3 * t));
};

export class World {
  root = new THREE.Group(); cast: Cast;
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
  constructor(_kit: Kit) {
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
      const pole = new THREE.Mesh(cylinder(.09, 3.4), mat("#4a6b2a")); pole.position.set(bx, 1.7, bz); this.root.add(pole);
      for (let i = 0; i < 3; i++) { const ring = new THREE.Mesh(new THREE.TorusGeometry(.095, .015, 6, 16), mat("#3a5522")); ring.rotation.x = Math.PI / 2; ring.position.set(bx, .8 + i * 1.1, bz); this.root.add(ring); }
    }
    // jangkrik jantan: badan lonjong + kepala + kaki + DUA SAYAP yang
    // bergesekan (stridulasi) — sayap berputar di update saat berbunyi.
    const mkCricket = (scale: number) => {
      const g = new THREE.Group();
      const bodyM = mat("#3a2a1a");
      const bdy = new THREE.Mesh(sphere, bodyM); bdy.scale.set(.09 * scale, .07 * scale, .16 * scale); g.add(bdy);
      const head = new THREE.Mesh(sphere, bodyM); head.scale.set(.06 * scale, .05 * scale, .06 * scale); head.position.set(0, .01, .17 * scale); g.add(head);
      const antMat = mat("#241a12");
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
    const bush = new THREE.Mesh(sphere, mat("#1e3a22")); bush.scale.set(1.1, .7, .9); bush.position.set(3.0, .35, 1.8); this.root.add(bush);
    const bush2 = new THREE.Mesh(sphere, mat("#1a3320")); bush2.scale.set(.9, .6, .8); bush2.position.set(-4.2, .3, -.5); this.root.add(bush2);
    for (let i = 0; i < 5; i++) {
      const c = mkCricket(.6);
      c.position.set(2.6 + (i % 3) * .35, .75 + (i % 2) * .12, 1.5 + Math.floor(i / 3) * .4);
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
    this.sisir = new THREE.Group();
    const combBase = new THREE.Mesh(box(.22, .05, .03), mat("#8a6f3a")); this.sisir.add(combBase);
    for (let i = 0; i < 7; i++) { const tooth = new THREE.Mesh(box(.015, .06, .02), mat("#8a6f3a")); tooth.position.set(-.09 + i * .03, -.05, 0); this.sisir.add(tooth); }
    this.sisir.position.set(.8, 1.15, -.5); this.sisir.visible = false; this.root.add(this.sisir);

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
    this.stridText = new THREE.Mesh(new THREE.PlaneGeometry(1.1, .3), new THREE.MeshBasicMaterial({ map: makeTextTexture(["STRIDULASI"], 560, 160, "bold 64px Arial", "#f6f3e9"), transparent: true }));
    this.stridText.position.set(-3.2, 2.15, 1.55); this.root.add(this.stridText);
    this.hitungText = new THREE.Mesh(new THREE.PlaneGeometry(1.2, .3), new THREE.MeshBasicMaterial({ map: makeTextTexture(["8 DETIK + 5"], 560, 160, "bold 64px Arial", "#f6f3e9"), transparent: true }));
    this.hitungText.position.set(1.6, 2.75, -2.9); this.root.add(this.hitungText);

    // kunang-kunang + awan + kabut (suasana hidup malam)
    this.ffBase = new Float32Array(36 * 3);
    for (let i = 0; i < 36; i++) { this.ffBase[i * 3] = -6 + ((i * 2.399963) % 12); this.ffBase[i * 3 + 1] = 0.6 + ((i * 7) % 20) / 10; this.ffBase[i * 3 + 2] = -8 + ((i * 13) % 12); }
    const ffGeo = new THREE.BufferGeometry(); ffGeo.setAttribute("position", new THREE.BufferAttribute(this.ffBase.slice(), 3));
    this.fireflies = new THREE.Points(ffGeo, new THREE.PointsMaterial({ color: "#cfe89a", size: .14, transparent: true, opacity: .85, blending: THREE.AdditiveBlending, depthWrite: false })); this.root.add(this.fireflies);
    for (let i = 0; i < 2; i++) { const cl = new THREE.Mesh(new THREE.PlaneGeometry(24, 5), new THREE.MeshBasicMaterial({ color: "#101c30", transparent: true, opacity: .35, depthWrite: false })); cl.position.set(-10 + i * 18, 26 + i * 4, -45 - i * 10); this.root.add(cl); this.clouds.push(cl); }
    for (let i = 0; i < 2; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(26, 1.4), new THREE.MeshBasicMaterial({ color: "#93a8bd", transparent: true, opacity: .05, depthWrite: false })); m.position.set(0, 0.7, -6 + i * 8); this.root.add(m); this.mist.push(m); }

    // cahaya malam: bulan biru redup + ambient dingin + lampu gantung hangat.
    // (Pelajaran Kedutan: video final terlalu gelap/murky — ambient malam
    // di sini sengaja tidak di bawah 0,55 dan lampu gantung kuat.)
    this.ambient = new THREE.AmbientLight("#8ea0bd", .55); this.root.add(this.ambient);
    this.moon = new THREE.DirectionalLight("#9bb8ee", 1.1); this.moon.position.set(-8, 12, 5); this.root.add(this.moon);
    this.cast = new Cast(this.root);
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
    const chirp = (id >= 6 && id <= 9) || (id === 13 && local >= 90) || (id === 14 && local >= 90) || (id === 15 && local >= 90) || (id === 16 && local >= 95);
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
    const restless = id === 13 || (id === 12 && local >= 90);
    for (const ch of this.chickens) {
      ch.g.position.y = restless ? Math.abs(Math.sin(f * 0.35 + ch.phase)) * 0.08 : 0;
      ch.g.rotation.y = ch.phase + (restless ? Math.sin(f * 0.2 + ch.phase) * 0.5 : 0);
    }
    // sisir: hanya shot 8 cut B (Pak Karto meniru dgn kuku di sisir)
    this.sisir.visible = id === 8 && local >= 95;
    if (this.sisir.visible) this.sisir.rotation.z = Math.sin(f * 0.5) * 0.15; // gerakan menggesek
    // senter: di tangan Pak Karto (shot 6), Dani (shot 12-13); menyapu di shot 12B
    const senterOn = id === 6 || id === 12 || id === 13;
    this.senter.visible = senterOn;
    if (senterOn) {
      if (id === 6) { this.senter.position.set(0.2, 1.2, -1.0); this.senter.rotation.set(-.2, .6, 0); this.senterTarget.position.set(0, .8, -2.5); }
      else if (id === 12 && local >= 90) {
        // senter menyapu halaman: arah berayun kiri-kanan
        const sw = Math.sin(local * 0.045) * 1.2;
        this.senter.position.set(-0.9, 1.3, -1.5); this.senter.rotation.set(-.15, sw, 0);
        this.senterTarget.position.set(-0.9 + sw * 2.5, .5, -6);
      } else { this.senter.position.set(-0.9, 1.3, -1.5); this.senter.rotation.set(-.2, -.4, 0); this.senterTarget.position.set(4.2, .4, -3.0); }
    }
    // teks di dalam adegan
    this.alarmText.visible = id === 15 && local >= 90;
    this.stridText.visible = id === 8;
    this.hitungText.visible = id === 11 && local >= 105;

    this.cast.hideAll();
    const animFor = (name: ActorName, w: { dist: number; moving: boolean }, opts?: { sleeping?: boolean }): Anim => ({
      phase: (w.dist / STRIDE) % 1, blink: lidAt(f / 30, CHAR_IDX[name]), mouth: mouthAt(id, f, name), walking: w.moving, sleeping: !!opts?.sleeping,
    });
    const S = (name: ActorName): Anim => animFor(name, { dist: 0, moving: false });
    const show = (n: ActorName, x: number, z: number, sc = 1, y = 0, expr: Expr = "smile", anim: Anim = {}) => this.cast.show(n, x, z, sc, 0, y, expr, anim);
    const W = (x0: number, z0: number, x1: number, z1: number, t0: number, t1: number) => walk(x0, z0, x1, z1, local, t0, t1);

    if (id === 1 && local >= 75) { // Dani & Bolang kaget di depan lumbung
      show("Dani", -0.9, -1.2, 1, 0, "shock", S("Dani"));
      show("Bolang", 0.6, -1.2, 1, 0, "shock", S("Bolang"));
    }
    if (id === 2) { // Dani di bangku, Bolang bersandar karung
      show("Dani", -1.8, -1.8, 1, 0, "worry", S("Dani"));
      show("Bolang", 2.2, -2.4, 1, 0, "worry", S("Bolang"));
    }
    if (id === 3) { // Nenek di ambang pintu; Dani menelan ludah; Bolang memeluk lutut
      show("Nenek Sari", -0.8, -2.4, 1.08, 0, "serious", S("Nenek Sari"));
      show("Dani", -1.4, -2.2, 1, 0, "worry", S("Dani"));
      show("Bolang", 0.6, -2.0, 1, 0, "worry", S("Bolang"));
    }
    if (id === 4) { // Dani mundur ke gerbang; Bolang menarik lengannya
      const d = W(-1.2, -1.5, 0, -6.5, 0, 70); show("Dani", d.x, d.z, 1, 0, "worry", animFor("Dani", d));
      if (local >= 60) { const b = W(0.8, -1.2, 0.3, -3.5, 60, 110); show("Bolang", b.x, b.z, 1, 0, "worry", animFor("Bolang", b)); }
      else show("Bolang", 0.8, -1.2, 1, 0, "worry", S("Bolang"));
    }
    if (id === 5) { // Dani menatap karung, lalu jalan menatap jauh ke kota
      if (local < 75) show("Dani", 1.6, -2.2, 1, 0, "worry", S("Dani"));
      else { const d = W(1.6, -2.2, 0, -7.0, 75, 130); show("Dani", d.x, d.z, 1, 0, "worry", animFor("Dani", d)); }
      show("Bolang", 2.2, -2.4, 1, 0, "serious", S("Bolang"));
    }
    if (id === 6) { // Pak Karto masuk bawa senter; Dani duduk kembali
      const k = W(3.5, 0.5, 0.2, -1.0, 0, 60); show("Pak Karto", k.x, k.z, 1.04, 0, "serious", animFor("Pak Karto", k));
      if (local >= 90) { const d = W(-1.8, -1.8, -0.8, -1.4, 90, 130); show("Dani", d.x, d.z, 1, 0, "puzzled", animFor("Dani", d)); }
      else show("Dani", -1.8, -1.8, 1, 0, "worry", S("Dani"));
      show("Bolang", 0.8, -1.2, 1, 0, "puzzled", S("Bolang"));
    }
    if (id === 7) { // Karto menunjuk dua jangkrik; Dani mendekat
      show("Pak Karto", 0.8, -0.5, 1.04, 0, "serious", S("Pak Karto"));
      const d = W(-1.2, -1.5, -2.2, 0.5, 60, 120); show("Dani", d.x, d.z, 1, 0, "puzzled", animFor("Dani", d));
    }
    if (id === 8) { // ECU sayap, lalu Karto meniru dgn sisir; Dani meniru
      if (local < 95) show("Dani", -2.2, 0.5, 1, 0, "puzzled", S("Dani"));
      else { show("Pak Karto", 0.8, -0.5, 1.04, 0, "smile", S("Pak Karto")); show("Dani", 0.0, -0.1, 1, 0, "smile", S("Dani")); }
    }
    if (id === 9) { // Dani lega; halaman tenang
      show("Dani", -1.2, -1.5, 1, 0, "smile", S("Dani"));
      show("Bolang", 0.3, -1.3, 1, 0, "smile", S("Bolang"));
    }
    if (id === 10) { // Karto menunjuk telinga; kaki Dani injak ranting
      show("Pak Karto", 0.8, -0.5, 1.04, 0, "serious", S("Pak Karto"));
      show("Dani", 0.0, -0.9, 1, 0, "shock", S("Dani"));
    }
    if (id === 11) { // Karto menghitung; Dani ikut menghitung
      show("Pak Karto", 0.8, -0.5, 1.04, 0, "serious", S("Pak Karto"));
      show("Dani", 0.0, -0.7, 1, 0, "puzzled", S("Dani"));
    }
    if (id === 12) { // semua membeku; senter menyapu
      show("Dani", -0.9, -1.5, 1, 0, "shock", S("Dani"));
      show("Bolang", 0.8, -1.2, 1, 0, "shock", S("Bolang"));
      show("Pak Karto", 0.8, -0.5, 1.04, 0, "serious", S("Pak Karto"));
    }
    if (id === 13) { // musang mengendap; Dani tegang
      show("Dani", -1.2, -1.5, 1, 0, "shock", S("Dani"));
      show("Pak Karto", 0.8, -0.5, 1.04, 0, "serious", S("Pak Karto"));
    }
    if (id === 14) { // Dani mengayunkan tongkat ke tanah, musang lari
      const d = W(-1.2, -1.5, 2.5, -2.5, 0, 80); show("Dani", d.x, d.z, 1, 0, "serious", animFor("Dani", d));
      show("Pak Karto", 0.8, -0.5, 1.04, 0, "smile", S("Pak Karto"));
    }
    if (id === 15) { // Dani tersenyum; Nenek mengangguk
      show("Dani", -0.5, -1.5, 1, 0, "smile", S("Dani"));
      show("Nenek Sari", -1.5, -2.0, 1.08, 0, "smile", S("Nenek Sari"));
    }
    if (id === 16) { // Dani menatap kamera; jangkrik berbunyi lagi
      show("Dani", 0, -1.0, 1, 0, "smile", S("Dani"));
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
    this.cast.faceCamera(camera);
    this.applyGestures(id, local);
    return this.look;
  }
  /** Gestur + reaksi (rotate di sekitar kaki). Lean TRANSIENT maks ~0,12 rad
   *  saat kaget — TAPI untuk Nenek Sari maks 0,035 rad (2 derajat): bungkuk
   *  Nenek dari geometri badan, BUKAN dari condong; tonjolan punuk DILARANG
   *  (pelajaran Kentongan v6: dari depan selalu salah baca). */
  private applyGestures(id: number, local: number) {
    const g = (n: ActorName, rz = 0, rx = 0, dx = 0, dy = 0) => this.cast.gesture(n, rz, rx, dx, dy);
    if (id === 1 && local >= 75) { // kaget: recoil Dani + Bolang
      const env = local < 90 ? 0 : local < 110 ? Math.sin(Math.PI * (local - 90) / 20) : 0;
      g("Dani", 0.06 * env, -0.12 * env, 0, 0);
      g("Bolang", -0.05 * env, -0.10 * env, 0, 0);
    } else if (id === 2) { // Dani duduk gelisah di bangku; Bolang bersandar
      g("Dani", 0.04 * Math.sin(local * 0.06), 0.05, 0, 0);
      g("Bolang", 0, -0.06, 0, 0);
    } else if (id === 3) { // Nenek memperingatkan (condong KECIL, maks 2°); Dani mundur cemas
      g("Nenek Sari", -0.03, 0.02 * Math.sin(local * 0.08), 0, 0);
      g("Dani", 0.05, 0, 0.02 * Math.sin(local * 0.8), 0);
      g("Bolang", 0.04, 0.06, 0, 0); // memeluk lutut: condong ke depan
    } else if (id === 4 && local >= 60) { // Bolang menarik lengan Dani
      g("Bolang", -0.08, 0, 0, 0);
      g("Dani", 0.05, 0, 0, 0);
    } else if (id === 5) { // Dani menatap karung lalu jalan jauh
      g("Dani", 0.05 * Math.sin(local * 0.05), 0.06, 0, 0);
    } else if (id === 6 && local >= 90) { // Karto jari ke bibir: condong ke Dani
      g("Pak Karto", 0.10, 0, 0, 0);
      g("Dani", -0.05, 0.04, 0, 0);
    } else if (id === 7) { // Karto menunjuk; Dani mendekat + angguk
      g("Pak Karto", 0.10, 0.08 * Math.sin(local * 0.1), 0, 0);
      if (local >= 120) g("Dani", 0, 0.08 * Math.sin((local - 120) * 0.08), 0, 0);
    } else if (id === 8 && local >= 95) { // Karto + Dani meniru gesek sisir
      g("Pak Karto", 0.08, 0.06 * Math.sin(local * 0.12), 0, 0);
      g("Dani", -0.06, 0.05 * Math.sin(local * 0.12), 0, 0);
    } else if (id === 9) { // Dani lega: embus napas (bersandar + napas)
      g("Dani", 0, -0.08, 0, 0.04 * Math.sin(local * 0.05));
      g("Bolang", 0, -0.06, 0, 0.03 * Math.sin(local * 0.05 + 1));
    } else if (id === 10 && local >= 95) { // Dani terkejut injak ranting
      g("Dani", 0.06, -0.10, 0, 0);
    } else if (id === 11) { // menghitung: angguk kecil berirama
      g("Pak Karto", 0, 0.06 * Math.sin(local * 0.15), 0, 0);
      g("Dani", 0, 0.06 * Math.sin(local * 0.15 + 1), 0, 0);
    } else if (id === 12) { // membeku: hampir tanpa gerak (beat dramatis)
      g("Dani", 0.01 * Math.sin(local * 0.05), 0, 0, 0);
    } else if (id === 13) { // Dani tegang menahan napas
      g("Dani", 0.04, -0.06, 0, 0);
    } else if (id === 14 && local < 90) { // Dani mengayunkan tongkat ke tanah
      const sw = local < 40 ? Math.sin(Math.PI * local / 40) : 0;
      g("Dani", 0.10 * sw, 0.08 * sw, 0, 0);
    } else if (id === 15) { // Dani senyum + angguk; Nenek mengangguk (KECIL)
      g("Dani", 0, 0.08 * Math.sin(local * 0.05), 0, 0);
      if (local >= 40) g("Nenek Sari", 0, 0.03 * Math.sin((local - 40) * 0.06), 0, 0);
    } else if (id === 16 && local >= 80) { // senyum penutup
      g("Dani", 0, 0.10 * Math.sin((local - 80) * 0.08), 0, 0);
    }
  }
}
