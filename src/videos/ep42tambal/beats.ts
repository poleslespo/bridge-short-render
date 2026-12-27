// Ep.42 Ojol Penambal Jalan — 3D sungguhan, aksi berfase sinkron kata kunci.
// Framing sedang 45-60%, CU sesekali maks ~65%, wide maks 3, nol kepotong.
import * as THREE from "three";
import { Person, Pose, ease, lerp, seg, pulse, mat, mesh, V3, canvasTex, matTex, limbBetween, tube } from "./people";
import { house, tree, bush, motor, car, phone, moneyStack, jar, bag } from "./world";
import { beatLocal, BEAT_START, BEAT_FRAMES } from "./timing";

function coneProp() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(0.34, 0.04, 0.34), mat("#d95f26", 0.8), 0, 0.02, 0));
  g.add(mesh(new THREE.ConeGeometry(0.17, 0.52, 18), mat("#e86a2a", 0.7), 0, 0.30, 0));
  const band = mesh(new THREE.CylinderGeometry(0.115, 0.135, 0.11, 18, 1, true), mat("#f6f2e8", 0.6), 0, 0.32, 0, false);
  g.add(band); return g;
}
function signProp() {
  const g = new THREE.Group();
  for (const sx of [-0.32, 0.32]) {
    const leg = mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.85, 8), mat("#5a4632", 0.9), sx, 0.42, 0);
    leg.rotation.z = sx > 0 ? 0.18 : -0.18; g.add(leg);
  }
  const board = mesh(new THREE.BoxGeometry(0.95, 0.55, 0.04),
    matTex(canvasTex("plang42", 256, 148, (c, w, h) => {
      c.fillStyle = "#f6ecd4"; c.fillRect(0, 0, w, h);
      c.strokeStyle = "#c0392b"; c.lineWidth = 10; c.strokeRect(6, 6, w - 12, h - 12);
      c.fillStyle = "#c0392b"; c.beginPath();
      c.moveTo(w / 2, 22); c.lineTo(w / 2 + 34, 78); c.lineTo(w / 2 - 34, 78); c.closePath(); c.fill();
      c.fillStyle = "#fff"; c.font = "bold 44px sans-serif"; c.textAlign = "center"; c.fillText("!", w / 2, 74);
      c.fillStyle = "#3c3a34"; c.fillRect(38, 96, w - 76, 13); c.fillRect(58, 120, w - 116, 11);
    })), 0, 0.95, 0.02);
  g.add(board); return g;
}
function bucketProp(color = "#3a3f46") {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.21, 0.16, 0.36, 18, 1, true), mat(color, 0.55, { metalness: 0.35, side: THREE.DoubleSide }), 0, 0.18, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.03, 18), mat(color, 0.6), 0, 0.015, 0));
  const fill = mesh(new THREE.CylinderGeometry(0.185, 0.185, 0.03, 18), mat("#17181c", 0.35), 0, 0.315, 0, false);
  g.add(fill);
  const handle = mesh(new THREE.TorusGeometry(0.20, 0.018, 8, 22, Math.PI), mat("#22252a", 0.5, { metalness: 0.5 }), 0, 0.36, 0, false);
  g.add(handle); return g;
}
function shovelProp() {
  const g = new THREE.Group();
  const stick = mesh(new THREE.CylinderGeometry(0.025, 0.028, 1.05, 8), mat("#8a6a42", 0.9), 0, 0.35, 0, false);
  const blade = mesh(new THREE.BoxGeometry(0.24, 0.34, 0.035), mat("#7d858e", 0.4, { metalness: 0.6 }), 0, -0.32, 0, false);
  blade.scale.x = 1; const tip = mesh(new THREE.ConeGeometry(0.12, 0.16, 4), mat("#7d858e", 0.4, { metalness: 0.6, flatShading: true }), 0, -0.55, 0, false);
  tip.rotation.y = Math.PI / 4; tip.scale.z = 0.25;
  const grip = mesh(new THREE.TorusGeometry(0.07, 0.02, 8, 16, Math.PI), mat("#5a4632", 0.85), 0, 0.90, 0, false);
  g.add(stick, blade, tip, grip); return g;
}
function tamperProp() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.95, 8), mat("#6b4a2e", 0.9), 0, 0.55, 0, false));
  g.add(mesh(new THREE.BoxGeometry(0.34, 0.10, 0.34), mat("#4a4f56", 0.5, { metalness: 0.45 }), 0, 0.05, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.34, 8), mat("#8a6a42", 0.9), 0, 1.02, 0, false)).children;
  const bar = g.children[g.children.length - 1] as THREE.Mesh; bar.rotation.z = Math.PI / 2;
  return g;
}
function drumStove() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.78, 20), mat("#5d6a72", 0.55, { metalness: 0.4 }), 0, 0.55, 0));
  for (const y of [0.30, 0.55, 0.80]) g.add(mesh(new THREE.TorusGeometry(0.345, 0.018, 8, 26), mat("#46525a", 0.55, { metalness: 0.4 }), 0, y, 0, false)).children;
  g.children.forEach((c) => { if ((c as THREE.Mesh).geometry?.type === "TorusGeometry") c.rotation.x = Math.PI / 2; });
  const top = mesh(new THREE.CylinderGeometry(0.30, 0.30, 0.035, 20), mat("#17181c", 0.3), 0, 0.95, 0, false); g.add(top);
  const burner = mesh(new THREE.CylinderGeometry(0.20, 0.24, 0.16, 16), mat("#33373d", 0.6), 0, 0.08, 0); g.add(burner);
  const flame = mesh(new THREE.ConeGeometry(0.15, 0.26, 12), mat("#3f8fd2", 0.4, { emissive: 0x2a6fd2, emissiveIntensity: 1.4, transparent: true, opacity: 0.9 }), 0, 0.17, 0.30, false);
  flame.name = "flame"; g.add(flame);
  const tank = mesh(new THREE.CapsuleGeometry(0.14, 0.22, 6, 14), mat("#3f9e4d", 0.55), 0.55, 0.26, 0.15); g.add(tank);
  const hose = tube(0.018, mat("#22252a", 0.8)); limbBetween(hose, V3(0.48, 0.42, 0.15), V3(0.16, 0.14, 0.05)); g.add(hose);
  return g;
}
function sackProp(color = "#c8b088") {
  const g = new THREE.Group();
  const body = mesh(new THREE.SphereGeometry(0.30, 14, 12), mat(color, 0.95), 0, 0.26, 0);
  body.scale.set(1, 0.92, 0.82); g.add(body);
  g.add(mesh(new THREE.CylinderGeometry(0.13, 0.19, 0.16, 12), mat(color, 0.95), 0, 0.55, 0));
  const fill = mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.03, 12), mat("#2b2b2e", 0.9), 0, 0.625, 0, false); g.add(fill);
  return g;
}
function helmetProp(color = "#2e9e4f") {
  const g = new THREE.Group();
  const dome = mesh(new THREE.SphereGeometry(0.325, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.62), mat(color, 0.35), 0, 0.03, 0);
  dome.scale.set(0.98, 1, 1.05); g.add(dome);
  g.add(mesh(new THREE.BoxGeometry(0.34, 0.03, 0.20), mat(color, 0.4), 0, 0.10, 0.34, false));
  const stripe = mesh(new THREE.BoxGeometry(0.09, 0.02, 0.55), mat("#f6f2e8", 0.5), 0, 0.33, 0, false); g.add(stripe);
  return g;
}

export class Scene3d {
  root = new THREE.Group();
  hero: Person; pass: Person; elder: Person; woman: Person; man2: Person; kid: Person;
  all: Person[];
  motorA = motor("#2e9e4f"); motorB = motor("#c0392b"); carA = car("#e8b13c");
  cone1 = coneProp(); cone2 = coneProp(); sign = signProp();
  bucket = bucketProp(); bucket2 = bucketProp("#31517d");
  shovel = shovelProp(); tamper = tamperProp(); drum = drumStove();
  sack1 = sackProp(); sack2 = sackProp("#a8b8c8");
  phone1 = phone(); phone2 = phone(); money = moneyStack(9); jarP = jar(); bagP = bag("#2e9e4f");
  helmet = helmetProp(); helmet2 = helmetProp("#e8b13c");
  pothole: THREE.Group; patch: THREE.Mesh; pourStream: THREE.Mesh; glueBlob: THREE.Mesh;
  crackLines: THREE.Group; steam: THREE.Mesh[] = []; chunks: THREE.Mesh[] = [];
  sun: THREE.DirectionalLight;
  constructor() {
    this.sun = new THREE.DirectionalLight(0xfff2d8, 2.6);
    this.sun.position.set(7, 11, 6); this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    Object.assign(this.sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 2, far: 32 });
    this.sun.shadow.bias = -0.0004; this.sun.shadow.radius = 4;
    this.root.add(new THREE.HemisphereLight(0xbfe0f5, 0x8a7a56, 0.95), this.sun, this.sun.target);
    const sky = new THREE.Mesh(new THREE.SphereGeometry(90, 24, 14), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new THREE.Color(0x4a90d9) }, mid: { value: new THREE.Color(0x9ec9ec) }, bot: { value: new THREE.Color(0xe6f2f8) } },
      vertexShader: "varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
      fragmentShader: "uniform vec3 top; uniform vec3 mid; uniform vec3 bot; varying vec3 vP; void main(){ float h=normalize(vP).y; vec3 c=h>0.25?mix(mid,top,smoothstep(0.25,0.75,h)):mix(bot,mid,smoothstep(-0.05,0.25,h)); gl_FragColor=vec4(c,1.0); }",
    }));
    this.root.add(sky);
    this.buildSet();
    // tokoh: hero jaket ojol hijau motif garis, helm terpisah
    this.hero = new Person({ hair: "rambut", shirt: "#1f8a4c", accent: "#f6f2e8", cloth: "stripes", pants: "#2b2e33" });
    this.pass = new Person({ hair: "kerudung", hairColor: "#31517d", shirt: "#b84a6e", accent: "#ffffff", cloth: "dots", pants: "#31435c", scale: 0.94 });
    this.elder = new Person({ hair: "peci", shirt: "#7a5a34", accent: "#e8c98a", cloth: "batik", pants: "#4a4238", scale: 0.95, belly: 1.05, glasses: true });
    this.woman = new Person({ hair: "kerudung", hairColor: "#e87ab0", shirt: "#7d4a9e", accent: "#ffffff", cloth: "dots", pants: "#5a3a5e", scale: 0.93 });
    this.man2 = new Person({ hair: "topi", hairColor: "#c0392b", shirt: "#31517d", accent: "#f0c94a", cloth: "stripes", pants: "#3c3a34", scale: 0.98 });
    this.kid = new Person({ hair: "rambut", shirt: "#f0c94a", accent: "#c0392b", cloth: "stripes", pants: "#31517d", scale: 0.62 });
    this.all = [this.hero, this.pass, this.elder, this.woman, this.man2, this.kid];
    for (const p of this.all) this.root.add(p.group);
    this.root.add(this.motorA.group, this.motorB.group, this.carA.group, this.cone1, this.cone2, this.sign,
      this.bucket, this.bucket2, this.shovel, this.tamper, this.drum, this.sack1, this.sack2,
      this.phone1, this.phone2, this.money, this.jarP.group, this.bagP, this.helmet, this.helmet2);
    // lubang jalan: cekungan gelap + bibir retak + kerikil
    this.pothole = new THREE.Group();
    const pit = mesh(new THREE.CylinderGeometry(0.46, 0.34, 0.09, 22), mat("#242428", 0.98), 0, 0.012, 0, false, true);
    pit.scale.set(1.25, 1, 0.9); this.pothole.add(pit);
    const inner = mesh(new THREE.CylinderGeometry(0.34, 0.26, 0.05, 20), mat("#141416", 1), 0, 0.03, 0, false);
    inner.scale.set(1.25, 1, 0.9); this.pothole.add(inner);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2, r = 0.52 + ((i * 37) % 10) / 60;
      const rock = mesh(new THREE.IcosahedronGeometry(0.045 + ((i * 13) % 5) * 0.012, 0), mat(i % 2 ? "#4c4c50" : "#6a6a66", 0.95, { flatShading: true }),
        Math.cos(a) * r * 1.2, 0.035, Math.sin(a) * r * 0.88, false);
      this.pothole.add(rock);
      const crack = mesh(new THREE.BoxGeometry(0.30, 0.012, 0.028), mat("#1c1c1f", 1), Math.cos(a) * 0.72, 0.008, Math.sin(a) * 0.55, false);
      crack.rotation.y = -a; this.pothole.add(crack);
    }
    this.root.add(this.pothole);
    this.patch = mesh(new THREE.CylinderGeometry(0.50, 0.52, 0.055, 24), mat("#2e2e33", 0.92), 0, 0.028, 0, false, true);
    this.patch.scale.set(1.22, 1, 0.9); this.root.add(this.patch);
    this.glueBlob = mesh(new THREE.CylinderGeometry(0.40, 0.44, 0.03, 22), mat("#17181c", 0.25), 0, 0.045, 0, false);
    this.glueBlob.scale.set(1.2, 1, 0.9); this.root.add(this.glueBlob);
    this.pourStream = mesh(new THREE.CylinderGeometry(0.045, 0.065, 1, 10), mat("#17181c", 0.3), 0, -5, 0, false);
    this.root.add(this.pourStream);
    // retak layar handphone (garis putih di atas layar)
    this.crackLines = new THREE.Group();
    for (let i = 0; i < 6; i++) {
      const l = mesh(new THREE.BoxGeometry(0.008, 0.10 + (i % 3) * 0.04, 0.004), mat("#23262c", 0.4), 0, 0, 0.022, false);
      l.rotation.z = i * 1.05 + 0.35; l.position.x = Math.cos(i * 1.05 + 0.35) * 0.028; l.position.y = Math.sin(i * 1.05 + 0.35) * 0.028;
      this.crackLines.add(l);
    }
    this.root.add(this.crackLines);
    for (let i = 0; i < 8; i++) {
      const s = mesh(new THREE.SphereGeometry(0.09, 10, 8), mat("#eef4f8", 1, { transparent: true, opacity: 0.45 }), 0, -5, 0, false);
      this.steam.push(s); this.root.add(s);
      const ch = mesh(new THREE.IcosahedronGeometry(0.07, 0), mat("#333338", 0.95, { flatShading: true }), 0, -5, 0, false);
      this.chunks.push(ch); this.root.add(ch);
    }
  }
  private buildSet() {
    const g = new THREE.Group();
    // tanah rumput + jalan aspal diagonal (strip memanjang x, miring rotY)
    const grass = mesh(new THREE.PlaneGeometry(70, 46), matTex(canvasTex("rumput42", 256, 256, (c, w, h) => {
      c.fillStyle = "#6da34e"; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 2600; i++) { c.fillStyle = ["#5d9440", "#7db35c", "#8fae56", "#a8a86a"][(i * 7) % 4]; c.fillRect((i * 53) % w, (i * 97) % h, 3, 5); }
    }, 14, 10)), 0, -0.02, -6, false, true);
    grass.rotation.x = -Math.PI / 2; g.add(grass);
    const roadG = new THREE.Group(); roadG.rotation.y = 0.16; roadG.position.set(0, 0, 0.55);
    const road = mesh(new THREE.PlaneGeometry(46, 3.6), matTex(canvasTex("aspal42", 256, 256, (c, w, h) => {
      c.fillStyle = "#43464c"; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 3200; i++) { c.fillStyle = ["#3a3d43", "#4e5158", "#5a5d63", "#33363c"][(i * 11) % 4]; c.fillRect((i * 41) % w, (i * 83) % h, 2, 2); }
    }, 16, 2)), 0, 0, 0, false, true);
    road.rotation.x = -Math.PI / 2; roadG.add(road);
    for (let i = -8; i <= 8; i++) {
      const dash = mesh(new THREE.BoxGeometry(0.85, 0.012, 0.13), mat("#e8e2cc", 0.85), i * 1.7, 0.008, -0.55, false);
      roadG.add(dash);
    }
    for (const sz of [-1.72, 1.72]) {
      const edge = mesh(new THREE.BoxGeometry(46, 0.014, 0.11), mat("#ddd6c2", 0.85), 0, 0.008, sz, false);
      roadG.add(edge);
      const shoulder = mesh(new THREE.BoxGeometry(46, 0.05, 0.55), mat("#9a8a6e", 0.98), 0, -0.015, sz * 1.18, false, true);
      roadG.add(shoulder);
    }
    g.add(roadG);
    // rumah lapis belakang + samping (sisi terlihat), pohon beda z/tinggi, bukit
    const houses: [number, number, number, string, string, number][] = [
      [-4.6, -5.2, 0.35, "#e8dcc2", "#a84a38", 1], [-1.4, -6.4, 0.12, "#dcc8a8", "#8c5a34", 1.12],
      [2.2, -5.6, -0.18, "#e2e6da", "#a84a38", 0.95], [5.4, -6.8, -0.35, "#e8d4b8", "#7a4a3a", 1.08],
      [-7.6, -3.4, 0.7, "#d8e0d2", "#96503c", 0.9], [8.0, -3.8, -0.7, "#eadfc6", "#a84a38", 0.92],
    ];
    for (const [x, z, ry, wall, roof, s] of houses) {
      const h = house(2.5, 1.9, 2.4, wall, roof); h.position.set(x, 0, z); h.rotation.y = ry; h.scale.setScalar(s); g.add(h);
    }
    const trees: [number, number, number][] = [[-3.4, -4.8, 0.92], [4.1, -5.0, 0.85], [-6.4, -6.2, 1.1], [7.0, -6.4, 1.0], [0.6, -9.2, 1.2], [-4.2, 2.4, 0.45], [4.6, 2.6, 0.42]];
    for (const [x, z, s] of trees) { const t = tree(s, 30); t.position.set(x, 0, z); g.add(t); }
    for (const [x, z, s] of [[-2.3, -2.5, 1], [2.6, -2.6, 1.15], [-2.7, 2.3, 0.55], [3.0, 2.35, 0.6], [-4.9, -2.2, 1.2], [5.1, -2.4, 1]] as [number, number, number][]) {
      const b = bush(s); b.position.set(x, 0, z); g.add(b);
    }
    for (const [x, z, s, c] of [[-9, -17, 9, "#7fa8c8"], [2, -20, 12, "#8fb4d2"], [12, -16, 8, "#759fc4"]] as [number, number, number, string][]) {
      const hill = mesh(new THREE.SphereGeometry(s, 20, 12), mat(c, 1), x, -s * 0.72, z, false);
      hill.scale.y = 0.55; g.add(hill);
    }
    // pagar bambu + tiang listrik + warung kecil samping
    for (let i = 0; i < 12; i++) {
      const post = mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.95, 8), mat("#b89a62", 0.95), -4.4 + i * 0.42, 0.47, -2.85 + Math.sin(i) * 0.03);
      g.add(post);
    }
    for (const y of [0.45, 0.82]) {
      const rail = mesh(new THREE.CylinderGeometry(0.028, 0.028, 4.9, 8), mat("#a8895a", 0.95), -2.1, y, -2.85);
      rail.rotation.z = Math.PI / 2; g.add(rail);
    }
    const pole = mesh(new THREE.CylinderGeometry(0.07, 0.09, 5.2, 10), mat("#6a625a", 0.9), 4.7, 2.6, -3.1); g.add(pole);
    const cross = mesh(new THREE.BoxGeometry(1.3, 0.08, 0.08), mat("#6a625a", 0.9), 4.7, 4.85, -3.1); g.add(cross);
    // awan gumpalan
    for (const [x, y, z, s] of [[-6, 7.5, -14, 1.4], [4, 8.6, -16, 1.8], [0, 9.4, -19, 2.2]] as [number, number, number, number][]) {
      const cl = new THREE.Group();
      for (let i = 0; i < 5; i++) {
        const b = mesh(new THREE.SphereGeometry(0.7 + (i % 3) * 0.3, 12, 10), mat("#f4f9fc", 1), (i - 2) * 0.75, (i % 2) * 0.25, 0, false);
        b.scale.y = 0.62; cl.add(b);
      }
      cl.position.set(x, y, z); cl.scale.setScalar(s); g.add(cl);
    }
    this.root.add(g);
  }
  private hideAll() {
    for (const p of this.all) p.group.visible = false;
    for (const o of [this.motorA.group, this.motorB.group, this.carA.group, this.cone1, this.cone2, this.sign,
      this.bucket, this.bucket2, this.shovel, this.tamper, this.drum, this.sack1, this.sack2,
      this.phone1, this.phone2, this.money, this.jarP.group, this.bagP, this.helmet, this.helmet2,
      this.pothole, this.patch, this.glueBlob, this.pourStream, this.crackLines]) o.visible = false;
    for (const s of this.steam) s.visible = false;
    for (const c of this.chunks) c.visible = false;
  }
  private show(...ps: Person[]) { for (const p of ps) p.group.visible = true; }
  private attach(obj: THREE.Object3D, person: Person, side: "L" | "R", rx = 0, ry = 0, rz = 0, dy = 0) {
    obj.visible = true; person.group.updateMatrixWorld(true);
    (side === "R" ? person.handRObj : person.handLObj).getWorldPosition(obj.position);
    obj.position.y += dy; obj.rotation.set(rx, person.group.rotation.y + ry, rz);
  }
  private helmetOn(person: Person, helm: THREE.Group = this.helmet) {
    helm.visible = true; person.group.updateMatrixWorld(true);
    person.head.getWorldPosition(helm.position); helm.position.y += 0.16; helm.scale.setScalar(0.94);
    helm.rotation.set(person.head.rotation.x, person.group.rotation.y + person.head.rotation.y, 0);
  }
  private walk(person: Person, u: number, a: number, b: number, fx: number, fz: number, tx: number, tz: number, rotY: number, extra: Pose = {}) {
    this.show(person);
    const t = seg(u, a, b);
    const x = lerp(fx, tx, t), z = lerp(fz, tz, t);
    const phase = t * Math.hypot(tx - fx, tz - fz) * 8.5;
    const base: Pose = { x, z, rotY, expr: "serius", ...extra };
    const amp = Math.min(1, Math.sin(Math.PI * Math.max(0.015, Math.min(0.985, t))) * 2.4);
    person.pose(person.walkPose(base, phase, amp));
  }
  private ride(person: Person, motorG: THREE.Group, x: number, z: number, rotY: number, expr: Pose["expr"] = "serius", lean = 0.12, y = 0) {
    this.show(person); motorG.visible = true;
    motorG.position.set(x, y, z); motorG.rotation.set(0, rotY, 0);
    const back = 0.18;
    person.pose({
      x: x - Math.sin(rotY) * 0 - Math.cos(rotY) * 0 + Math.sin(rotY + Math.PI / 2) * -back * 0 - Math.sin(rotY) * back * 0,
      z, y: y + 0.52, rotY: rotY + Math.PI / 2, lean, expr, sit: 1,
      legL: [-1.15, 1.55], legR: [-1.15, 1.55],
      handLTarget: [0.30, 0.78, 0.42], handRTarget: [-0.30, 0.78, 0.42],
    });
    // geser tokoh ke jok (belakang dari arah hadap motor)
    person.group.position.x = x - Math.cos(rotY) * back;
    person.group.position.z = z + Math.sin(rotY) * back;
  }
  private kneel(person: Person, x: number, z: number, rotY: number, expr: Pose["expr"], armR: [number, number, number], armL: [number, number, number] = [-0.5, 0.3, 0.4], lean = 0.38) {
    // BERLUTUT BETULAN: lutut kiri menapak tanah (paha tegak, betis ke belakang
    // rata tanah), kaki kanan telapak rata di depan (paha mendatar, betis tegak).
    this.show(person);
    person.pose({ x, z, y: -0.30, rotY, lean, expr, headPitch: 0.38, legL: [0, 1.52], legR: [-1.45, 1.45], armL, armR });
  }
  // Pose padatkan: berdiri di barat lubang menghadap lubang, dua tangan
  // MENGGENGGAM palang tamper yang menekan tambalan (tamp 0=menekan, 1=terangkat).
  private tampPose(H: Person, hx: number, hz: number, tx: number, tz: number, tamp: number) {
    this.show(H);
    const lift = tamp * 0.18;
    H.pose({ x: hx, z: hz, rotY: 1.35, lean: 0.34 + tamp * 0.08, expr: "serius", headPitch: 0.4,
      legL: [-0.2, 0.24], legR: [0.16, 0.02],
      handRTarget: [0.02, 0.98 + lift, 0.50], handLTarget: [0.26, 0.98 + lift, 0.44] });
    this.tamper.visible = true;
    this.tamper.position.set(tx, lift - 0.02, tz);
    this.tamper.rotation.set(0, Math.PI / 2, 0);
    this.tamper.scale.setScalar(1);
  }
  // Pose tuang: berlutut di barat lubang, dua tangan memegang ember miring
  // di atas lubang, aliran aspal masuk lubang.
  private pourPose(H: Person, u: number, tilt: number, holeX: number, holeZ: number) {
    this.show(H);
    H.pose({ x: -0.42, z: 0.55, y: -0.30, rotY: 1.35, lean: 0.42, expr: "serius", headPitch: 0.4,
      legL: [0, 1.52], legR: [-1.45, 1.45],
      handRTarget: [0.10, 1.04, 0.56], handLTarget: [0.06, 0.82, 0.34] });
    this.bucket.visible = true;
    this.bucket.position.set(holeX - 0.36, 0.52, holeZ);
    this.bucket.rotation.set(0, 0, -tilt);
    if (tilt > 0.35) {
      this.pourStream.visible = true;
      this.pourStream.position.set(holeX - 0.04, 0.38, holeZ);
      this.pourStream.scale.set(1.15, 0.62, 1.15);
      this.pourStream.rotation.z = 0.10;
      this.steamAt(holeX, 0.12, holeZ, u, 4);
    }
  }
  private steamAt(x: number, y: number, z: number, u: number, n = 6) {
    for (let i = 0; i < n; i++) {
      const s = this.steam[i]; const ph = (u * 1.6 + i / n) % 1;
      s.visible = true;
      s.position.set(x + Math.sin(i * 2.4 + ph * 5) * 0.09, y + ph * 0.75, z + Math.cos(i * 1.7) * 0.06);
      const sc = 0.55 + ph * 1.5; s.scale.set(sc, sc * 0.8, sc);
      (s.material as THREE.MeshStandardMaterial).opacity = 0.42 * (1 - ph);
    }
  }
  private snapList: THREE.Object3D[] | null = null;
  private snapshot() {
    if (!this.snapList) { this.snapList = []; this.root.traverse((o) => this.snapList!.push(o)); }
    return this.snapList.map((o) => ({ o, p: o.position.clone(), q: o.quaternion.clone(), s: o.scale.clone(), v: o.visible }));
  }
  private slideSet: Set<THREE.Object3D> | null = null;
  update(frame: number, cam: THREE.PerspectiveCamera) {
    // JEMBATAN antar-beat 15 frame (B-7..B+7): pose/posisi/kamera diinterpolasi
    // easeInOut dari beat lama ke beat baru — nol teleport/pop/kamera lompat.
    let B = -1;
    for (let i = 1; i < BEAT_START.length; i++) if (Math.abs(frame - BEAT_START[i]) <= 7) B = i;
    if (B < 0) {
      const { beat, u, lf } = beatLocal(frame);
      const c = this.updateBeat(frame, beat, u, lf);
      this.applyCam(cam, c); return;
    }
    const startPrev = BEAT_START[B - 1], startCurr = BEAT_START[B];
    const uPrev = (frame - startPrev) / Math.max(1, BEAT_FRAMES[B - 1] - 1);
    const uCurr = (frame - startCurr) / Math.max(1, BEAT_FRAMES[B] - 1);
    const cA = this.updateBeat(frame, B, uPrev, frame - startPrev);
    const A = this.snapshot();
    const cB = this.updateBeat(frame, B + 1, uCurr, frame - startCurr);
    const Bs = this.snapshot();
    const heroA = A[this.snapList!.indexOf(this.hero.group)], heroB = Bs[this.snapList!.indexOf(this.hero.group)];
    const disp = heroA.p.distanceTo(heroB.p);
    const half = disp > 1.5 ? 2 : 7; // lompatan adegan besar: morph cepat, bukan meluncur jauh
    const w = ease(Math.max(0, Math.min(1, (frame - (startCurr - half)) / (2 * half))));
    if (!this.slideSet) this.slideSet = new Set([...this.all.map((p) => p.group), this.motorA.group, this.motorB.group, this.carA.group]);
    for (let i = 0; i < A.length; i++) {
      const a = A[i], b = Bs[i], o = a.o;
      if (!a.v && !b.v) { o.visible = false; continue; }
      o.visible = true;
      const slide = this.slideSet.has(o);
      let pa = a.p, pb = b.p, sa = a.s, sb = b.s;
      const helm = o === this.helmet || o === this.helmet2;
      if (!a.v) { // muncul: tokoh/kendaraan masuk dari samping, prop membesar, helm turun ke kepala
        if (slide) { pa = b.p.clone(); pa.x += (b.p.x >= 0 ? 2.1 : -2.1); }
        else if (o === this.helmet) { pa = b.p.clone(); pa.y += 0.55; sa = b.s.clone().multiplyScalar(0.55); }
        else { pa = b.p; sa = b.s.clone().multiplyScalar(0.01); }
      }
      if (!b.v) {
        if (slide) { pb = a.p.clone(); pb.x += (a.p.x >= 0 ? 2.1 : -2.1); }
        else if (helm) { pb = a.p; sb = a.s.clone().multiplyScalar(0.01); }
        else { pb = a.p; sb = a.s.clone().multiplyScalar(0.01); }
      }
      o.position.lerpVectors(pa, pb, w);
      o.quaternion.slerpQuaternions(a.q, b.q, w);
      o.scale.set(lerp(sa.x, sb.x, w), lerp(sa.y, sb.y, w), lerp(sa.z, sb.z, w));
    }
    const c = { side: lerp(cA.side, cB.side, w), dist: lerp(cA.dist, cB.dist, w), camY: lerp(cA.camY, cB.camY, w),
      lookX: lerp(cA.lookX, cB.lookX, w), lookY: lerp(cA.lookY, cB.lookY, w), lookZ: lerp(cA.lookZ, cB.lookZ, w), drift: lerp(cA.drift, cB.drift, w) };
    this.applyCam(cam, c);
  }
  private applyCam(cam: THREE.PerspectiveCamera, c: { side: number; dist: number; camY: number; lookX: number; lookY: number; lookZ: number; drift: number }) {
    cam.position.set(c.lookX + c.side + c.drift, c.camY + 0.25, c.lookZ + c.dist + 0.85);
    cam.lookAt(c.lookX, c.lookY, c.lookZ);
    cam.fov = 46; cam.updateProjectionMatrix();
  }
  private updateBeat(frame: number, beat: number, u: number, lf: number) {
    this.hideAll();
    const blink = (frame % 78) < 4 ? 1 : 0;
    const mouth = 0.25 + 0.3 * Math.abs(Math.sin(frame * 0.55));
    // kamera: side = offset menyamping 3/4, dist = jarak, look tetap dekat tengah
    let side = 1.55, dist = 4.35, camY = 1.95, lookX = 0, lookY = 0.88, lookZ = 0;
    const H = this.hero;
    const holeX = 0.42, holeZ = 0.55;
    const hole = (patchT = 0, glueT = 0) => {
      this.pothole.visible = patchT < 0.98; this.pothole.position.set(holeX, 0.01, holeZ); this.pothole.scale.set(0.72, 0.72 * Math.max(0.06, 1 - patchT * 1.15), 0.72);
      if (glueT > 0) { this.glueBlob.visible = true; this.glueBlob.position.set(holeX, 0.045, holeZ); this.glueBlob.scale.set(0.86 * glueT, 1, 0.65 * glueT); }
      if (patchT > 0) { this.patch.visible = true; this.patch.position.set(holeX, 0.028, holeZ); this.patch.scale.set(0.88 * patchT, 1, 0.65 * patchT); }
    };
    switch (beat) {
      case 1: { // HOOK: berhenti, turun, angkat ember ke lubang (kata: menambal)
        hole(); this.motorA.group.visible = true;
        const rx = lerp(-2.5, -0.95, seg(u, 0, 0.38));
        this.ride(H, this.motorA.group, rx, 0.95, 0, "serius"); this.helmetOn(H);
        if (u > 0.38) {
          const t = seg(u, 0.38, 0.62);
          H.pose({ x: lerp(-0.95, -0.45, t), z: 0.95, y: lerp(0.52, 0, t), rotY: lerp(Math.PI / 2, 0.5, t), expr: "serius", sit: 1 - t, legL: [-1.15 + t * 1.1, 1.55 - t * 1.4], legR: [-1.15 + t * 1.1, 1.55 - t * 1.4], armR: [-0.4, 0.3, 0.4], armL: [-0.4, 0.3, 0.4] });
          this.helmetOn(H);
        }
        if (u > 0.62) {
          this.walk(H, u, 0.62, 0.92, -0.45, 0.95, -0.28, 0.72, 1.05, { expr: "serius", armR: [-0.75, 0.25, 0.25] });
          this.helmetOn(H); this.attach(this.bucket, H, "R", 0, 0, 0, -0.38);
          this.bucket.scale.setScalar(0.01 + 0.99 * seg(u, 0.62, 0.78));
        }
        side = 1.7; dist = 4.5; lookX = rx * 0.92; break;
      }
      case 2: { // perkenalkan: berdiri samping motor, lepas helm, senyum ke kamera
        this.motorA.group.visible = true; this.motorA.group.position.set(-0.85, 0, 0.55); this.motorA.group.rotation.y = 0.25;
        this.show(H);
        const lift = seg(u, 0.25, 0.6);
        H.pose({ x: 0.28, z: 0.35, rotY: 0.28, expr: u > 0.6 ? "senyum" : "serius", blink, mouth,
          armL: [-0.3 - lift * 0.55, 0.35, 0.3 + lift * 0.35], armR: [-0.3 - lift * 0.85, 0.35, 0.3 + lift * 0.45], headPitch: -lift * 0.15 });
        this.helmet.visible = true;
        H.group.updateMatrixWorld(true);
        const hp = V3(); H.head.getWorldPosition(hp);
        this.helmet.position.set(hp.x + lift * 0.42, hp.y + 0.16 - lift * 0.88, hp.z + lift * 0.22); this.helmet.scale.setScalar(0.94);
        this.helmet.rotation.set(lift * 0.4, 0.28, lift * 0.3);
        if (lift > 0.4) { // helm mendarat ke tangan berfase, nempel tangan di akhir
          const hp2 = V3(); H.handRObj.getWorldPosition(hp2); hp2.y -= 0.05;
          this.helmet.position.lerp(hp2, seg(u, 0.42, 0.72));
        }
        side = -1.5; dist = 4.0; break;
      }
      case 3: { // narik penumpang keliling: motor jalan + penumpang, latar paralaks
        const x = lerp(-1.55, 1.15, seg(u, 0.05, 0.95));
        this.ride(H, this.motorA.group, x, 0.85, 0, "senyum"); this.helmetOn(H);
        this.show(this.pass);
        this.pass.pose({ x: x - 0.62, z: 0.85, y: 0.52, rotY: Math.PI / 2, expr: "senyum", sit: 1, legL: [-1.15, 1.55], legR: [-1.15, 1.55], handLTarget: [0.24, 0.72, 0.30], handRTarget: [-0.24, 0.72, 0.30] });
        this.helmetOn(this.pass, this.helmet2);
        side = 1.3; dist = 4.95; lookX = x * 0.88 - 0.18; break;
      }
      case 4: { // menghantam lubang -> terjatuh (fase: jalan, hantam, jatuh)
        hole();
        const t = seg(u, 0.05, 0.55);
        const x = lerp(-1.05, holeX - 0.55, t);
        const fall = seg(u, 0.55, 0.8);
        this.motorA.group.visible = true;
        this.motorA.group.position.set(x + fall * 0.35, fall * 0.02, 0.72);
        this.motorA.group.rotation.set(fall * 1.25, 0.1 * fall, fall * 0.15);
        this.show(H);
        if (fall < 0.05) { this.ride(H, this.motorA.group, x, 0.72, 0, u > 0.4 ? "kaget" : "serius"); this.motorA.group.rotation.set(0, 0, 0); }
        else {
          H.pose({ x: x + fall * 0.10, z: 0.95 + fall * 0.35, y: lerp(0.52, -0.30, fall), rotY: Math.PI / 2, roll: fall * 0.38, lean: fall * 0.4,
            expr: "kaget", mouth: 0.9, legL: [lerp(-1.15, 0, fall), lerp(1.55, 1.52, fall)], legR: [lerp(-1.15, -0.9, fall), lerp(1.55, 1.2, fall)],
            armL: [-0.4 - fall * 1.8, 0.3 + fall * 0.4, 0.4 - fall * 0.1], armR: [-0.4 - fall * 1.0, 0.3 + fall * 0.6, 0.4 + fall * 0.1] });
        }
        this.helmetOn(H);
        side = -1.6; dist = 4.5; lookX = -0.15; break;
      }
      case 5: { // handphone retak: bangun, pungut, lihat layar retak (CU)
        hole(); this.motorA.group.visible = true;
        this.motorA.group.position.set(0.95, 0.02, 0.35); this.motorA.group.rotation.set(1.25, 0.1, 0.15); this.motorA.group.scale.setScalar(0.88);
        const rise = seg(u, 0.1, 0.45);
        this.show(H);
        H.pose({ x: 0.02, z: 0.75, y: lerp(-0.30, 0, rise), rotY: 0.45, roll: (1 - rise) * 0.22, lean: 0.38 - rise * 0.2,
          expr: "sedih", headPitch: 0.35, legL: [lerp(0, -0.05, rise), lerp(1.52, 0.08, rise)], legR: [lerp(-1.45, 0.05, rise), lerp(1.45, 0.08, rise)],
          armR: [-0.9, 0.25, 0.55], armL: [-0.4, 0.3, 0.4] });
        this.helmetOn(H);
        this.attach(this.phone1, H, "R", -0.5, 0, 0, 0.05); this.phone1.scale.setScalar(1.35);
        this.crackLines.visible = u > 0.45; this.crackLines.scale.setScalar(1.35 * (0.2 + 0.8 * seg(u, 0.45, 0.65)));
        this.crackLines.position.copy(this.phone1.position); this.crackLines.rotation.copy(this.phone1.rotation);
        side = 1.15; dist = 3.65; camY = 1.75; lookY = 0.95; lookX = -0.12; break;
      }
      case 6: { // aplikasi tak bisa dipakai: ketuk layar, geleng, order berhenti
        this.motorA.group.visible = true; this.motorA.group.position.set(-1.05, 0, 0.5); this.motorA.group.rotation.y = 0.2;
        this.show(H);
        const tap = Math.abs(Math.sin(u * Math.PI * 6)) * pulse(u, 0.15, 0.65);
        H.pose({ x: 0.25, z: 0.4, rotY: 0.3, expr: u > 0.65 ? "sedih" : "serius", headPitch: 0.42, headYaw: u > 0.65 ? Math.sin((u - 0.65) * 22) * 0.22 : 0,
          handLTarget: [0.10, 1.02, 0.34], handRTarget: [-0.10, 1.06 + tap * 0.05, 0.36] });
        this.attach(this.phone1, H, "L", -0.55, 0, 0, 0.04);
        this.crackLines.visible = true; this.crackLines.position.copy(this.phone1.position); this.crackLines.rotation.copy(this.phone1.rotation);
        side = -1.25; dist = 3.6; lookY = 0.95; break;
      }
      case 7: { // kesal tapi bukan mengeluh: remas tangan, tatap lubang, bangkit tekad
        hole();
        this.show(H);
        const stand = seg(u, 0.45, 0.75);
        H.pose({ x: -0.5, z: 0.68, y: lerp(-0.30, 0, stand), rotY: 1.25, lean: lerp(0.42, 0.08, stand), expr: u > 0.75 ? "serius" : "sedih",
          headPitch: lerp(0.42, 0.05, stand), legL: [lerp(0, -0.05, stand), lerp(1.52, 0.08, stand)], legR: [lerp(-1.45, 0.05, stand), lerp(1.45, 0.08, stand)],
          armL: [-0.7, 0.25, 0.7], armR: [-1.0, 0.2, 0.55] });
        side = 1.6; dist = 4.1; break;
      }
      case 8: { // jangan sampai orang lain jatuh: tunjuk lubang, motor lain lewat selamat
        hole();
        this.show(H);
        H.pose({ x: -0.55, z: 0.75, rotY: 0.95, lean: 0.18, expr: "serius", headPitch: 0.25,
          armR: [-1.25, 0.15, 0.08], armL: [-0.3, 0.3, 0.4], legL: [-0.12, 0.1], legR: [0.14, 0.12] });
        const mx = lerp(-3.2, 3.2, seg(u, 0.35, 0.98));
        this.ride(this.man2, this.motorB.group, mx, 1.55, 0, "senyum"); this.helmetOn(this.man2, this.helmet2);
        side = -1.7; dist = 4.55; break;
      }
      case 9: { // belajar dari video: duduk teras, scroll handphone, angguk
        this.show(H);
        H.pose({ x: -0.15, z: 0.2, y: 0.20, rotY: 0.35, sit: 1, legL: [-1.35, 1.35], legR: [-1.35, 1.35], expr: u > 0.6 ? "lega" : "serius", headPitch: 0.4 - seg(u, 0.6, 0.85) * 0.25,
          handLTarget: [0.12, 0.92, 0.36], handRTarget: [-0.12, 0.96, 0.38] });
        this.attach(this.phone1, H, "L", -0.55, 0, 0, 0.04);
        const bench = this.sack2; bench.visible = true; bench.position.set(-0.15, -0.05, 0.05); bench.scale.set(1.5, 0.75, 1.1);
        this.bucket.visible = true; this.bucket.position.set(0.75, 0, 0.45);
        this.shovel.visible = true; this.shovel.position.set(1.0, 0.62, 0.3); this.shovel.rotation.z = 0.35;
        side = 1.35; dist = 3.7; lookY = 0.82; break;
      }
      case 10: { // dua hari pelajari bahan: aduk drum, cium/lihat aspal, catat
        this.drum.visible = true; this.drum.position.set(0.55, 0, 0.1);
        this.steamAt(0.55, 1.0, 0.1, u, 5);
        this.show(H);
        const stir = Math.sin(u * Math.PI * 5) * pulse(u, 0.1, 0.75);
        H.pose({ x: -0.42, z: 0.5, rotY: 1.1, lean: 0.3, expr: "serius", headPitch: 0.35,
          handRTarget: [0.30 + stir * 0.05, 1.04, 0.22 + stir * 0.04], armL: [-0.7, 0.3, 0.6], legL: [-0.2, 0.24], legR: [0.16, 0.02] });
        this.shovel.visible = true;
        this.shovel.position.set(0.10 + stir * 0.05, 0.78, 0.28 + stir * 0.04);
        this.shovel.rotation.set(0.15, 0, 0.68);
        this.sack1.visible = true; this.sack1.position.set(-0.95, 0, 0.75);
        side = -1.6; dist = 4.2; break;
      }
      case 11: { // beli bahan sendiri: serahkan uang, terima karung+ember
        this.show(H, this.woman);
        const give = seg(u, 0.3, 0.6);
        H.pose({ x: -0.55, z: 0.45, rotY: 1.15, expr: "serius", armR: [-1.15 * give - 0.25, 0.2, 0.25], armL: [-0.5, 0.3, 0.5] });
        this.woman.pose({ x: 0.62, z: 0.35, rotY: -1.15, expr: "senyum", armL: [-1.1 * give - 0.25, 0.2, 0.25], armR: [-0.4, 0.3, 0.5] });
        this.money.visible = true;
        H.group.updateMatrixWorld(true); this.woman.group.updateMatrixWorld(true);
        const a = V3(), b = V3(); H.handRObj.getWorldPosition(a); this.woman.handLObj.getWorldPosition(b);
        this.money.position.lerpVectors(a, b, seg(u, 0.45, 0.75)); this.money.position.y += 0.03;
        this.sack1.visible = true; this.sack1.position.set(0.95, 0, 0.85);
        this.bucket2.visible = true; this.bucket2.position.set(0.55, 0, 0.95);
        this.sack2.visible = true; this.sack2.position.set(1.15, 0, 0.35); this.sack2.scale.set(1, 1, 1);
        side = 1.55; dist = 4.15; break;
      }
      case 12: { // lima ratus ribu: hitung uang di meja, tumpukan menyusut ke karung bahan
        this.show(H);
        H.pose({ x: -0.3, z: 0.35, rotY: 0.4, lean: 0.28, expr: "serius", headPitch: 0.42,
          armR: [-0.95 + Math.sin(u * Math.PI * 6) * 0.18 * pulse(u, 0.1, 0.8), 0.2, 0.4], armL: [-0.85, 0.25, 0.45] });
        this.money.visible = true; this.money.position.set(0.28, 0.78, 0.62); this.money.scale.setScalar(1.6 - seg(u, 0.2, 0.85) * 0.7);
        const table = this.sack2; table.visible = true; table.position.set(0.28, 0.18, 0.62); table.scale.set(1.7, 1.15, 1.2);
        this.sack1.visible = true; this.sack1.position.set(0.95, 0, 0.25);
        this.bucket.visible = true; this.bucket.position.set(-0.95, 0, 0.8);
        side = -1.3; dist = 3.65; lookY = 0.85; break;
      }
      case 13: { // delapan puluh ribu sehari: terima uang penumpang, lihat receh
        const x = lerp(-1.2, -0.55, seg(u, 0, 0.4));
        this.ride(H, this.motorA.group, x, 0.8, 0, "serius"); this.helmetOn(H);
        this.show(this.pass);
        const off = seg(u, 0.4, 0.65);
        this.pass.pose({ x: x - 0.62 + off * 0.15, z: 0.8 + off * 0.55, y: lerp(0.52, 0, off), rotY: lerp(Math.PI / 2, -0.6, off),
          expr: "senyum", sit: 1 - off, legL: [-1.15 + off * 1.1, 1.55 - off * 1.45], legR: [-1.15 + off * 1.1, 1.55 - off * 1.45],
          armR: [-0.4 - seg(u, 0.65, 0.85) * 0.8, 0.25, 0.3], armL: [-0.4, 0.3, 0.4] });
        this.helmetOn(this.pass, this.helmet2);
        if (u > 0.65) { this.money.visible = true; this.attach(this.money, this.pass, "R", 0, 0, 0, 0.02); this.money.scale.setScalar(0.8 * (0.15 + 0.85 * seg(u, 0.65, 0.8))); }
        side = 1.6; dist = 4.55; lookX = x * 0.85; break;
      }
      case 14: { // sisihkan uang: masukkan ke toples, toples makin penuh
        this.show(H);
        H.pose({ x: -0.42, z: 0.4, rotY: 0.55, lean: 0.22, expr: "serius", headPitch: 0.38,
          armR: [-1.0 + Math.sin(u * Math.PI * 4) * 0.22 * pulse(u, 0.1, 0.85), 0.2, 0.35], armL: [-0.7, 0.3, 0.5] });
        this.jarP.group.visible = true; this.jarP.group.position.set(0.32, 0.52, 0.62);
        this.jarP.fill.scale.y = 0.35 + seg(u, 0.15, 0.9) * 0.65; this.jarP.fill.position.y = 0.20 * this.jarP.fill.scale.y + 0.02;
        const table = this.sack2; table.visible = true; table.position.set(0.32, 0.05, 0.62); table.scale.set(1.5, 0.85, 1.1);
        this.money.visible = u < 0.85; this.money.scale.setScalar(0.9);
        if (this.money.visible) this.attach(this.money, H, "R", 0, 0, 0, 0.02);
        this.drum.visible = true; this.drum.position.set(1.05, 0, -0.15); this.drum.scale.setScalar(0.85);
        side = -1.45; dist = 3.8; lookY = 0.85; break;
      }
      case 15: { // aspal bekas terkelupas: berlutut, pungut serpihan satu-satu masuk karung
        hole();
        this.show(H);
        const cyc = (u * 3) % 1;
        const toSack = seg(cyc, 0.35, 0.65), back = seg(cyc, 0.8, 1);
        const k = toSack * (1 - back);
        H.pose({ x: -0.42, z: 0.92, y: -0.30, rotY: lerp(1.25, 0.55, k), lean: 0.44, expr: "serius", headPitch: 0.42,
          legL: [0, 1.52], legR: [-1.45, 1.45],
          handRTarget: [lerp(0.05, 0.42, k), lerp(0.74, 1.08, seg(cyc, 0.15, 0.65) * (1 - back)), lerp(0.55, 0.02, k)],
          armL: [-0.75, 0.3, 0.55] });
        this.sack1.visible = true; this.sack1.position.set(-0.76, 0, 1.24); this.sack1.scale.setScalar(0.9);
        for (let i = 0; i < 5; i++) {
          const ch = this.chunks[i]; ch.visible = true;
          if (i === 0 && cyc > 0.15 && cyc < 0.72) {
            H.group.updateMatrixWorld(true);
            H.handRObj.getWorldPosition(ch.position); ch.position.y -= 0.05;
          } else if (i < 2) { ch.position.set(-0.76 + (i - 0.5) * 0.12, 0.55, 1.24); }
          else { ch.position.set(0.30 + (i - 3) * 0.16, 0.06, 0.70 + (i % 2) * 0.14); }
          ch.rotation.set(i * 1.3, i * 2.1, 0); ch.scale.setScalar(1.25);
        }
        side = 1.65; dist = 4.4; lookY = 0.75; lookX = -0.22; break;
      }
      case 16: { // cairkan 2-3 jam: drum menyala, aduk, uap, matahari bergeser (cahaya menghangat)
        this.drum.visible = true; this.drum.position.set(0.45, 0, 0.15); this.drum.scale.setScalar(1.1);
        this.steamAt(0.45, 1.08, 0.15, u, 7);
        const flame = this.drum.getObjectByName("flame"); if (flame) flame.scale.set(1, 0.85 + Math.sin(frame * 0.7) * 0.25, 1);
        this.show(H);
        const stir = Math.sin(u * Math.PI * 7);
        H.pose({ x: -0.48, z: 0.55, rotY: 1.1, lean: 0.32, expr: "serius", headPitch: 0.35,
          handRTarget: [0.30 + stir * 0.05, 1.06, 0.24 + stir * 0.04], armL: [-0.75, 0.3, 0.55], legL: [-0.2, 0.24], legR: [0.16, 0.02] });
        this.shovel.visible = true;
        this.shovel.position.set(0.08 + stir * 0.05, 0.84, 0.32 + stir * 0.04);
        this.shovel.rotation.set(0.15, 0, 0.68);
        this.bucket.visible = true; this.bucket.position.set(-1.0, 0, 0.95);
        this.sun.position.set(lerp(7, 2, u), lerp(11, 8, u), 6);
        side = -1.65; dist = 4.3; break;
      }
      case 17: { // tandai+foto lubang sambil narik: berhenti sebentar, foto handphone
        hole();
        this.motorA.group.visible = true; this.motorA.group.position.set(-1.18, 0, 0.78); this.motorA.group.rotation.y = 0.15;
        this.show(H);
        const aim = seg(u, 0.25, 0.55);
        H.pose({ x: -0.38, z: 0.95, rotY: 1.2, lean: 0.12 + aim * 0.22, expr: "serius", headPitch: 0.2 + aim * 0.25,
          legL: [-0.2, 0.24], legR: [0.16, 0.02],
          handLTarget: [0.16, 1.02, 0.30 + aim * 0.16], handRTarget: [-0.02, 1.02, 0.30 + aim * 0.16] });
        this.helmetOn(H);
        this.attach(this.phone1, H, "L", -0.55, 0, 0, 0.03); this.phone1.scale.setScalar(1.3);
        this.cone1.visible = true; this.cone1.position.set(-0.18, 0, 0.28);
        this.cone1.scale.setScalar(0.15 + 0.85 * seg(u, 0.1, 0.35));
        side = 1.5; dist = 4.0; lookX = -0.12; break;
      }
      case 18: { // kembali bawa peralatan: motor datang bawa ember+sekop+kerucut
        hole();
        const x = lerp(-2.25, -0.85, seg(u, 0.05, 0.75));
        this.ride(H, this.motorA.group, x, 1.15, 0, "serius"); this.helmetOn(H);
        this.bucket.visible = true; this.bucket.position.set(x - 0.72, 0.62, 1.15);
        this.shovel.visible = true; this.shovel.position.set(x - 0.55, 0.95, 0.88); this.shovel.rotation.z = 1.25;
        this.cone1.visible = true; this.cone1.position.set(x + 0.15, 0.55, 1.42); this.cone1.scale.setScalar(0.85);
        if (u > 0.75) { const t = seg(u, 0.75, 1); H.pose({ x: lerp(-1.03, -0.7, t), z: 1.15, y: lerp(0.52, 0.1, t), rotY: Math.PI / 2, expr: "serius", sit: 1 - t * 0.8, legL: [-1.15 + t, 1.55 - t * 1.3], legR: [-1.15 + t, 1.55 - t * 1.3], armR: [-0.5, 0.3, 0.4], armL: [-0.5, 0.3, 0.4] }); this.helmetOn(H); }
        side = -1.55; dist = 4.55; lookX = x * 0.82; break;
      }
      case 19: { // izin kepala desa: salaman + angguk
        this.show(H, this.elder);
        const shake = Math.sin(u * Math.PI * 6) * 0.05 * pulse(u, 0.35, 0.8);
        H.pose({ x: -0.58, z: 0.45, rotY: 1.2, lean: 0.14, expr: "senyum", headPitch: 0.18 + pulse(u, 0.55, 0.9) * 0.22,
          armR: [-1.05, 0.15, 0.35 + shake], armL: [-0.35, 0.3, 0.45] });
        this.elder.pose({ x: 0.62, z: 0.35, rotY: -1.2, expr: "senyum", headPitch: pulse(u, 0.6, 0.95) * 0.2,
          armL: [-1.05, 0.15, 0.35 - shake], armR: [-0.35, 0.3, 0.45] });
        this.bucket.visible = true; this.bucket.position.set(-1.0, 0, 0.9);
        this.cone1.visible = true; this.cone1.position.set(-0.95, 0, 0.35);
        side = 1.6; dist = 4.1; break;
      }
      case 20: { // pasang kerucut+papan: jalan pasang satu-satu, mobil melambat lewat
        hole();
        const t1 = seg(u, 0.1, 0.45), t2 = seg(u, 0.5, 0.85);
        this.walk(H, u, 0.05, 0.9, -1.15, 1.38, 1.05, 1.3, Math.PI / 2, { expr: "serius", armR: [-0.45, 0.3, 0.25] });
        this.helmetOn(H);
        this.cone1.visible = true;
        if (t1 < 1) { this.attach(this.cone1, H, "R", 0, 0, 0, -0.54); }
        else this.cone1.position.set(-0.35, 0, 1.18);
        this.cone2.visible = t2 > 0;
        if (t2 > 0 && t2 < 1) this.attach(this.cone2, H, "R", 0, 0, 0, -0.54);
        else if (t2 >= 1) this.cone2.position.set(1.18, 0, 1.22);
        this.sign.visible = u > 0.5;
        this.sign.position.set(-0.62, -0.55 + 0.55 * seg(u, 0.5, 0.72), 0.02); this.sign.rotation.y = 0.35;
        const cx = lerp(-3.4, 3.4, seg(u, 0.45, 1));
        this.carA.group.visible = true; this.carA.group.position.set(cx, 0, -0.55); this.carA.group.rotation.y = 0;
        side = -1.7; dist = 4.85; camY = 2.1; lookX = lerp(-0.55, 0.4, seg(u, 0.05, 0.9)); break;
      }
      case 21: { // bersihkan -> perekat -> tuang aspal (tiga fase jelas, berlutut di samping lubang)
        const clean = seg(u, 0.05, 0.38), glue = seg(u, 0.42, 0.62), pour = seg(u, 0.66, 0.97);
        hole(pour * 0.55, glue);
        this.cone1.visible = true; this.cone1.position.set(-0.35, 0, 1.18);
        this.sign.visible = true; this.sign.position.set(-0.62, 0, 0.02); this.sign.rotation.y = 0.35;
        if (u < 0.66) {
          // sekop eksplisit: mata sekop DI DALAM lubang menyapu, dua tangan di tongkat
          const sweep = Math.sin(u * Math.PI * (u < 0.42 ? 8 : 6)) * 0.10;
          this.show(H);
          H.pose({ x: -0.48, z: 0.55, y: -0.30, rotY: 1.35, lean: 0.44, expr: "serius", headPitch: 0.42,
            legL: [0, 1.52], legR: [-1.45, 1.45],
            handRTarget: [0.08, 1.06, 0.36 + sweep * 0.5], handLTarget: [0.04, 1.30, 0.18 + sweep * 0.3] });
          this.shovel.visible = true;
          this.shovel.position.set(0.06, 0.47, holeZ + sweep);
          this.shovel.rotation.set(sweep * 1.4, 0, 0.65);
          if (u < 0.42) {
            for (let i = 0; i < 4; i++) {
              const ch = this.chunks[i]; const ph = (u * 3 + i / 4) % 1;
              ch.visible = clean > 0.1 && clean < 0.95;
              ch.position.set(holeX - ph * 0.9, 0.05 + Math.sin(ph * Math.PI) * 0.3, holeZ + 0.25 + ph * 0.4);
            }
          } else {
            this.bucket2.visible = true; this.bucket2.position.set(-0.78, 0, 1.05);
          }
        } else {
          const tilt = seg(u, 0.68, 0.85) * 1.05 - seg(u, 0.93, 1) * 1.05;
          this.pourPose(H, u, tilt, holeX, holeZ);
        }
        this.helmetOn(H);
        side = 1.55; dist = 4.05; lookY = 0.78; break;
      }
      case 22: { // ratakan+padatkan: tamper naik-turun, tambalan sejajar
        const tamp = Math.abs(Math.sin(u * Math.PI * 5)) * pulse(u, 0.08, 0.88);
        hole(0.55 + seg(u, 0.1, 0.9) * 0.45);
        this.cone1.visible = true; this.cone1.position.set(-0.35, 0, 1.18);
        this.cone2.visible = true; this.cone2.position.set(1.25, 0, 1.05);
        this.tampPose(H, -0.10, 0.55, holeX - 0.04, holeZ, tamp);
        this.helmetOn(H);
        if (u > 0.88) this.steamAt(holeX, 0.1, holeZ, u, 3);
        side = -1.6; dist = 4.15; lookY = 0.8; break;
      }
      case 23: { // selesai 20-30 menit: usap keringat, motor lewat mulus di atas tambalan
        hole(1);
        this.cone1.visible = true; this.cone1.position.set(-0.58, 0, 1.12);
        this.show(H);
        const wipe = pulse(u, 0.15, 0.55);
        H.pose({ x: -0.12, z: 1.42, rotY: 0.7, expr: u > 0.55 ? "lega" : "serius", headPitch: -wipe * 0.12,
          armR: [-0.4 - wipe * 2.0, 0.3, 0.4 + wipe * 1.1], armL: [-0.35, 0.35, 0.45], legL: [-0.1, 0.1], legR: [0.14, 0.12] });
        
        const mx = lerp(-3.0, 3.0, seg(u, 0.38, 0.95));
        this.ride(this.woman, this.motorB.group, mx, 0.55, 0, "senyum", 0.08);
        this.helmetOn(this.woman, this.helmet2);
        side = 1.65; dist = 4.6; lookX = 0.12; break;
      }
      case 24: { // bukan petugas, tak digaji: geleng, tunjuk diri, angkat bahu
        hole(1);
        this.show(H, this.man2);
        this.man2.pose({ x: 0.68, z: 0.75, rotY: -1.0, expr: "kaget", mouth: 0.7, armR: [-1.2, 0.2, 0.15], armL: [-0.35, 0.3, 0.4] });
        const shrug = pulse(u, 0.45, 0.85);
        H.pose({ x: -0.45, z: 0.7, rotY: 0.95, expr: "senyum", headYaw: Math.sin(u * Math.PI * 4) * 0.18 * pulse(u, 0.1, 0.45),
          armL: [-0.5 - shrug * 0.7, 0.35 + shrug * 0.55, 0.7], armR: [-0.9, 0.25, 0.9 - shrug * 0.3] });
        this.bucket.visible = true; this.bucket.position.set(-0.85, 0, 1.1);
        this.tamper.visible = true; this.tamper.position.set(-0.15, 0, 1.25); this.tamper.rotation.z = 0.3;
        side = -1.55; dist = 4.1; break;
      }
      case 25: { // biaya dari kantong narik: ambil uang saku -> ember bahan
        this.show(H);
        const move = seg(u, 0.3, 0.75);
        H.pose({ x: -0.4, z: 0.55, rotY: 0.6, lean: 0.2, expr: "serius", headPitch: 0.35,
          armR: [-0.6 - move * 0.65, 0.25, 0.8 - move * 0.5], armL: [-0.45, 0.3, 0.5] });
        this.money.visible = true; this.money.scale.setScalar(0.95);
        H.group.updateMatrixWorld(true);
        const a = V3(); H.handRObj.getWorldPosition(a);
        this.money.position.lerpVectors(a, V3(0.45, 0.42, 0.85), seg(u, 0.55, 0.85));
        this.bucket.visible = true; this.bucket.position.set(0.45, 0, 0.85);
        this.sack1.visible = true; this.sack1.position.set(0.95, 0, 0.35);
        this.motorA.group.visible = true; this.motorA.group.position.set(-1.1, 0, 0.35); this.motorA.group.rotation.y = 0.3;
        side = 1.45; dist = 3.9; break;
      }
      case 26: { // berpindah Ciwidey-Katapang-Soreang: padatkan di tiap tambalan, jalan pindah
        const centers = [-1.5, 0.42, 1.9];
        // jadwal: diam padat / jalan / diam padat / jalan / diam padat
        const segT: [number, number, number][] = [[0, 0.20, 0], [0.20, 0.36, -1], [0.36, 0.56, 1], [0.56, 0.72, -1], [0.72, 1, 2]];
        let cur = 0, walkT = -1, from = 0, to = 0;
        for (let i = 0; i < segT.length; i++) {
          if (u >= segT[i][0] && u <= segT[i][1]) {
            if (segT[i][2] >= 0) cur = segT[i][2];
            else { walkT = seg(u, segT[i][0], segT[i][1]); from = i === 1 ? 0 : 1; to = from + 1; cur = to; }
          }
        }
        for (let i = 0; i < 3; i++) {
          const dwellStart = [0, 0.36, 0.72][i], dwellEnd = [0.20, 0.56, 1][i];
          const done = i < cur || (walkT >= 0 && i <= from) ? 1 : seg(u, dwellStart, dwellEnd);
          if (i === 1) hole(Math.max(done, 0.25)); else {
            const p = this.chunks[i]; p.visible = true;
            p.position.set(centers[i], 0.03, 0.55); p.scale.set(6.5 * Math.max(done, 0.25), 0.55, 5.2 * Math.max(done, 0.25));
            (p.material as THREE.MeshStandardMaterial).color.set(done > 0.9 ? "#2e2e33" : "#1c1c1f");
          }
        }
        const tamp = Math.abs(Math.sin(u * Math.PI * 9));
        if (walkT >= 0) {
          const fx = centers[from] - 0.52, tx = centers[to] - 0.52;
          this.walk(H, walkT, 0, 1, fx, 0.72, tx, 0.72, Math.PI / 2, { expr: "serius", armR: [-0.55, 0.3, 0.3] });
          this.tamper.visible = true;
          H.group.updateMatrixWorld(true);
          H.handRObj.getWorldPosition(this.tamper.position);
          this.tamper.position.y -= 1.0; this.tamper.rotation.set(0, Math.PI / 2, 0.1);
        } else {
          this.tampPose(H, centers[cur] - 0.52, 0.55, centers[cur] - 0.04, 0.55, tamp);
        }
        this.helmetOn(H);
        const hx = H.group.position.x;
        side = 1.8; dist = 5.0; camY = 2.25; lookY = 0.8; lookX = hx * 0.72; break;
      }
      case 27: { // orang lewat berhenti heran: dua warga menunjuk, hero tetap kerja
        hole(0.8);
        this.show(H, this.woman, this.kid);
        const tamp = Math.abs(Math.sin(u * Math.PI * 5)) * pulse(u, 0.1, 0.95);
        this.tampPose(H, -0.10, 0.55, holeX - 0.04, holeZ, tamp);
        this.helmetOn(H);
        const arrive = seg(u, 0.1, 0.45);
        const swA = Math.sin(arrive * 9) * 0.5 * Math.min(1, Math.sin(Math.PI * Math.max(0.02, Math.min(0.98, arrive))) * 2.4);
        this.woman.pose({ x: lerp(2.2, 0.95, arrive), z: 1.25, rotY: -1.05, expr: "kaget", mouth: 0.65,
          armR: [-1.25 * seg(u, 0.45, 0.65), 0.15, 0.1], armL: [-0.4, 0.3, 0.45], legL: [swA, 0.3], legR: [-swA, 0.3] });
        this.kid.pose({ x: lerp(2.5, 1.30, arrive), z: 1.45, rotY: -1.0, expr: "kaget", mouth: 0.7,
          armR: [-1.3 * seg(u, 0.5, 0.7), 0.2, 0.08], armL: [-0.4, 0.3, 0.4], legL: [-swA, 0.35], legR: [swA, 0.35] });
        side = -1.7; dist = 4.6; break;
      }
      case 28: { // tidak menyalahkan: geleng tenang, tangan terbuka, lanjut tambal
        hole(0.85);
        this.show(H, this.man2);
        this.man2.pose({ x: 0.9, z: 0.9, rotY: -1.05, expr: "serius", armR: [-0.9, 0.25, 0.5], armL: [-0.4, 0.3, 0.45] });
        H.pose({ x: -0.45, z: 0.75, rotY: 0.95, expr: "senyum", headYaw: Math.sin(u * Math.PI * 3.5) * 0.2 * pulse(u, 0.1, 0.55),
          armL: [-0.85, 0.55, 0.35], armR: [-0.85, 0.55, 0.35] });
        if (u > 0.6) {
          const tamp = Math.abs(Math.sin((u - 0.6) * Math.PI * 10));
          this.tampPose(H, -0.10, 0.55, holeX - 0.04, holeZ, tamp);
          this.tamper.scale.setScalar(0.15 + 0.85 * seg(u, 0.6, 0.75));
        }
        this.helmetOn(H);
        side = 1.6; dist = 4.2; break;
      }
      case 29: { // lubang kecil merusak hari: anak motor oleng di lubang, hero tahan bantu
        hole();
        const mx = lerp(-2.8, holeX - 0.75, seg(u, 0.05, 0.55));
        const wob = pulse(u, 0.5, 0.85);
        this.ride(this.kid, this.motorB.group, mx, 0.75, 0, wob > 0.3 ? "kaget" : "serius", 0.1);
        this.motorB.group.rotation.x = Math.sin(u * 40) * 0.16 * wob;
        this.kid.group.rotation.z = Math.sin(u * 40) * 0.13 * wob;
        this.helmetOn(this.kid, this.helmet2);
        this.walk(H, u, 0.45, 0.8, -0.85, 1.35, mx + 0.15, 1.15, 1.2, { expr: "serius", armR: [-1.1, 0.25, 0.25] });
        this.helmetOn(H);
        side = -1.65; dist = 4.55; lookX = -0.3; break;
      }
      case 30: { // alat kerja: tunjuk handphone di holder motor, lalu lubang
        hole();
        this.motorA.group.visible = true; this.motorA.group.position.set(-0.85, 0, 0.65); this.motorA.group.rotation.y = 0.35;
        this.phone1.visible = true; this.phone1.position.set(-0.42, 1.18, 0.72); this.phone1.rotation.set(-0.35, 0.35, 0);
        this.show(H);
        const pointHole = seg(u, 0.5, 0.75);
        H.pose({ x: 0.05, z: 0.85, rotY: lerp(-0.7, 0.95, pointHole), lean: 0.15, expr: "serius",
          headYaw: lerp(-0.3, 0.25, pointHole), headPitch: 0.15 + pointHole * 0.2,
          armR: [-1.3, 0.15, 0.08], armL: [-0.35, 0.3, 0.45] });
        side = 1.5; dist = 4.05; break;
      }
      case 31: { // kilas balik: handphone retak di tangan, order berhenti (cahaya sore)
        this.sun.position.set(2, 6.5, 5);
        this.motorA.group.visible = true; this.motorA.group.position.set(0.78, 0.02, 0.35); this.motorA.group.rotation.set(1.2, 0.15, 0.12); this.motorA.group.scale.setScalar(0.85);
        this.show(H);
        H.pose({ x: -0.28, z: 0.82, y: -0.30, rotY: 0.55, lean: 0.4, expr: "sedih", headPitch: 0.45,
          legL: [0, 1.52], legR: [-1.45, 1.45], handLTarget: [0.12, 0.98, 0.36], handRTarget: [-0.10, 1.0, 0.38] });
        this.helmetOn(H);
        this.attach(this.phone1, H, "L", -0.35, 0, 0, 0.04); this.phone1.scale.setScalar(1.45);
        this.crackLines.visible = true; this.crackLines.scale.setScalar(1.45); this.crackLines.position.copy(this.phone1.position); this.crackLines.rotation.copy(this.phone1.rotation);
        side = -1.2; dist = 3.85; lookY = 0.85; lookX = -0.08; break;
      }
      case 32: { // tangannya menutup lubang: tuang+padat cepat, tambalan penuh
        const pour = seg(u, 0.08, 0.5), tampP = seg(u, 0.55, 0.95);
        hole(0.25 + pour * 0.45 + tampP * 0.3);
        this.cone1.visible = true; this.cone1.position.set(-0.35, 0, 1.18);
        this.cone2.visible = true; this.cone2.position.set(1.25, 0, 1.05);
        if (u < 0.55) {
          const tilt = seg(u, 0.1, 0.3) * 1.05 - seg(u, 0.45, 0.55) * 1.05;
          this.pourPose(H, u, tilt, holeX, holeZ);
        } else {
          const tamp = Math.abs(Math.sin((u - 0.55) * Math.PI * 11));
          this.tampPose(H, -0.10, 0.55, holeX - 0.04, holeZ, tamp);
        }
        this.helmetOn(H);
        side = 1.55; dist = 4.1; lookY = 0.8; break;
      }
      default: { // 33 penutup: berdiri di tambalan, warga lewat mulus, lambaian
        hole(1);
        this.show(H, this.woman, this.elder);
        const wave = Math.sin(u * Math.PI * 6) * 0.35 * pulse(u, 0.35, 0.95);
        H.pose({ x: -0.55, z: 0.95, rotY: 0.45, expr: "senyum", blink, mouth,
          armR: [-2.55, 0.35 + wave, 0.25], armL: [-0.35, 0.3, 0.45], legL: [-0.1, 0.1], legR: [0.14, 0.12] });
        this.helmet.visible = true; this.helmet.position.set(-0.95, 0.02, 1.25); this.helmet.rotation.set(0.2, 0.5, 0);
        this.bucket.visible = true; this.bucket.position.set(-0.15, 0, 1.3);
        this.tamper.visible = true; this.tamper.position.set(0.12, 0, 1.32); this.tamper.rotation.z = 0.28;
        const mx = lerp(-3.2, 3.2, seg(u, 0.15, 0.95));
        this.ride(this.man2, this.motorB.group, mx, 0.55, 0, "senyum", 0.08);
        this.helmetOn(this.man2, this.helmet2);
        this.woman.pose({ x: 0.82, z: 1.35, rotY: -0.55, expr: "senyum", armR: [-2.4, 0.35 - wave, 0.3], armL: [-0.35, 0.3, 0.45] });
        this.elder.pose({ x: 1.28, z: 1.02, rotY: -0.7, expr: "senyum", armR: [-0.9, 0.3, 0.6], armL: [-0.35, 0.3, 0.45] });
        side = -1.75; dist = 5.05; camY = 2.15; lookY = 0.85; lookX = 0.18; break;
      }
    }
    if (beat !== 16 && beat !== 31) this.sun.position.set(7, 11, 6);
    // napas/idle halus tokoh terlihat (pengganti drift ffmpeg v1): bob+sway
    // kecil beda fase per tokoh, pose statis tidak pernah beku total
    this.all.forEach((p, i) => {
      if (!p.group.visible) return;
      p.group.position.y += Math.sin(frame * 0.13 + i * 1.7) * 0.009;
      p.group.rotation.z += Math.sin(frame * 0.09 + i * 2.3) * 0.007;
    });
    // roda berputar mengikuti perpindahan kendaraan (tegak, jalan lurus)
    for (const m of [this.motorA, this.motorB]) for (const wh of m.wheels) wh.rotation.z = -m.group.position.x / 0.345;
    for (const wh of this.carA.wheels) wh.rotation.y = -this.carA.group.position.x / 0.32;
    // sumbu kamera SATU sisi sepanjang episode (dulu tanda side flip tiap beat
    // = background cermin lompat); gerak hanya track halus mengikuti aksi
    const drift = beat === 3 || beat === 26 ? Math.sin(Math.max(0, Math.min(1, u)) * Math.PI) * 0.35 : 0;
    return { side: Math.abs(side) * 0.92, dist, camY, lookX, lookY, lookZ, drift };
  }
}
