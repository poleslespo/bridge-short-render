// Tekstur kanvas prosedural yang MEMBUNGKUS geometri 3D (UV wrap silinder/kapsul).
import * as THREE from "three";

const cnv = (w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void) => {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const g = c.getContext("2d")!; draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
};
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

export const batikTex = (base: string, motif: string, accent: string) => cnv(256, 256, (g, w, h) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  g.strokeStyle = motif; g.lineWidth = 3;
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
    const cx = x * 64 + 32, cy = y * 64 + 32;
    g.beginPath(); g.arc(cx, cy, 20, 0, 7); g.stroke();
    g.beginPath(); g.arc(cx, cy, 11, 0, 7); g.stroke();
    g.fillStyle = accent; g.beginPath(); g.arc(cx, cy, 4.5, 0, 7); g.fill();
    g.fillStyle = motif;
    for (const [dx, dy] of [[-26, 0], [26, 0], [0, -26], [0, 26]]) { g.beginPath(); g.arc(cx + dx, cy + dy, 3.5, 0, 7); g.fill(); }
  }
  g.fillStyle = "rgba(0,0,0,0.08)";
  for (let i = 0; i < 500; i++) g.fillRect(rnd() * w, rnd() * h, 2, 2);
});

export const sarungTex = (a: string, b: string, line: string) => cnv(256, 256, (g, w, h) => {
  g.fillStyle = a; g.fillRect(0, 0, w, h); g.fillStyle = b;
  for (let i = 0; i < 4; i++) { g.fillRect(i * 64, 0, 30, h); g.fillRect(0, i * 64, w, 30); }
  g.fillStyle = line;
  for (let i = 0; i < 4; i++) { g.fillRect(i * 64 + 30, 0, 4, h); g.fillRect(0, i * 64 + 30, w, 4); }
});

export const stripeTex = (base: string, stripe: string) => cnv(128, 128, (g, w, h) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h); g.fillStyle = stripe;
  for (let i = 0; i < 4; i++) g.fillRect(0, i * 32 + 14, w, 5);
  g.fillStyle = "rgba(255,255,255,0.10)"; for (let i = 0; i < 200; i++) g.fillRect(rnd() * w, rnd() * h, 2, 2);
});

export const groundTex = (kind: "grass" | "dirt" | "asphalt" | "tile" | "sand") => cnv(512, 512, (g, w, h) => {
  const base = { grass: "#6fae4e", dirt: "#c29c6a", asphalt: "#565b60", tile: "#cfc4ae", sand: "#c9b183" }[kind];
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  if (kind === "grass") {
    for (let i = 0; i < 2600; i++) { g.fillStyle = ["#5d9c40", "#7fbc58", "#8fbf62", "#679e45"][i % 4]; g.fillRect(rnd() * w, rnd() * h, 3, 7); }
    for (let i = 0; i < 26; i++) { g.fillStyle = "rgba(150,116,72,0.35)"; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 14 + rnd() * 30, 8 + rnd() * 16, rnd() * 3, 0, 7); g.fill(); }
  } else if (kind === "dirt" || kind === "sand") {
    for (let i = 0; i < 2200; i++) { g.fillStyle = ["rgba(0,0,0,0.13)", "rgba(255,240,210,0.16)", "rgba(90,60,30,0.20)"][i % 3]; g.beginPath(); g.arc(rnd() * w, rnd() * h, 1 + rnd() * 4, 0, 7); g.fill(); }
  } else if (kind === "asphalt") {
    for (let i = 0; i < 2400; i++) { g.fillStyle = i % 2 ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.16)"; g.fillRect(rnd() * w, rnd() * h, 3, 3); }
  } else {
    g.strokeStyle = "rgba(90,75,55,0.55)"; g.lineWidth = 4;
    for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 128, 0); g.lineTo(i * 128, h); g.stroke(); g.beginPath(); g.moveTo(0, i * 128); g.lineTo(w, i * 128); g.stroke(); }
    for (let i = 0; i < 300; i++) { g.fillStyle = "rgba(0,0,0,0.06)"; g.fillRect(rnd() * w, rnd() * h, 4, 4); }
  }
});

export const wallTex = (base: string) => cnv(256, 256, (g, w, h) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(90,70,50,${0.04 + rnd() * 0.07})`; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 12 + rnd() * 42, 8 + rnd() * 26, 0, 0, 7); g.fill(); }
  g.fillStyle = "rgba(70,55,40,0.18)"; g.fillRect(0, h - 26, w, 26);
});

export const roofTex = (base: string) => cnv(256, 256, (g, w, h) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let y = 0; y < 8; y++) {
    g.fillStyle = "rgba(0,0,0,0.28)"; g.fillRect(0, y * 32 + 26, w, 6);
    g.fillStyle = "rgba(255,255,255,0.13)"; g.fillRect(0, y * 32, w, 5);
    g.fillStyle = "rgba(0,0,0,0.18)";
    for (let x = 0; x < 8; x++) g.fillRect(x * 32 + (y % 2) * 16, y * 32, 4, 32);
  }
});

export const woodTex = () => cnv(256, 128, (g, w, h) => {
  g.fillStyle = "#8a6238"; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 46; i++) { g.strokeStyle = `rgba(60,38,18,${0.15 + rnd() * 0.25})`; g.lineWidth = 1 + rnd() * 2; g.beginPath(); const y = rnd() * h; g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + 5 - rnd() * 10, w * 0.7, y + 5 - rnd() * 10, w, y); g.stroke(); }
});

export const shutterTex = () => cnv(256, 256, (g, w, h) => {
  g.fillStyle = "#7d8a90"; g.fillRect(0, 0, w, h);
  for (let y = 0; y < 16; y++) { g.fillStyle = "rgba(255,255,255,0.20)"; g.fillRect(0, y * 16, w, 4); g.fillStyle = "rgba(0,0,0,0.30)"; g.fillRect(0, y * 16 + 11, w, 5); }
});

export const boardTex = (text: string, sub: string) => cnv(512, 256, (g, w, h) => {
  g.fillStyle = "#14532d"; g.fillRect(0, 0, w, h);
  g.strokeStyle = "#f5d76e"; g.lineWidth = 10; g.strokeRect(14, 14, w - 28, h - 28);
  g.fillStyle = "#ffffff"; g.textAlign = "center"; g.font = "bold 92px sans-serif";
  g.fillText(text, w / 2, 128);
  g.font = "bold 40px sans-serif"; g.fillStyle = "#f5d76e"; g.fillText(sub, w / 2, 196);
});

export const ambulanceTex = () => cnv(512, 256, (g, w, h) => {
  g.fillStyle = "#f4f6f7"; g.fillRect(0, 0, w, h);
  g.fillStyle = "#d32f2f"; g.fillRect(0, 150, w, 34);
  g.fillRect(70, 44, 26, 78); g.fillRect(44, 70, 78, 26);
  g.fillStyle = "#14532d"; g.font = "bold 54px sans-serif"; g.textAlign = "center";
  g.fillText("AMBULANS", 320, 104);
});

export const mat = (color: string, rough = 0.85) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0 });
export const matTex = (t: THREE.Texture, rx = 1, ry = 1, rough = 0.88) => {
  const c = t.clone(); c.needsUpdate = true; c.repeat.set(rx, ry);
  return new THREE.MeshStandardMaterial({ map: c, roughness: rough, metalness: 0 });
};
