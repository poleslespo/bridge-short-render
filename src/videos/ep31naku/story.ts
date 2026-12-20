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
  "day", "day", "day", "day", "day", "day", "day", "day", "day", "day",
  "day", "day", "day", "day", "day", "day", "day", "day", "golden", "golden",
  "golden", "night", "night", "night", "night",
];
const SETS_BEAT: SetName[] = [
  "jalan", "kampung", "jalan", "jalan", "rumahsoa", "rumahsoa", "kampung", "jalan", "jalan", "jalan",
  "baileo", "parigi", "parigi", "kampung", "baileo", "jalan", "jalan", "baileo", "kampung", "baileo",
  "kampung", "gereja", "pelabuhan", "gereja", "baileo",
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
  1: [C([3.45, 1.8, 11.7], [-0.45, 1.1, 2.55], 50, 0.012), C([2.75, 1.7, 11.1], [-0.35, 1.08, 2.6], 50, -0.008), "pan"],
  2: [C([-8.6, 10.5, 19.5], [0.2, 0.8, -3.5], 46, -0.012), C([-6.4, 9.2, 17.8], [0.3, 0.85, -3.2], 46, 0.006), "pan"],
  3: [C([-1.6, 1.95, 11.2], [0, 1.12, 3.6], 48, -0.01), C([1.4, 1.85, 11.4], [0.2, 1.1, 3.5], 48, 0.01), "pan"],
  4: [C([2.05, 1.6, 7.1], [-0.3, 1.22, 3.1], 45, 0.01), C([1.75, 1.52, 6.8], [-0.25, 1.2, 3.15], 45), "pan"],
  5: [C([-3.4, 2.7, 11.2], [0.05, 0.95, 0.7], 50, -0.01), C([-2.8, 2.5, 10.6], [0.1, 0.95, 0.8], 50, 0.008), "pan"],
  6: [C([0.3, 3.9, 8.8], [0, 0.85, 0.5], 46, -0.008), C([-0.25, 3.65, 8.4], [0.05, 0.85, 0.55], 46, 0.008), "pan"],
  7: [C([5.2, 2.6, 14.6], [-0.3, 1.25, -1.5], 48, -0.01), C([4.4, 2.4, 13.6], [-0.2, 1.2, -1.2], 48, 0.008), "pan"],
  8: [C([-3.6, 1.55, 9.2], [0.2, 1.3, 3.4], 47, 0.01), C([2.9, 1.65, 9.4], [0.35, 1.25, 3.3], 47, -0.01), "pan"],
  9: [C([2.3, 1.75, 10.0], [-0.25, 1.05, 3.5], 48, 0.012), C([1.8, 1.65, 9.6], [-0.2, 1.05, 3.55], 48, -0.006), "pan"],
  10: [C([-2.7, 1.95, 10.0], [0.05, 1.15, 3.7], 47, -0.01), C([2.3, 1.85, 10.2], [0.25, 1.12, 3.7], 47, 0.01), "pan"],
  11: [C([0.2, 4.1, 15.2], [0, 1.1, -1.2], 48), C([-0.6, 3.8, 14.3], [0.1, 1.08, -1.0], 48, 0.008), "pan"],
  12: [C([-4.1, 2.45, 9.9], [0.3, 1.0, 0.8], 49, 0.01), C([-3.6, 2.3, 9.4], [0.32, 0.98, 0.85], 49, -0.008), "pan"],
  13: [C([2.3, 2.7, 6.1], [0.15, 0.95, 0.5], 45, -0.01), C([2.0, 2.5, 5.8], [0.16, 0.92, 0.55], 45, 0.008), "pan"],
  14: [C([4.4, 2.2, 11.4], [-0.3, 1.1, 1.75], 49, -0.01), C([3.9, 2.05, 10.9], [-0.24, 1.08, 1.85], 49, 0.008), "pan"],
  15: [C([-2.9, 1.25, 8.6], [0.1, 0.82, 1.2], 46, 0.01), C([2.5, 1.4, 8.8], [0, 0.8, 1.25], 46, -0.01), "pan"],
  16: [C([-4.5, 2.75, 11.7], [0.3, 0.92, 2.7], 48, -0.012), C([3.9, 2.55, 11.3], [0.12, 0.9, 2.8], 48, 0.012), "pan"],
  17: [C([3.9, 2.0, 11.4], [-0.35, 1.1, 3.2], 48, -0.01), C([3.3, 1.9, 10.9], [-0.3, 1.08, 3.3], 48, 0.008), "pan"],
  18: [C([-2.45, 1.75, 7.9], [0.15, 1.28, 2.8], 45, 0.01), C([-2.15, 1.68, 7.6], [0.18, 1.25, 2.85], 45), "pan"],
  19: [C([0.1, 2.15, 11.5], [0, 1.12, 3.3], 47), C([-0.55, 2.05, 11.0], [0.05, 1.1, 3.35], 47, 0.008), "pan"],
  20: [C([-4.2, 3.6, 12.0], [0.2, 0.8, 1.4], 48, -0.01), C([-3.6, 3.35, 11.5], [0.25, 0.8, 1.5], 48, 0.008), "pan"],
  21: [C([6.4, 6.8, 16.4], [-0.2, 0.9, -2.4], 46, 0.012), C([5.0, 6.0, 15.2], [-0.1, 0.92, -2.2], 46, -0.006), "pan"],
  22: [C([-2.4, 2.3, 13.2], [-0.5, 2.5, -2.4], 50, -0.01), C([-1.9, 2.45, 12.6], [-0.4, 2.6, -2.3], 50, 0.008), "pan"],
  23: [C([4.2, 2.5, 14.6], [-0.3, 1.9, -4.5], 48, -0.01), C([3.6, 2.4, 14.1], [-0.22, 1.95, -4.3], 48, 0.008), "pan"],
  24: [C([1.65, 1.7, 8.3], [-0.18, 1.26, 3.1], 46, 0.01), C([1.42, 1.62, 8.0], [-0.14, 1.24, 3.15], 46), "pan"],
  25: [C([2.4, 2.0, 12.6], [-0.15, 1.15, 0.4], 46, -0.008), C([3.4, 3.6, 17.2], [-0.2, 1.05, -0.6], 46, 0.01), "pan"],
};
export const camAt = (id: number, f: number): Cam => {
  const { lf, u } = beatLocal(f);
  const [a, b, mode] = CAMS[id] ?? CAMS[1];
  const k = mode === "pan" ? glide(u) : glide(lf / 36);
  const base = mix(full(a), full(b), k);
  const dk = pushK(lf, 0.00045);
  return { ...base, pos: dolly(base.pos, base.look, dk).pos };
};

const DOF_BEAT = [9, 3, 10, 12, 9, 12, 7, 11, 12, 12, 6, 9, 13, 8, 12, 7, 9, 12, 10, 7, 4, 5, 2, 9, 5];
export const dofAt = (f: number): { cInf: number; focus?: (f: number) => V3 } => {
  const b = beatAt(f);
  // beat 23 kapal: fokus TEPAT di tokoh dermaga, DOF kecil — tokoh tajam
  if (b === 23) return { cInf: DOF_BEAT[22], focus: () => [0.1, 1.25, 5.9] };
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
