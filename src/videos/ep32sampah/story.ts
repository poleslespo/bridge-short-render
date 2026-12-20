// Ep.31 Cuci Negeri Naku, Ambon — 25 beat 1:1 baris naskah.
// TANPA label atas/tulisan in-scene (aturan Ep.26): caption karaoke bawah saja.
// View variatif tiap beat: aerial kampung pesisir / close tifa-sirih-batu /
// low jalan / medium rumah soa / wide baileo / gereja & pelabuhan malam.
import { FPS, TOTAL, LINES, BEAT_START, BEAT_FRAMES, beatAt, beatLocal } from "./timing";
export { FPS, TOTAL, beatAt, beatLocal };
export const D0 = 0;
export type V3 = [number, number, number];
export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 4;
export const ramp = (u: number, u0: number, du: number) => smooth((u - u0) / du);

export type Light = "day" | "golden" | "night";
export type SetName = "kampung" | "baileo" | "rumahsoa" | "parigi" | "jalan" | "gereja" | "pelabuhan";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: SetName; tau: (t: number) => number };
const LIGHTS_BEAT: Light[] = [
  "day","day","day","day","day","day","day","day","day","day",
  "day","day","day","day","day","day","day","day","day","day",
  "day","day","day","golden","golden",
];
const SETS_BEAT: SetName[] = [
  "baileo","jalan","baileo","kampung","rumahsoa","rumahsoa","jalan","rumahsoa","jalan","baileo",
  "baileo","jalan","rumahsoa","rumahsoa","baileo","baileo","baileo","kampung","baileo","kampung",
  "baileo","rumahsoa","rumahsoa","baileo","kampung",
];
export const SHOTS: ShotDef[] = LINES.map((_, i) => ({
  id: i + 1, a: BEAT_START[i], b: BEAT_START[i] + BEAT_FRAMES[i],
  light: LIGHTS_BEAT[i], set: SETS_BEAT[i], tau: (t: number) => t,
}));
export const FLASH_AT = 99999;
export const shotAt = (f: number) => SHOTS[beatAt(f) - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => [{ id: beatAt(f), alpha: 1 }];

export type Cam = { pos: V3; look: V3; fov: number; roll: number };
type Shot = Partial<Cam> & { pos: V3; look: V3 };
const mix = (a: Cam, b: Cam, k: number): Cam => ({
  pos: a.pos.map((v, i) => v + (b.pos[i] - v) * k) as V3,
  look: a.look.map((v, i) => v + (b.look[i] - v) * k) as V3,
  fov: a.fov + (b.fov - a.fov) * k, roll: a.roll + (b.roll - a.roll) * k,
});
const full = (c: Shot): Cam => ({ fov: 44, roll: 0, ...c });
const pushK = (lf: number, rate: number) => Math.exp(-rate * Math.max(0, lf));
const dolly = (pos: V3, look: V3, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos: [look[0] + (pos[0] - look[0]) * k, look[1] + (pos[1] - look[1]) * k, look[2] + (pos[2] - look[2]) * k], look, ...rest });

// Geografi set (kamera di +z menatap -z):
// jalan: aspal tengah x -2,2..2,2 z 14..-18, selokan x=2,55, rumah x=+-6,8,
//   baileo jauh z=-16, bukit+laut latar. Aktor kerja di x -2..2, z 1..5.
// kampung: jalan tengah, rumah dua sisi naik lereng, baileo tengah-belakang
//   z=-9, gereja kanan-belakang, bukit hijau + teluk latar.
// baileo: panggung y0,55 z -7..-2, tiang+atap sirap curam, halaman z -1..8,
//   deret batu teung z=0,6 x -2,6..2,6 (beat 15 close di batu tengah).
// rumahsoa: lantai panggung y0,35, dinding belakang z=-3,2, tikar tengah
//   z=0,4, atap overhang y3,4, tiang teras x=+-3,2 z=2,4.
// parigi: sumur batu pusat (0,0,0) r1,15 tinggi 0,95, tiang+palang y2,5,
//   timba tali di tengah; pohon kelapa + rumah latar.
// gereja: badan z=-6, menara lonceng kiri x=-3,4 (lonceng y4,6), pohon
//   Natal kanan x=3,6, halaman depan.
// pelabuhan: dermaga z 2..8, laut z<-2, kapal besar z=-17, lampu dermaga.
type CamDef = [Shot, Shot, "reframe" | "pan"];
const C = (pos: V3, look: V3, fov = 47, roll = 0): Shot => ({ pos, look, fov, roll });
const CAMS: Record<number, CamDef> = {
  1: [C([2.2,1.65,8.2],[-0.55,1.05,3.4],46,0.01), C([1.85,1.58,7.8],[-0.5,1.03,3.45],46), "pan"],
  2: [C([-3.4,1.7,10.6],[0.15,1.1,3.6],48,-0.01), C([2.8,1.8,10.8],[0.25,1.08,3.5],48,0.01), "pan"],
  3: [C([-2.5,1.8,8.6],[0.1,1.0,3.3],47,-0.01), C([-2.1,1.72,8.2],[0.15,0.98,3.35],47), "pan"],
  4: [C([-8.6,10.5,19.5],[0.2,0.8,-3.5],46,-0.012), C([-6.4,9.2,17.8],[0.3,0.85,-3.2],46,0.006), "pan"],
  5: [C([-3.2,2.6,10.8],[0.05,0.95,0.7],50,-0.01), C([-2.7,2.45,10.2],[0.1,0.95,0.8],50,0.008), "pan"],
  6: [C([0.3,3.9,8.8],[0,0.85,0.5],46,-0.008), C([-0.25,3.65,8.4],[0.05,0.85,0.55],46,0.008), "pan"],
  7: [C([3.1,1.75,9.8],[-0.3,1.1,3.5],48,0.01), C([2.6,1.68,9.4],[-0.25,1.08,3.55],48), "pan"],
  8: [C([-2.9,2.5,7.6],[0.1,0.9,0.9],47,-0.01), C([2.4,2.4,7.8],[0.15,0.88,0.95],47,0.01), "pan"],
  9: [C([4.6,2.8,14.2],[-0.3,1.15,1.8],48,-0.01), C([3.9,2.6,13.4],[-0.2,1.12,2.0],48,0.008), "pan"],
  10: [C([2.4,1.7,8.4],[-0.35,1.0,3.35],46,0.01), C([2.05,1.62,8.0],[-0.3,0.98,3.4],46), "pan"],
  11: [C([-2.2,2.15,7.4],[0.25,0.95,3.2],46,-0.01), C([-1.9,2.05,7.1],[0.28,0.93,3.25],46), "pan"],
  12: [C([-4.3,2.2,12.4],[0.3,1.05,2.6],49,0.01), C([-3.7,2.1,11.8],[0.35,1.02,2.7],49,-0.008), "pan"],
  13: [C([2.5,2.4,8.6],[-0.2,0.95,0.8],47,0.01), C([2.15,2.3,8.2],[-0.15,0.93,0.85],47), "pan"],
  14: [C([-3.4,2.7,10.4],[0.1,0.95,0.8],49,-0.01), C([-2.9,2.55,9.9],[0.15,0.93,0.85],49,0.008), "pan"],
  15: [C([1.9,1.6,7.6],[-0.4,1.05,3.35],45,0.01), C([1.65,1.53,7.3],[-0.36,1.03,3.4],45), "pan"],
  16: [C([-3.8,2.0,10.6],[0.25,1.05,3.1],48,-0.01), C([3.2,2.1,10.8],[0.1,1.02,3.2],48,0.01), "pan"],
  17: [C([2.6,1.85,9.0],[-0.3,1.02,3.3],47,-0.01), C([2.25,1.78,8.6],[-0.26,1.0,3.35],47), "pan"],
  18: [C([7.8,8.6,18.6],[-0.2,0.85,-2.6],46,0.012), C([6.2,7.6,17.2],[-0.1,0.88,-2.4],46,-0.006), "pan"],
  19: [C([-4.4,3.4,13.6],[0.15,0.9,1.6],48,-0.01), C([-3.8,3.2,13.0],[0.2,0.88,1.7],48,0.008), "pan"],
  20: [C([-6.8,7.4,17.4],[0.1,0.8,-2.2],46,-0.01), C([-5.4,6.6,16.2],[0.18,0.82,-2.0],46,0.006), "pan"],
  21: [C([2.15,1.62,7.9],[-0.45,1.02,3.35],45,0.01), C([1.85,1.55,7.55],[-0.4,1.0,3.4],45), "pan"],
  22: [C([-2.6,2.3,8.8],[0.15,0.95,0.8],47,-0.01), C([-2.25,2.2,8.4],[0.18,0.93,0.85],47), "pan"],
  23: [C([2.7,2.2,9.2],[-0.25,0.95,0.8],47,0.01), C([2.35,2.1,8.8],[-0.2,0.93,0.85],47), "pan"],
  24: [C([-3.6,2.4,12.2],[0.2,1.0,2.4],48,-0.01), C([-3.1,2.3,11.6],[0.24,0.98,2.5],48,0.008), "pan"],
  25: [C([3.2,3.2,15.6],[-0.15,1.0,-0.8],46,-0.008), C([4.6,6.4,20.6],[-0.2,0.9,-1.8],46,0.01), "pan"],
};
export const camAt = (id: number, f: number): Cam => {
  const { lf, u } = beatLocal(f);
  const [a, b, mode] = CAMS[id] ?? CAMS[1];
  const k = mode === "pan" ? glide(u) : glide(lf / 36);
  const base = mix(full(a), full(b), k);
  const dk = pushK(lf, 0.00045);
  return { ...base, pos: dolly(base.pos, base.look, dk).pos };
};

const DOF_BEAT = [5,4,5,2,4,5,4,5,4,5, 5,4,5,5,5,5,5,2,4,2, 5,5,5,4,2];
export const dofAt = (f: number): { cInf: number; focus?: (f: number) => V3 } => {
  const b = beatAt(f);
  // beat 23 kapal: fokus TEPAT di tokoh dermaga, DOF kecil — tokoh tajam
  if (b === 1) return { cInf: DOF_BEAT[0], focus: () => [-0.6, 1.15, 3.4] };
  return { cInf: DOF_BEAT[b - 1] ?? 10 };
};

export const CAPTIONS = LINES.map((line, i) => ({
  a: BEAT_START[i], b: BEAT_START[i] + BEAT_FRAMES[i], words: line.split(" "),
}));
export const captionAt = (f: number) => {
  const c = CAPTIONS[beatAt(f) - 1];
  const weights = c.words.map((w) => w.length + 2);
  const total = weights.reduce((s, w) => s + w, 0);
  let acc = c.a;
  const spans = c.words.map((w, i) => {
    const dur = ((c.b - c.a) * weights[i]) / total;
    const s = { w, a: acc, b: acc + dur };
    acc += dur;
    return s;
  });
  const idx = spans.findIndex((s) => f >= s.a && f < s.b);
  return { spans, active: idx < 0 ? spans.length - 1 : idx };
};
