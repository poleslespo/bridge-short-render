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
  "day","day","day","day","day",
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
  // v2: kamera ditarik mundur + pan BESAR dibuang (penyebab aktor/papan/grafik
  // kepotong tepi di v1, mis. beat2/8/16). Gerak = drift kecil saja.
  1: [C([1.9,1.7,10.4],[-0.45,1.05,3.45],47,0.01), C([1.65,1.64,10.0],[-0.42,1.03,3.5],47), "pan"],
  2: [C([-0.7,2.0,12.8],[0.1,1.05,3.7],48,-0.01), C([0.55,2.05,12.6],[0.15,1.04,3.65],48,0.01), "pan"],
  3: [C([-1.3,2.0,11.8],[-0.1,1.0,3.3],48,-0.01), C([-1.05,1.94,11.4],[-0.06,0.98,3.35],48), "pan"],
  4: [C([-7.6,10.4,20.8],[0.0,0.8,-2.6],46,-0.012), C([-6.4,9.4,19.4],[0.1,0.85,-2.4],46,0.006), "pan"],
  5: [C([-1.9,2.6,11.4],[0.0,1.0,0.8],50,-0.01), C([-1.6,2.5,11.0],[0.05,0.98,0.85],50,0.008), "pan"],
  6: [C([0.3,4.6,11.6],[0,0.85,0.5],47,-0.008), C([-0.2,4.4,11.2],[0.05,0.85,0.55],47,0.008), "pan"],
  7: [C([2.2,1.9,12.2],[-0.1,1.05,3.6],48,0.01), C([1.95,1.84,11.8],[-0.06,1.04,3.65],48), "pan"],
  8: [C([-0.7,2.8,11.6],[0.0,0.9,0.9],48,-0.01), C([0.65,2.72,11.4],[0.05,0.88,0.95],48,0.01), "pan"],
  9: [C([3.7,3.0,15.4],[-0.2,1.1,2.2],48,-0.01), C([3.2,2.85,14.8],[-0.14,1.08,2.35],48,0.008), "pan"],
  10: [C([1.9,2.0,11.8],[-0.1,1.0,3.5],48,0.01), C([1.65,1.94,11.4],[-0.06,0.98,3.55],48), "pan"],
  11: [C([-2.0,2.4,10.8],[0.15,0.95,3.3],47,-0.01), C([-1.75,2.32,10.4],[0.19,0.93,3.35],47), "pan"],
  12: [C([-3.3,2.3,13.8],[0.2,1.05,2.8],49,0.01), C([-2.95,2.22,13.3],[0.25,1.02,2.9],49,-0.008), "pan"],
  13: [C([2.1,2.6,11.0],[0.0,0.98,0.8],48,0.01), C([1.8,2.5,10.6],[0.05,0.96,0.85],48), "pan"],
  14: [C([-2.7,2.9,12.4],[0.1,0.95,0.8],49,-0.01), C([-2.35,2.78,12.0],[0.15,0.93,0.85],49,0.008), "pan"],
  15: [C([1.7,1.85,11.0],[-0.15,1.02,3.45],47,0.01), C([1.45,1.78,10.6],[-0.11,1.0,3.5],47), "pan"],
  16: [C([-2.5,2.25,13.2],[0.0,1.02,3.2],48,-0.01), C([-2.05,2.18,12.8],[0.05,1.0,3.3],48,0.01), "pan"],
  17: [C([1.8,1.95,10.8],[-0.2,1.05,3.3],47,-0.01), C([1.55,1.88,10.4],[-0.16,1.03,3.35],47), "pan"],
  18: [C([6.9,8.8,19.8],[-0.1,0.85,-2.2],46,0.012), C([5.9,7.9,18.6],[0.0,0.88,-2.0],46,-0.006), "pan"],
  19: [C([-3.7,3.7,16.2],[0.05,0.9,1.9],48,-0.01), C([-3.25,3.52,15.6],[0.11,0.88,2.0],48,0.008), "pan"],
  20: [C([-6.1,7.8,18.8],[0.1,0.8,-1.8],46,-0.01), C([-5.1,7.0,17.6],[0.18,0.82,-1.6],46,0.006), "pan"],
  21: [C([2.0,1.9,11.4],[-0.2,1.0,3.45],47,0.01), C([1.75,1.84,11.0],[-0.16,0.98,3.5],47), "pan"],
  22: [C([-2.3,2.5,11.0],[0.15,0.98,0.85],48,-0.01), C([-2.0,2.42,10.6],[0.19,0.96,0.9],48), "pan"],
  23: [C([2.4,2.4,11.4],[-0.1,0.98,0.85],48,0.01), C([2.1,2.32,11.0],[-0.05,0.96,0.9],48), "pan"],
  24: [C([-2.9,2.5,13.4],[0.15,1.0,2.6],48,-0.01), C([-2.5,2.4,12.9],[0.19,0.98,2.7],48,0.008), "pan"],
  25: [C([2.3,2.9,15.4],[-0.1,1.0,0.6],47,-0.008), C([2.9,4.9,19.4],[-0.15,0.92,-0.4],47,0.01), "pan"],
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
