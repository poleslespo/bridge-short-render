// Dunia geometri 3D: kios pangkas + rel melintang jalan + kampung + ruang panti.
import * as THREE from "three";
import { canvasTex, clothTex, mat, matTex, mesh, rnd, resetSeed, tube, limbBetween, V3, noiseBump, bumpTex, skyEnvTex } from "./people";

export const RAIL_Z = -2.35, ROAD_X = 1.75;

function groundTex() {
  return canvasTex("tanah-rumput", 512, 512, (c, w, h) => {
    c.fillStyle = "#6da544"; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) {
      c.fillStyle = ["#5d943a", "#7cb54f", "#8fbf5e", "#a8a35c"][i % 4];
      c.fillRect(rnd() * w, rnd() * h, 3 + rnd() * 7, 2 + rnd() * 4);
    }
    for (let i = 0; i < 26; i++) { c.fillStyle = "rgba(150,118,74,0.35)"; c.beginPath(); c.ellipse(rnd() * w, rnd() * h, 18 + rnd() * 40, 8 + rnd() * 18, rnd() * 3, 0, 7); c.fill(); }
  }, 14, 14);
}
function asphaltTex() {
  return canvasTex("aspal", 256, 512, (c, w, h) => {
    c.fillStyle = "#4c4f55"; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 1800; i++) { c.fillStyle = i % 2 ? "#5a5e64" : "#3f4248"; c.fillRect(rnd() * w, rnd() * h, 3, 3); }
    c.fillStyle = "#e8e4d8"; c.fillRect(8, 0, 7, h); c.fillRect(w - 15, 0, 7, h);
    for (let y = 0; y < h; y += 86) c.fillRect(w / 2 - 5, y, 10, 46);
  }, 1, 5);
}
function gravelTex() {
  return canvasTex("kerikil", 256, 128, (c, w, h) => {
    c.fillStyle = "#8a8178"; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { c.fillStyle = ["#6f675e", "#9c938a", "#7d7469", "#b0a69a"][i % 4]; c.beginPath(); c.arc(rnd() * w, rnd() * h, 2 + rnd() * 4, 0, 7); c.fill(); }
  }, 16, 1);
}
function wallTex(base: string) {
  return canvasTex(`dinding-${base}`, 256, 256, (c, w, h) => {
    c.fillStyle = base; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 500; i++) { c.fillStyle = "rgba(0,0,0,0.05)"; c.fillRect(rnd() * w, rnd() * h, 8, 3); }
    c.fillStyle = "rgba(90,70,50,0.18)"; c.fillRect(0, h - 26, w, 26);
  }, 2, 1);
}
function roofTex(base: string) {
  return canvasTex(`genteng-${base}`, 256, 256, (c, w, h) => {
    c.fillStyle = base; c.fillRect(0, 0, w, h);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      c.fillStyle = (x + y) % 2 ? "rgba(255,255,255,0.10)" : "rgba(0,0,0,0.13)";
      c.fillRect(x * 32 + 2, y * 32 + 2, 28, 28);
    }
  }, 3, 2);
}
export function prismRoof(w: number, h: number, d: number, m: THREE.Material): THREE.Mesh {
  const shape = new THREE.Shape();
  shape.moveTo(-w / 2, 0); shape.lineTo(w / 2, 0); shape.lineTo(0, h); shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false });
  geo.translate(0, 0, -d / 2);
  const o = mesh(geo, m); o.castShadow = true; return o;
}
export function house(w: number, h: number, d: number, wall: string, roof: string): THREE.Group {
  const g = new THREE.Group();
  const body = mesh(new THREE.BoxGeometry(w, h, d), matTex(wallTex(wall), 0.92, { bumpMap: noiseBump("plester", 3, 2, 500, 1800), bumpScale: 0.10 }), 0, h / 2, 0, true, true);
  const rf = prismRoof(w + 0.5, h * 0.55, d + 0.5, matTex(roofTex(roof), 0.85, { bumpMap: noiseBump("genteng", 4, 3, 700, 1500), bumpScale: 0.22 }));
  rf.position.y = h; rf.rotation.y = Math.PI / 2;
  // atap prisma membujur z: putar supaya bubungan searah kedalaman, sisi samping terlihat
  g.add(body, rf);
  const winM = mat("#2c4256", 0.12, { metalness: 0.15, envMap: skyEnvTex(), envMapIntensity: 1.1 });
  const frameM = mat("#f4ead6", 0.8);
  for (const sx of [-0.28, 0.28]) {
    const fr = mesh(new THREE.BoxGeometry(w * 0.24, h * 0.34, 0.06), frameM, sx * w, h * 0.58, d / 2 + 0.02);
    const gl = mesh(new THREE.BoxGeometry(w * 0.19, h * 0.28, 0.07), winM, sx * w, h * 0.58, d / 2 + 0.03, false);
    g.add(fr, gl);
  }
  const door = mesh(new THREE.BoxGeometry(w * 0.22, h * 0.62, 0.07), mat("#6b4426", 0.82, { bumpMap: bumpTex("kayu", 256, 256, (c, ww, hh) => { c.fillStyle = "#808080"; c.fillRect(0, 0, ww, hh); for (let x = 0; x < ww; x += 3) { const g = 90 + Math.floor(70 * Math.abs(Math.sin(x * 0.55))); c.fillStyle = `rgb(${g},${g},${g})`; c.fillRect(x, 0, 2, hh); } }, 2, 1), bumpScale: 0.18 }), 0, h * 0.31, d / 2 + 0.03);
  g.add(door);
  // jendela sisi samping
  const sw = mesh(new THREE.BoxGeometry(0.06, h * 0.3, d * 0.3), winM, w / 2 + 0.02, h * 0.58, 0, false);
  g.add(sw);
  return g;
}
const leafMats = ["#3e7d2e", "#4c8f36", "#5da243", "#6fb34e", "#35702a"].map((c) => mat(c, 0.58, { flatShading: true, emissive: 0x1e4d16, emissiveIntensity: 0.20, bumpMap: noiseBump("daun", 4, 4, 1400, 3000), bumpScale: 0.25 }));
export function tree(scale = 1, blobs = 26): THREE.Group {
  const g = new THREE.Group();
  const trunkM = mat("#6b4a2e", 0.95, { bumpMap: bumpTex("kulit-pohon", 256, 256, (c, ww, hh) => { c.fillStyle = "#7a7a7a"; c.fillRect(0, 0, ww, hh); for (let x = 0; x < ww; x += 4) { const g = 60 + Math.floor(110 * Math.abs(Math.sin(x * 0.9 + Math.sin(x * 0.23) * 2))); c.fillStyle = `rgb(${g},${g},${g})`; c.fillRect(x, 0, 3, hh); } for (let i = 0; i < 260; i++) { const g = 50 + (i * 37) % 130; c.fillStyle = `rgb(${g},${g},${g})`; c.fillRect((i * 53) % ww, (i * 71) % hh, 3, 14 + (i % 5) * 7); } }, 3, 2), bumpScale: 0.4 });
  const trunkGeo = new THREE.CylinderGeometry(0.13, 0.24, 2.3, 14, 6);
  { const pa = trunkGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pa.count; i++) { const x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i); const r = Math.hypot(x, z);
      if (r > 0.01) { const k = 1 + Math.sin(Math.atan2(z, x) * 7 + y * 1.7) * 0.055 + Math.sin(y * 5.1) * 0.02; pa.setX(i, x * k); pa.setZ(i, z * k); } }
    trunkGeo.computeVertexNormals(); }
  const trunk = mesh(trunkGeo, trunkM, 0, 1.15, 0);
  trunk.rotation.z = (rnd() - 0.5) * 0.10; g.add(trunk);
  for (let i = 0; i < 4; i++) {
    const br = tube(0.055, trunkM);
    limbBetween(br, V3(0, 1.9 + rnd() * 0.4, 0), V3((rnd() - 0.5) * 1.9, 2.7 + rnd() * 0.7, (rnd() - 0.5) * 1.9));
    g.add(br);
  }
  for (let i = 0; i < blobs; i++) {
    const a = rnd() * Math.PI * 2, r = rnd() * 1.25, y = 2.75 + rnd() * 1.35 - r * 0.28;
    const b = mesh(new THREE.IcosahedronGeometry(0.42 + rnd() * 0.42, 1), leafMats[i % leafMats.length],
      Math.cos(a) * r, y, Math.sin(a) * r);
    b.scale.y = 0.82 + rnd() * 0.25; g.add(b);
  }
  g.scale.setScalar(scale);
  return g;
}
export function bush(scale = 1): THREE.Group {
  const g = new THREE.Group();
  for (let i = 0; i < 9; i++) {
    const b = mesh(new THREE.IcosahedronGeometry(0.20 + rnd() * 0.20, 1), leafMats[i % leafMats.length],
      (rnd() - 0.5) * 0.8, 0.28 + rnd() * 0.3, (rnd() - 0.5) * 0.6);
    g.add(b);
  }
  g.scale.setScalar(scale); return g;
}
export function barberChair(): THREE.Group {
  const g = new THREE.Group();
  const red = mat("#a62b2b", 0.55), chrome = mat("#c8ccd2", 0.3, { metalness: 0.75 });
  const seat = mesh(new THREE.BoxGeometry(0.56, 0.13, 0.54), red, 0, 0.50, 0);
  const back = mesh(new THREE.BoxGeometry(0.58, 0.62, 0.11), red, 0, 0.88, -0.27); back.rotation.x = -0.10;
  const head = mesh(new THREE.BoxGeometry(0.34, 0.16, 0.09), red, 0, 1.26, -0.32);
  const post = mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.44, 12), chrome, 0, 0.24, 0);
  const base = mesh(new THREE.CylinderGeometry(0.34, 0.38, 0.07, 20), chrome, 0, 0.035, 0);
  g.add(seat, back, head, post, base);
  for (const sx of [-1, 1]) {
    const arm = mesh(new THREE.BoxGeometry(0.10, 0.06, 0.48), red, sx * 0.385, 0.74, 0.02);
    const leg = mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.22, 8), chrome, sx * 0.385, 0.61, 0.17);
    const legB = mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.22, 8), chrome, sx * 0.385, 0.61, -0.15);
    g.add(arm, leg, legB);
  }
  const foot = mesh(new THREE.BoxGeometry(0.46, 0.04, 0.24), chrome, 0, 0.15, 0.40); foot.rotation.x = 0.30; g.add(foot);
  const footBar = mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.34, 8), chrome, 0, 0.30, 0.30);
  footBar.rotation.x = 0.7; g.add(footBar);
  return g;
}
export function simpleChair(color = "#2e6da4"): THREE.Group {
  const g = new THREE.Group(); const m = mat(color, 0.55);
  g.add(mesh(new THREE.BoxGeometry(0.46, 0.06, 0.44), m, 0, 0.46, 0));
  const back = mesh(new THREE.BoxGeometry(0.46, 0.5, 0.06), m, 0, 0.78, -0.21); g.add(back);
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    g.add(mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.46, 8), mat("#8a929c", 0.32, { metalness: 0.8, envMap: skyEnvTex(), envMapIntensity: 0.9 }), sx * 0.19, 0.23, sz * 0.18));
  return g;
}
export function wheelchair(): THREE.Group {
  const g = new THREE.Group();
  const frame = mat("#3a6ea5", 0.45, { metalness: 0.4 }), dark = mat("#26282c", 0.8);
  g.add(mesh(new THREE.BoxGeometry(0.52, 0.07, 0.5), mat("#31435c", 0.8), 0, 0.50, 0));
  const back = mesh(new THREE.BoxGeometry(0.52, 0.55, 0.07), mat("#31435c", 0.8), 0, 0.82, -0.26); g.add(back);
  for (const sx of [-1, 1]) {
    const wheel = mesh(new THREE.TorusGeometry(0.31, 0.028, 8, 28), dark, sx * 0.33, 0.32, -0.08);
    wheel.rotation.y = Math.PI / 2; g.add(wheel);
    for (let i = 0; i < 4; i++) {
      const spoke = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.58, 6), frame, sx * 0.33, 0.32, -0.08, false);
      spoke.rotation.x = (i * Math.PI) / 4; g.add(spoke);
    }
    const small = mesh(new THREE.TorusGeometry(0.09, 0.025, 8, 18), dark, sx * 0.26, 0.10, 0.34);
    small.rotation.y = Math.PI / 2; g.add(small);
    const arm = mesh(new THREE.BoxGeometry(0.07, 0.05, 0.44), frame, sx * 0.345, 0.70, 0.02); g.add(arm);
    const foot = mesh(new THREE.BoxGeometry(0.16, 0.03, 0.24), frame, sx * 0.15, 0.12, 0.42); g.add(foot);
  }
  return g;
}
export function train(): { group: THREE.Group; wheels: THREE.Mesh[] } {
  const g = new THREE.Group(); const wheels: THREE.Mesh[] = [];
  const bodyM = mat("#c8ccd0", 0.4, { metalness: 0.35 }), stripeM = mat("#d96c27", 0.5), winM = mat("#22384c", 0.2, { metalness: 0.3 });
  const car = (x: number, loco: boolean) => {
    const c = new THREE.Group(); c.position.x = x;
    const body = mesh(new THREE.BoxGeometry(4.6, 1.55, 1.7), loco ? mat("#2e6da4", 0.45, { metalness: 0.3 }) : bodyM, 0, 1.35, 0);
    const roof = mesh(new THREE.CylinderGeometry(0.86, 0.86, 4.6, 16, 1, false, 0, Math.PI), mat("#9aa0a6", 0.5, { metalness: 0.3 }), 0, 2.12, 0);
    roof.rotation.z = Math.PI / 2; roof.rotation.y = Math.PI / 2; roof.scale.set(1, 1, 0.42);
    const stripe = mesh(new THREE.BoxGeometry(4.62, 0.34, 1.72), stripeM, 0, 0.95, 0, false);
    c.add(body, roof, stripe);
    for (let i = 0; i < 6; i++) for (const sz of [-1, 1])
      c.add(mesh(new THREE.BoxGeometry(0.52, 0.55, 0.04), winM, -1.85 + i * 0.74, 1.62, sz * 0.86, false));
    if (loco) {
      const nose = mesh(new THREE.BoxGeometry(0.9, 1.1, 1.6), mat("#2e6da4", 0.45), 2.7, 1.1, 0);
      const lamp = mesh(new THREE.SphereGeometry(0.13, 12, 10), mat("#ffe9a8", 0.3, { emissive: 0xffd97a, emissiveIntensity: 1.6 }), 3.16, 1.45, 0, false);
      c.add(nose, lamp);
    }
    for (const wx of [-1.7, 1.7]) for (const wz of [-0.62, 0.62]) {
      const w = mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.12, 18), mat("#2b2e33", 0.5, { metalness: 0.6 }), wx, 0.34, wz);
      w.rotation.x = Math.PI / 2; c.add(w); wheels.push(w);
    }
    g.add(c);
  };
  car(0, true); car(-5.0, false); car(-10.0, false); car(-15.0, false);
  return { group: g, wheels };
}
export function motor(color = "#c0392b"): { group: THREE.Group; wheels: THREE.Mesh[] } {
  const g = new THREE.Group(); const wheels: THREE.Mesh[] = [];
  const bodyM = mat(color, 0.4, { metalness: 0.25 }), dark = mat("#22252a", 0.8);
  for (const wx of [0.52, -0.52]) {
    const w = mesh(new THREE.TorusGeometry(0.27, 0.075, 10, 24), dark, wx, 0.30, 0);
    const hub = mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.09, 12), mat("#b9bec6", 0.35, { metalness: 0.7 }), wx, 0.30, 0);
    hub.rotation.x = Math.PI / 2; g.add(w, hub); wheels.push(w);
    for (let i = 0; i < 3; i++) { const sp = mesh(new THREE.BoxGeometry(0.5, 0.045, 0.04), mat("#8a929c", 0.4, { metalness: 0.6 }), 0, 0, 0, false); sp.rotation.z = i * Math.PI / 3; w.add(sp); }
  }
  const floor = mesh(new THREE.BoxGeometry(0.85, 0.10, 0.34), bodyM, -0.02, 0.42, 0);
  const front = mesh(new THREE.BoxGeometry(0.24, 0.50, 0.33), bodyM, 0.48, 0.64, 0); front.rotation.z = -0.28;
  const seat = mesh(new THREE.BoxGeometry(0.72, 0.13, 0.36), dark, -0.28, 0.82, 0);
  const tail = mesh(new THREE.BoxGeometry(0.42, 0.30, 0.38), bodyM, -0.55, 0.62, 0);
  const bar = mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.58, 8), mat("#3a3f46", 0.4, { metalness: 0.6 }), 0.42, 1.06, 0);
  bar.rotation.x = Math.PI / 2;
  const lamp = mesh(new THREE.SphereGeometry(0.085, 12, 10), mat("#fff2c4", 0.3, { emissive: 0xffe9a8, emissiveIntensity: 0.7 }), 0.66, 0.92, 0, false);
  const mirrorArm = tube(0.016, dark); limbBetween(mirrorArm, V3(0.42, 1.06, 0.26), V3(0.36, 1.28, 0.34));
  const mirror = mesh(new THREE.BoxGeometry(0.05, 0.13, 0.17), dark, 0.36, 1.30, 0.35);
  g.add(floor, front, seat, tail, bar, lamp, mirrorArm, mirror);
  return { group: g, wheels };
}
export function car(color = "#e8b13c", angkot = false): { group: THREE.Group; wheels: THREE.Mesh[] } {
  const g = new THREE.Group(); const wheels: THREE.Mesh[] = [];
  const bodyM = mat(color, 0.38, { metalness: 0.25 }), winM = mat("#22384c", 0.2, { metalness: 0.3 });
  const body = mesh(new THREE.BoxGeometry(2.9, 0.72, 1.35), bodyM, 0, 0.66, 0);
  const cabin = mesh(new THREE.BoxGeometry(1.7, 0.66, 1.24), bodyM, angkot ? -0.25 : -0.1, 1.32, 0);
  g.add(body, cabin);
  for (const sz of [-1, 1]) {
    g.add(mesh(new THREE.BoxGeometry(1.5, 0.44, 0.04), winM, angkot ? -0.25 : -0.1, 1.38, sz * 0.63, false));
    if (angkot) g.add(mesh(new THREE.BoxGeometry(2.92, 0.20, 0.03), mat("#2e6da4", 0.5), 0, 0.52, sz * 0.685, false));
  }
  const shield = mesh(new THREE.BoxGeometry(0.04, 0.5, 1.1), winM, (angkot ? -0.25 : -0.1) + 0.86, 1.34, 0, false);
  shield.rotation.z = -0.18; g.add(shield);
  for (const wx of [1.0, -1.0]) for (const wz of [0.62, -0.62]) {
    const w = mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.16, 18), mat("#22252a", 0.85), wx, 0.32, wz);
    w.rotation.x = Math.PI / 2;
    const hub = mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.17, 12), mat("#c8ccd2", 0.35, { metalness: 0.7 }), wx, 0.32, wz, false);
    hub.rotation.x = Math.PI / 2; g.add(w, hub); wheels.push(w);
  }
  for (const sz of [-1, 1]) g.add(mesh(new THREE.SphereGeometry(0.09, 10, 8), mat("#fff2c4", 0.3, { emissive: 0xffe9a8, emissiveIntensity: 0.5 }), 1.46, 0.72, sz * 0.45, false));
  return { group: g, wheels };
}
export function speakerPole(): { group: THREE.Group; lamp: THREE.Mesh; reflector: THREE.Group } {
  const g = new THREE.Group();
  const poleM = mat("#5a6169", 0.45, { metalness: 0.6 });
  g.add(mesh(new THREE.CylinderGeometry(0.055, 0.075, 3.1, 12), poleM, 0, 1.55, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.30, 0.38, 0.22, 16), mat("#9a938a", 0.9), 0, 0.11, 0));
  const cross = mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.15, 8), poleM, 0, 2.78, 0);
  cross.rotation.z = Math.PI / 2; g.add(cross);
  for (const sx of [-1, 1]) {
    const horn = mesh(new THREE.ConeGeometry(0.30, 0.55, 20, 1, true), mat("#d8dde2", 0.5, { side: THREE.DoubleSide }), sx * 0.52, 2.78, 0.10);
    horn.rotation.x = Math.PI / 2 + 0.18; horn.rotation.z = sx * 0.25;
    const throat = mesh(new THREE.CylinderGeometry(0.09, 0.13, 0.22, 12), mat("#8b9299", 0.5), sx * 0.52, 2.83, -0.16);
    throat.rotation.x = Math.PI / 2;
    g.add(horn, throat);
  }
  const lampBase = mesh(new THREE.CylinderGeometry(0.13, 0.16, 0.10, 14), mat("#33373d", 0.6), 0, 3.16, 0);
  const lamp = mesh(new THREE.CylinderGeometry(0.115, 0.135, 0.24, 16),
    mat("#ff8c1a", 0.35, { emissive: 0xff7a00, emissiveIntensity: 0.25, transparent: true, opacity: 0.92 }), 0, 3.33, 0, false);
  const reflector = new THREE.Group(); reflector.position.set(0, 3.33, 0);
  const refl = mesh(new THREE.BoxGeometry(0.03, 0.18, 0.16), mat("#fff3d0", 0.3, { emissive: 0xffc46b, emissiveIntensity: 1.2 }), 0.07, 0, 0, false);
  reflector.add(refl);
  const box = mesh(new THREE.BoxGeometry(0.42, 0.55, 0.20), mat("#7d858d", 0.55, { metalness: 0.4 }), 0, 1.55, -0.14);
  g.add(lampBase, lamp, reflector, box);
  return { group: g, lamp, reflector };
}
export function barrier(): { group: THREE.Group; arm: THREE.Group } {
  const g = new THREE.Group();
  const post = mesh(new THREE.BoxGeometry(0.42, 1.05, 0.42), mat("#e8e4da", 0.6), 0, 0.52, 0);
  const stripe = mesh(new THREE.BoxGeometry(0.44, 0.22, 0.44), mat("#c0392b", 0.6), 0, 0.82, 0, false);
  g.add(post, stripe);
  const arm = new THREE.Group(); arm.position.set(0, 1.02, 0);
  const armTex = canvasTex("palang", 256, 32, (c, w, h) => {
    for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? "#f2efe8" : "#d63a2e"; c.fillRect(i * 32, 0, 32, h); }
  }, 2, 1);
  const bar = mesh(new THREE.BoxGeometry(3.4, 0.13, 0.06), matTex(armTex), 1.7, 0, 0);
  const counter = mesh(new THREE.BoxGeometry(0.5, 0.3, 0.18), mat("#4a4f56", 0.6), -0.35, 0, 0);
  arm.add(bar, counter); g.add(arm);
  for (const sx of [-1, 1]) {
    const lamp = mesh(new THREE.SphereGeometry(0.075, 12, 10), mat("#ff4444", 0.35, { emissive: 0xff2222, emissiveIntensity: 0.4 }), sx * 0.16, 1.22, 0.22, false);
    g.add(lamp);
  }
  return { group: g, arm };
}
export function scissors(): { group: THREE.Group; bladeA: THREE.Group; bladeB: THREE.Group } {
  const g = new THREE.Group();
  const steel = mat("#d5d9de", 0.25, { metalness: 0.85 });
  const mk = (s: number) => {
    const b = new THREE.Group();
    const blade = mesh(new THREE.ConeGeometry(0.028, 0.30, 6), steel, 0, 0.17, 0, false);
    blade.scale.z = 0.35;
    const ring = mesh(new THREE.TorusGeometry(0.045, 0.013, 6, 16), mat("#33373d", 0.6), s * 0.035, -0.09, 0, false);
    b.add(blade, ring); return b;
  };
  const bladeA = mk(-1), bladeB = mk(1);
  g.add(bladeA, bladeB);
  g.add(mesh(new THREE.SphereGeometry(0.022, 8, 8), steel, 0, 0.01, 0.012, false));
  return { group: g, bladeA, bladeB };
}
export function comb(): THREE.Group {
  const g = new THREE.Group(); const m = mat("#a85a2a", 0.55);
  g.add(mesh(new THREE.BoxGeometry(0.045, 0.32, 0.016), m, 0, 0, 0, false));
  for (let i = 0; i < 9; i++) g.add(mesh(new THREE.BoxGeometry(0.095, 0.014, 0.012), m, 0.065, -0.14 + i * 0.035, 0, false));
  return g;
}
export function flag(): { group: THREE.Group; cloth: THREE.Mesh } {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.95, 8), mat("#8a6a42", 0.8), 0, 0.28, 0, false));
  const cloth = mesh(new THREE.PlaneGeometry(0.52, 0.34, 8, 3), mat("#d63a2e", 0.85, { side: THREE.DoubleSide }), 0.28, 0.58, 0, false);
  g.add(cloth);
  return { group: g, cloth };
}
export function moneyStack(n = 5): THREE.Group {
  const g = new THREE.Group();
  const billM = matTex(canvasTex("uang", 128, 64, (c, w, h) => {
    c.fillStyle = "#7fae7a"; c.fillRect(0, 0, w, h);
    c.strokeStyle = "#3f6b3a"; c.lineWidth = 4; c.strokeRect(5, 5, w - 10, h - 10);
    c.fillStyle = "#3f6b3a"; c.beginPath(); c.arc(w / 2, h / 2, 15, 0, 7); c.fill();
    c.fillStyle = "#e8f2e0"; c.font = "bold 20px sans-serif"; c.textAlign = "center"; c.fillText("100", w / 2, h / 2 + 7);
  }));
  for (let i = 0; i < n; i++) {
    const b = mesh(new THREE.BoxGeometry(0.30, 0.012, 0.15), billM, (rnd() - 0.5) * 0.03, i * 0.014, (rnd() - 0.5) * 0.03, false);
    b.rotation.y = (rnd() - 0.5) * 0.35; g.add(b);
  }
  return g;
}
export function jar(): { group: THREE.Group; fill: THREE.Mesh } {
  const g = new THREE.Group();
  const glass = mesh(new THREE.CylinderGeometry(0.17, 0.19, 0.42, 18, 1, true),
    mat("#cfe4ea", 0.15, { transparent: true, opacity: 0.38, side: THREE.DoubleSide }), 0, 0.21, 0, false);
  const bottom = mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.03, 18), mat("#a9c6cf", 0.4), 0, 0.015, 0, false);
  const fill = mesh(new THREE.CylinderGeometry(0.155, 0.17, 0.36, 16), mat("#7fae7a", 0.9), 0, 0.20, 0, false);
  const lid = mesh(new THREE.CylinderGeometry(0.185, 0.185, 0.05, 18), mat("#c0392b", 0.6), 0, 0.445, 0, false);
  g.add(glass, bottom, fill, lid);
  return { group: g, fill };
}
export function bag(color = "#2e6da4"): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(0.44, 0.40, 0.20), mat(color, 0.97, { bumpMap: noiseBump("kain", 6, 6, 300, 4000), bumpScale: 0.12 }), 0, -0.26, 0));
  const handle = mesh(new THREE.TorusGeometry(0.13, 0.022, 8, 20, Math.PI), mat("#33373d", 0.7), 0, -0.05, 0, false);
  g.add(handle);
  g.add(mesh(new THREE.BoxGeometry(0.46, 0.09, 0.22), mat("#f0c94a", 0.7), 0, -0.12, 0, false));
  return g;
}
export function certificate(): THREE.Group {
  const g = new THREE.Group();
  const paper = mesh(new THREE.BoxGeometry(0.56, 0.40, 0.015),
    matTex(canvasTex("sertifikat", 256, 184, (c, w, h) => {
      c.fillStyle = "#fdf8ec"; c.fillRect(0, 0, w, h);
      c.strokeStyle = "#b8860b"; c.lineWidth = 6; c.strokeRect(8, 8, w - 16, h - 16);
      c.fillStyle = "#8a6a1f"; c.fillRect(50, 34, w - 100, 16);
      c.fillStyle = "#9a8f7a";
      for (let i = 0; i < 4; i++) c.fillRect(36, 72 + i * 20, w - 72 - (i % 2) * 50, 8);
      c.fillStyle = "#c0392b"; c.beginPath(); c.arc(w - 52, h - 44, 22, 0, 7); c.fill();
      c.fillStyle = "#f0c94a"; c.beginPath(); c.arc(w - 52, h - 44, 13, 0, 7); c.fill();
    })), 0, 0, 0, false);
  g.add(paper);
  return g;
}
export function phone(): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(0.15, 0.30, 0.025), mat("#1d2026", 0.4), 0, 0, 0, false));
  g.add(mesh(new THREE.BoxGeometry(0.13, 0.27, 0.006), mat("#bfe0f2", 0.15, { emissive: 0x9fcbe8, emissiveIntensity: 0.55, envMap: skyEnvTex(), envMapIntensity: 0.8 }), 0, 0, 0.016, false));
  return g;
}
export function cape(color = "#31517d"): THREE.Group {
  // Cape cukur asli: kerah ketat di leher bawah dagu, drape menutup dada +
  // pangkuan, hem berhenti di atas lutut. Origin grup = pusat kerah.
  // Profil lathe (radius, y): kerah 0.34 -> hem -0.36 (total jatuh 0.70).
  const g = new THREE.Group();
  const pts = [
    new THREE.Vector2(0.175, 0.34), new THREE.Vector2(0.225, 0.27),
    new THREE.Vector2(0.295, 0.12), new THREE.Vector2(0.355, -0.06),
    new THREE.Vector2(0.405, -0.22), new THREE.Vector2(0.43, -0.34),
    new THREE.Vector2(0.435, -0.37),
  ];
  const drapeGeo = new THREE.LatheGeometry(pts, 26);
  // deformasi: depan hem maju+turun menutup pangkuan/lutut, belakang hem naik
  // memperlihatkan sandaran kursi — siluet kain jatuh, bukan kerucut gaun.
  const pos = drapeGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const r = Math.hypot(x, z) || 1;
    const front = Math.max(0, z / r), back = Math.max(0, -z / r);
    const low = Math.max(0, Math.min(1, (0.05 - y) / 0.42));
    pos.setZ(i, z + front * low * 0.10);
    pos.setY(i, y - front * low * 0.055 + back * low * 0.13);
    pos.setX(i, x * (1 - low * 0.06));
  }
  drapeGeo.computeVertexNormals();
  const drape = mesh(drapeGeo,
    matTex(canvasTex(`cape-${color}`, 256, 128, (c, w, h) => {
      c.fillStyle = color; c.fillRect(0, 0, w, h);
      c.fillStyle = "rgba(255,255,255,0.13)";
      for (let x = 0; x < w; x += 18) c.fillRect(x, 0, 5, h);
      c.fillStyle = "rgba(0,0,0,0.10)";
      for (let x = 9; x < w; x += 18) c.fillRect(x, 0, 3, h);
    }, 3, 1), 0.88), 0, 0, 0);
  (drape.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
  g.add(drape);
  // kerah leher putih + pita hem: penanda kain cape, bukan gaun
  const collar = mesh(new THREE.TorusGeometry(0.178, 0.032, 10, 24), mat("#f6f1e6", 0.9), 0, 0.345, 0, false);
  collar.rotation.x = Math.PI / 2; g.add(collar);
  const neckBand = mesh(new THREE.CylinderGeometry(0.182, 0.195, 0.07, 22, 1, true),
    mat("#f6f1e6", 0.9, { side: THREE.DoubleSide }), 0, 0.31, 0, false);
  g.add(neckBand);
  const hem = mesh(new THREE.TorusGeometry(0.433, 0.016, 8, 30), mat("#f6f1e6", 0.9), 0, -0.365, 0, false);
  hem.rotation.x = Math.PI / 2; g.add(hem);
  return g;
}

export interface WorldParts {
  root: THREE.Group; outdoor: THREE.Group; room: THREE.Group;
  trainG: THREE.Group; trainWheels: THREE.Mesh[];
  motorG: THREE.Group; motorWheels: THREE.Mesh[];
  carG: THREE.Group; carWheels: THREE.Mesh[];
  angkotG: THREE.Group;
  speaker: ReturnType<typeof speakerPole>; speaker2: ReturnType<typeof speakerPole>;
  barrier: ReturnType<typeof barrier>;
  chairKiosk: THREE.Group; chairRoom: THREE.Group; wheelRoom: THREE.Group;
  jarKiosk: ReturnType<typeof jar>;
  clouds: THREE.Group[]; lampMats: THREE.MeshStandardMaterial[];
}
export function buildWorld(): WorldParts {
  resetSeed(12345);
  const root = new THREE.Group();
  const outdoor = new THREE.Group(); root.add(outdoor);
  // tanah + jalan + rel
  const ground = mesh(new THREE.PlaneGeometry(90, 70), matTex(groundTex(), 0.95), 0, 0, -8, false, true);
  ground.rotation.x = -Math.PI / 2; outdoor.add(ground);
  const road = mesh(new THREE.PlaneGeometry(3.1, 34), matTex(asphaltTex(), 0.92), ROAD_X, 0.012, -3, false, true);
  road.rotation.x = -Math.PI / 2; outdoor.add(road);
  const dirt = mesh(new THREE.PlaneGeometry(7.5, 3.4), matTex(canvasTex("tanah-kios", 256, 128, (c, w, h) => {
    c.fillStyle = "#b08a5a"; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { c.fillStyle = ["#9a7648", "#c29c68", "#8a6a42"][i % 3]; c.fillRect(rnd() * w, rnd() * h, 4, 3); }
  }, 3, 2), 0.95), -1.9, 0.014, 0.9, false, true);
  dirt.rotation.x = -Math.PI / 2; outdoor.add(dirt);
  // bantalan + rel baja + kerikil
  const bed = mesh(new THREE.BoxGeometry(46, 0.16, 2.5), matTex(gravelTex(), 0.95), 0, 0.08, RAIL_Z, false, true);
  outdoor.add(bed);
  const sleeperGeo = new THREE.BoxGeometry(0.26, 0.11, 2.15);
  const sleepers = new THREE.InstancedMesh(sleeperGeo, mat("#5d4630", 0.95), 72);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 72; i++) { dummy.position.set(-22 + i * 0.62, 0.20, RAIL_Z); dummy.rotation.y = (rnd() - 0.5) * 0.03; dummy.updateMatrix(); sleepers.setMatrixAt(i, dummy.matrix); }
  sleepers.receiveShadow = true; outdoor.add(sleepers);
  const railM = mat("#b9bec6", 0.28, { metalness: 0.9 });
  for (const dz of [-0.72, 0.72]) {
    outdoor.add(mesh(new THREE.BoxGeometry(46, 0.13, 0.09), railM, 0, 0.32, RAIL_Z + dz, false, true));
    outdoor.add(mesh(new THREE.BoxGeometry(46, 0.04, 0.20), mat("#6b4a2e", 0.9), 0, 0.245, RAIL_Z + dz, false));
  }
  // kerikil bervolume dekat perlintasan
  const stones = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.055, 0), mat("#8f867c", 0.95, { flatShading: true }), 220);
  for (let i = 0; i < 220; i++) {
    dummy.position.set(ROAD_X - 4 + rnd() * 8, 0.17 + rnd() * 0.05, RAIL_Z - 1.1 + rnd() * 2.2);
    dummy.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
    const sc = 0.6 + rnd() * 1.1; dummy.scale.set(sc, sc * 0.7, sc); dummy.updateMatrix(); stones.setMatrixAt(i, dummy.matrix);
  }
  dummy.scale.set(1, 1, 1); outdoor.add(stones);
  // rumput tuft instanced
  const tufts = new THREE.InstancedMesh(new THREE.ConeGeometry(0.075, 0.22, 6), mat("#4c8f36", 0.95, { flatShading: true }), 260);
  for (let i = 0; i < 260; i++) {
    let x = -11 + rnd() * 24, z = 4.5 - rnd() * 17;
    if (Math.abs(x - ROAD_X) < 1.8 || Math.abs(z - RAIL_Z) < 1.5 || (x < 1.3 && x > -6.4 && z > -2.3 && z < 3.9)) { x -= 7.5; z -= 3.0; }
    dummy.position.set(x, 0.14, z); dummy.rotation.set((rnd() - 0.5) * 0.3, rnd() * 3, (rnd() - 0.5) * 0.3);
    const sc = 0.7 + rnd() * 1.2; dummy.scale.set(sc, sc, sc); dummy.updateMatrix(); tufts.setMatrixAt(i, dummy.matrix);
  }
  dummy.scale.set(1, 1, 1); outdoor.add(tufts);

  // KIOS PANGKAS (lokasi utama) di kiri, menghadap kamera/jalan
  const kiosk = new THREE.Group(); kiosk.position.set(-2.85, 0, -0.55); kiosk.rotation.y = 0.16;
  const kwall = matTex(wallTex("#f2e3c2"));
  const kbody = mesh(new THREE.BoxGeometry(3.3, 2.55, 2.4), kwall, 0, 1.275, -0.7, true, true);
  const kroof = prismRoof(3.9, 1.05, 3.4, matTex(roofTex("#b84a32"))); kroof.position.set(0, 2.55, -0.45); kroof.rotation.y = Math.PI / 2;
  kiosk.add(kbody, kroof);
  // teras terbuka: tiang + awning miring
  const postM = mat("#7a5636", 0.85);
  for (const sx of [-1.45, 1.45]) kiosk.add(mesh(new THREE.CylinderGeometry(0.06, 0.07, 2.25, 10), postM, sx, 1.125, 1.35));
  const awn = mesh(new THREE.BoxGeometry(3.5, 0.07, 1.9), matTex(clothTex("stripes", "#2e7d6b", "#f4ead6")), 0, 2.38, 0.85);
  awn.rotation.x = 0.30; kiosk.add(awn);
  const porch = mesh(new THREE.BoxGeometry(3.6, 0.12, 2.2), mat("#a98a64", 0.95), 0, 0.06, 0.75, false, true);
  kiosk.add(porch);
  // papan nama bergambar gunting (tanpa label atas narasi)
  const sign = mesh(new THREE.BoxGeometry(2.3, 0.62, 0.08), matTex(canvasTex("papan-pangkas", 512, 140, (c, w, h) => {
    c.fillStyle = "#fdf6e3"; c.fillRect(0, 0, w, h);
    c.strokeStyle = "#2e7d6b"; c.lineWidth = 10; c.strokeRect(6, 6, w - 12, h - 12);
    c.fillStyle = "#22384c"; c.font = "bold 64px sans-serif"; c.textAlign = "center";
    c.fillText("PANGKAS RAMBUT", w / 2, 92);
    c.strokeStyle = "#c0392b"; c.lineWidth = 7;
    c.beginPath(); c.moveTo(38, 34); c.lineTo(84, 104); c.moveTo(84, 34); c.lineTo(38, 104); c.stroke();
    c.beginPath(); c.arc(34, 112, 11, 0, 7); c.arc(88, 112, 11, 0, 7); c.stroke();
  })), 0, 2.72, 0.62);
  kiosk.add(sign);
  // tiang barber pole berputar strip merah-biru
  const pole = mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.85, 16),
    matTex(canvasTex("barberpole", 128, 256, (c, w, h) => {
      c.fillStyle = "#f4f1ea"; c.fillRect(0, 0, w, h);
      c.fillStyle = "#c0392b";
      for (let i = -2; i < 7; i++) { c.save(); c.translate(0, i * 52); c.rotate(0.5); c.fillRect(-30, 0, w + 60, 22); c.restore(); }
      c.fillStyle = "#2e6da4";
      for (let i = -2; i < 7; i++) { c.save(); c.translate(0, i * 52 + 26); c.rotate(0.5); c.fillRect(-30, 0, w + 60, 22); c.restore(); }
    }, 1, 1)), 1.72, 1.55, 1.30);
  kiosk.add(pole);
  (kiosk as unknown as { pole: THREE.Mesh }).pole = pole;
  // cermin + rak botol di dinding teras
  const mirror = mesh(new THREE.BoxGeometry(0.85, 1.15, 0.06), mat("#bcd6e2", 0.12, { metalness: 0.55 }), -0.55, 1.55, 0.53, false);
  const mframe = mesh(new THREE.BoxGeometry(0.97, 1.27, 0.04), mat("#7a5636", 0.8), -0.55, 1.55, 0.50, false);
  kiosk.add(mframe, mirror);
  const shelf = mesh(new THREE.BoxGeometry(1.15, 0.06, 0.30), mat("#7a5636", 0.85), 0.75, 1.28, 0.62);
  kiosk.add(shelf);
  const bottleCols = ["#2e6da4", "#c0392b", "#2e7d6b", "#e8b13c", "#7d4a9e"];
  bottleCols.forEach((col, i) => {
    kiosk.add(mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.24, 10), mat(col, 0.35), 0.32 + i * 0.21, 1.43, 0.62, false));
    kiosk.add(mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.07, 8), mat("#22252a", 0.6), 0.32 + i * 0.21, 1.585, 0.62, false));
  });
  // jendela samping kios (sisi terlihat)
  kiosk.add(mesh(new THREE.BoxGeometry(0.06, 0.8, 0.9), mat("#2c4256", 0.25), 1.66, 1.6, -0.7, false));
  outdoor.add(kiosk);
  const chairKiosk = barberChair(); chairKiosk.position.set(-2.55, 0.12, 0.55); chairKiosk.rotation.y = 0.85;
  outdoor.add(chairKiosk);
  const bench = mesh(new THREE.BoxGeometry(1.5, 0.09, 0.42), mat("#8a6a42", 0.9), -4.15, 0.48, 0.75);
  outdoor.add(bench);
  for (const sx of [-0.6, 0.6]) outdoor.add(mesh(new THREE.BoxGeometry(0.09, 0.45, 0.38), mat("#6b4a2e", 0.9), -4.15 + sx, 0.23, 0.75));
  const jarKiosk = jar(); jarKiosk.group.position.set(-1.92, 1.31, 0.12); jarKiosk.group.scale.setScalar(0.78); outdoor.add(jarKiosk.group);
  const tableK = mesh(new THREE.BoxGeometry(1.1, 0.07, 0.6), mat("#8a6a42", 0.9), -1.75, 0.78, 0.55, true, true);
  outdoor.add(tableK);
  for (const sx of [-0.45, 0.45]) for (const sz of [-0.22, 0.22])
    outdoor.add(mesh(new THREE.BoxGeometry(0.07, 0.75, 0.07), mat("#6b4a2e", 0.9), -1.75 + sx, 0.38, 0.55 + sz));

  // rumah kampung latar berlapis + pohon + bukit + awan
  const houseSpecs: [number, number, number, string, string, number][] = [
    [-7.5, -7.5, 0.3, "#f2e3c2", "#b84a32", 1], [-3.4, -8.6, -0.15, "#e8d8b8", "#9c4a2e", 1.15],
    [1.2, -9.4, 0.1, "#dfe8d8", "#b84a32", 1], [5.6, -8.2, -0.25, "#f6e8cc", "#8a5a3a", 1.1],
    [9.5, -9.8, 0.2, "#e8dcc4", "#a63e2c", 1.2], [-10.5, -11, 0.4, "#efe0c0", "#9c4a2e", 1.3],
    [7.8, -5.6, -0.5, "#f2e3c2", "#b84a32", 0.9], [-8.6, -4.6, 0.55, "#e2ecd8", "#8a5a3a", 0.85],
  ];
  for (const [x, z, ry, wall, roof, sc] of houseSpecs) {
    const h = house(3.2, 2.4, 2.8, wall, roof); h.position.set(x, 0, z); h.rotation.y = ry; h.scale.setScalar(sc); outdoor.add(h);
  }
  const treeSpots: [number, number, number][] = [
    [-5.6, 1.9, 1.15], [-6.4, -3.4, 1.3], [4.9, 0.6, 1.05], [6.2, -4.4, 1.25], [-1.2, -6.2, 1.2],
    [3.4, -6.8, 1.35], [-9.5, -1.5, 1.4], [10.5, -2.5, 1.3], [6.6, 4.4, 0.95], [-5.0, -6.0, 1.1],
  ];
  for (const [x, z, sc] of treeSpots) { const t = tree(sc, 24); t.position.set(x, 0, z); outdoor.add(t); }
  for (const [x, z, sc] of [[-4.6, 2.6, 1], [0.2, 2.9, 0.8], [4.0, -0.9, 0.9], [-0.6, -4.3, 1], [3.6, 2.2, 0.75]] as [number, number, number][]) {
    const b = bush(sc); b.position.set(x, 0, z); outdoor.add(b);
  }
  // pagar bambu foreground kiri + tiang listrik
  const fenceM = mat("#c2a468", 0.9);
  for (let i = 0; i < 9; i++) outdoor.add(mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.95, 8), fenceM, -6.2 + i * 0.42, 0.48, 3.1 - i * 0.05));
  for (const fy of [0.35, 0.75]) {
    const rail = mesh(new THREE.CylinderGeometry(0.028, 0.028, 3.6, 8), fenceM, -4.55, fy, 2.9);
    rail.rotation.z = Math.PI / 2; rail.rotation.y = 0.12; outdoor.add(rail);
  }
  for (const px of [-6.5, 6.8]) {
    outdoor.add(mesh(new THREE.CylinderGeometry(0.07, 0.09, 5.2, 10), mat("#6b5a48", 0.95), px, 2.6, -4.6));
    const cross = mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.5, 8), mat("#6b5a48", 0.95), px, 4.85, -4.6);
    cross.rotation.z = Math.PI / 2; outdoor.add(cross);
  }
  const hillM = mat("#7fa8c9", 1, { flatShading: true });
  for (const [x, z, r, h] of [[-16, -26, 13, 5.5], [4, -30, 17, 7], [20, -25, 12, 5]] as [number, number, number, number][]) {
    const hill = mesh(new THREE.SphereGeometry(r, 20, 12), hillM, x, -r + h, z, false);
    hill.scale.y = 0.55; outdoor.add(hill);
  }
  const clouds: THREE.Group[] = [];
  const cloudM = mat("#ffffff", 1, { flatShading: true });
  for (let i = 0; i < 6; i++) {
    const cl = new THREE.Group();
    for (let j = 0; j < 7; j++) {
      const b = mesh(new THREE.IcosahedronGeometry(0.7 + rnd() * 0.9, 1), cloudM, (j - 3) * 0.85 + rnd() * 0.4, rnd() * 0.5, rnd() * 0.8, false);
      b.scale.y = 0.55; cl.add(b);
    }
    cl.position.set(-16 + i * 6.5 + rnd() * 3, 9.5 + rnd() * 3, -20 - rnd() * 8);
    outdoor.add(cl); clouds.push(cl);
  }
  // rambu perlintasan silang (crossbuck) tanpa palang
  const signPost = new THREE.Group(); signPost.position.set(3.55, 0, -0.85);
  signPost.add(mesh(new THREE.CylinderGeometry(0.04, 0.05, 2.9, 10), mat("#8b9299", 0.5, { metalness: 0.5 }), 0, 1.45, 0));
  for (const r of [0.7, -0.7]) {
    const blade = mesh(new THREE.BoxGeometry(1.05, 0.17, 0.04), mat("#f2efe8", 0.6), 0, 2.75, 0.03);
    blade.rotation.z = r; signPost.add(blade);
  }
  outdoor.add(signPost);

  const tr = train(); tr.group.position.set(30, 0.30, RAIL_Z); outdoor.add(tr.group);
  const mo = motor("#c0392b"); mo.group.position.set(ROAD_X - 0.7, 0, 6); outdoor.add(mo.group);
  const ca = car("#3a7bd5"); ca.group.position.set(ROAD_X + 0.75, 0, 8); outdoor.add(ca.group);
  const an = car("#e8b13c", true); an.group.position.set(ROAD_X + 0.75, 0, 9); outdoor.add(an.group);
  const speaker = speakerPole(); speaker.group.position.set(0.15, 0, -0.75); outdoor.add(speaker.group);
  const speaker2 = speakerPole(); speaker2.group.position.set(3.45, 0, -4.15); speaker2.group.rotation.y = Math.PI; outdoor.add(speaker2.group);
  const barr = barrier(); barr.group.position.set(3.55, 0, -0.95); barr.group.rotation.y = Math.PI; outdoor.add(barr.group);

  // RUANG PANTI di x=40: sudut ruangan dua dinding + lantai perspektif
  const room = new THREE.Group(); room.position.set(40, 0, 0); root.add(room);
  const floor = mesh(new THREE.PlaneGeometry(11, 9), matTex(canvasTex("lantai-panti", 256, 256, (c, w, h) => {
    c.fillStyle = "#d9c9a8"; c.fillRect(0, 0, w, h);
    c.strokeStyle = "#b3a07c"; c.lineWidth = 3;
    for (let i = 0; i <= 4; i++) { c.beginPath(); c.moveTo(i * 64, 0); c.lineTo(i * 64, h); c.stroke(); c.beginPath(); c.moveTo(0, i * 64); c.lineTo(w, i * 64); c.stroke(); }
  }, 4, 4), 0.9), 0, 0.01, 0, false, true);
  floor.rotation.x = -Math.PI / 2; room.add(floor);
  const backWall = mesh(new THREE.BoxGeometry(11, 3.6, 0.18), matTex(wallTex("#f6ecd4")), 0, 1.8, -3.4, false, true);
  const sideWall = mesh(new THREE.BoxGeometry(0.18, 3.6, 9), matTex(wallTex("#eef0dc")), -3.9, 1.8, 0, false, true);
  room.add(backWall, sideWall);
  // jendela dinding belakang + samping, cahaya masuk
  const winGlow = mat("#cfe8f5", 0.3, { emissive: 0xbfe0f2, emissiveIntensity: 0.5 });
  for (const wx of [-2.4, 0.2, 2.8]) {
    room.add(mesh(new THREE.BoxGeometry(1.25, 1.5, 0.08), mat("#7a5636", 0.8), wx, 2.05, -3.28, false));
    room.add(mesh(new THREE.BoxGeometry(1.08, 1.34, 0.09), winGlow, wx, 2.05, -3.27, false));
    room.add(mesh(new THREE.BoxGeometry(0.06, 1.34, 0.10), mat("#7a5636", 0.8), wx, 2.05, -3.26, false));
  }
  room.add(mesh(new THREE.BoxGeometry(0.08, 1.4, 1.6), winGlow, -3.78, 2.05, -0.8, false));
  // spanduk polos warna + bendera kecil segitiga
  const banner = mesh(new THREE.BoxGeometry(3.6, 0.62, 0.05), matTex(clothTex("stripes", "#2e7d6b", "#f0c94a")), 0.2, 3.05, -3.27, false);
  room.add(banner);
  const flagCols = ["#d63a2e", "#f0c94a", "#2e6da4", "#2e7d6b", "#e87ab0"];
  for (let i = 0; i < 12; i++) {
    const tri = mesh(new THREE.ConeGeometry(0.11, 0.30, 3), mat(flagCols[i % 5], 0.85), -3.3 + i * 0.6, 2.62 - Math.sin(i / 11 * Math.PI) * 0.18, -3.2, false);
    tri.rotation.x = Math.PI; tri.scale.z = 0.25; room.add(tri);
  }
  // tempat tidur / bangku / meja / lemari
  for (const [bx, bz] of [[-2.9, -2.6], [3.1, -2.6]] as [number, number][]) {
    const bed = new THREE.Group(); bed.position.set(bx, 0, bz);
    bed.add(mesh(new THREE.BoxGeometry(1.9, 0.32, 0.95), mat("#8a6a42", 0.9), 0, 0.30, 0));
    bed.add(mesh(new THREE.BoxGeometry(1.82, 0.18, 0.88), matTex(clothTex("plaid", "#7fb3d5", "#f4ead6")), 0, 0.55, 0));
    bed.add(mesh(new THREE.BoxGeometry(0.5, 0.14, 0.6), mat("#fdf6e3", 0.9), -0.6, 0.70, 0));
    room.add(bed);
  }
  const tableR = mesh(new THREE.BoxGeometry(1.7, 0.08, 0.8), mat("#8a6a42", 0.9), 2.6, 0.76, -1.2, true, true);
  room.add(tableR);
  for (const sx of [-0.75, 0.75]) for (const sz of [-0.3, 0.3])
    room.add(mesh(new THREE.BoxGeometry(0.08, 0.74, 0.08), mat("#6b4a2e", 0.9), 2.6 + sx, 0.37, -1.2 + sz));
  const cabinet = mesh(new THREE.BoxGeometry(1.1, 2.0, 0.5), mat("#7a5636", 0.85), -3.25, 1.0, -2.9);
  room.add(cabinet);
  const chairRoom = barberChair(); chairRoom.position.set(0.1, 0, -0.7); chairRoom.rotation.y = 0.3; room.add(chairRoom);
  const wheelRoom = wheelchair(); wheelRoom.position.set(-1.7, 0, -0.55); wheelRoom.rotation.y = 0.25; room.add(wheelRoom);
  for (let i = 0; i < 4; i++) {
    const ch = simpleChair(["#2e6da4", "#c0392b", "#2e7d6b", "#e8b13c"][i]);
    ch.position.set(1.9 + (i % 2) * 0.85, 0, 0.55 + Math.floor(i / 2) * 0.95); ch.rotation.y = -0.5; room.add(ch);
  }
  const plant = bush(0.9); plant.position.set(-3.3, 0, 1.6); room.add(plant);
  room.add(mesh(new THREE.CylinderGeometry(0.26, 0.20, 0.4, 14), mat("#b85c38", 0.9), -3.3, 0.2, 1.6));

  return {
    root, outdoor, room,
    trainG: tr.group, trainWheels: tr.wheels,
    motorG: mo.group, motorWheels: mo.wheels,
    carG: ca.group, carWheels: ca.wheels,
    angkotG: an.group,
    speaker, speaker2, barrier: barr,
    chairKiosk, chairRoom, wheelRoom, jarKiosk, clouds,
    lampMats: [speaker.lamp.material as THREE.MeshStandardMaterial, speaker2.lamp.material as THREE.MeshStandardMaterial],
  };
}
