// Ep.29 Kopi Cibulao — 25 beat 1:1 baris naskah, kamera/set/cahaya/DOF.
// TANPA label atas/tulisan in-scene (aturan Ep.26): caption karaoke bawah saja.
// View variatif tiap beat: close/medium/wide/aerial/cross-section/lab/pesisir.
import { FPS, TOTAL, LINES, BEAT_START, BEAT_FRAMES, beatAt, beatLocal } from "./timing";
export { FPS, TOTAL, beatAt, beatLocal };
export const D0 = 0;
export type V3 = [number, number, number];
export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 4;
/** ramp halus mulai di u0 selama du (progres beat) */
export const ramp = (u: number, u0: number, du: number) => smooth((u - u0) / du);

export type Light = "day" | "golden";
export type SetName = "ext" | "temang" | "road" | "under" | "hall";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: SetName; tau: (t: number) => number };
const LIGHTS_BEAT: Light[] = [
  "day", "day", "day", "day", "day", "day", "day", "day", "day", "day",
  "day", "day", "day", "day", "day", "day", "day", "day", "day", "day",
  "day", "day", "day", "day", "golden",
];
const SETS_BEAT: SetName[] = [
  "ext", "ext", "ext", "ext", "temang", "temang", "temang", "temang", "road", "ext",
  "ext", "ext", "ext", "ext", "ext", "ext", "under", "ext", "hall", "hall",
  "ext", "ext", "ext", "ext", "ext",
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

// Geografi set:
// ext: lahan depan y=0, titik tanam PLANT=(0.3,0,2.6) di bekas longsor
// cokelat tengah, bedeng sayur kiri x<-2.6, kebun teh kanan x>3,
// teras naik ke belakang z<-1 (y 0.45/0.9/1.35), rumah genteng di atas
// z~-8.5, pohon keras (-1.9,0,0.4), sungai Ciliwung depan z 8.5..13.
// temang: lereng hijau kopi berteras + rumah kerabat kanan.
// road: jalan aspal z 0.8..4.2 memanjang x, trotoar z~4.6, angkot z=2.6.
// under: penampang tanah y -3.2..2.2, permukaan y=2.2, kopi di atasnya.
// hall: dinding z=-1.6, meja kontes z~0.8 permukaan y=0.95, lantai panggung.
type CamDef = [Shot, Shot, "reframe" | "pan"];
const C = (pos: V3, look: V3, fov = 47, roll = 0): Shot => ({ pos, look, fov, roll });
const CAMS: Record<number, CamDef> = {
  1: [C([-1.5, 1.52, 11.2], [0.25, 0.85, 2.6], 47, -0.012), C([-1.15, 1.4, 10.7], [0.32, 0.83, 2.62], 47, 0.01), "pan"], // medium hook tanam di bekas longsor
  2: [C([6.6, 9.6, 20.5], [-0.2, 0.4, 0.4], 46), C([5.7, 8.8, 19.2], [-0.25, 0.45, 0.6], 46, 0.01), "pan"], // aerial kampung lereng + sungai
  3: [C([4.9, 3.3, 15.2], [-0.4, 1.0, -1.6], 47, 0.01), C([4.35, 3.05, 14.4], [-0.3, 0.95, -1.4], 47, -0.01), "pan"], // wide lereng gundul hujan->kering
  4: [C([0.9, 1.47, 11.15], [3.55, 0.91, 2.8], 47), C([1.25, 1.37, 10.75], [3.6, 0.88, 2.82], 47, -0.01), "pan"], // medium kebun teh petik
  5: [C([-3.4, 2.5, 12.2], [0.6, 1.1, -0.6], 47, 0.01), C([-2.9, 2.35, 11.6], [0.65, 1.05, -0.4], 47), "pan"], // wide lereng Temanggung kopi
  6: [C([-0.7, 1.22, 8.4], [0.25, 1.01, 2.4], 47), C([-0.4, 1.14, 8.0], [0.3, 0.98, 2.42], 47, -0.01), "pan"], // close-medium akar + gelembung pikir
  7: [C([2.9, 1.47, 10.95], [0.05, 1.03, 2.6], 47, -0.01), C([2.55, 1.37, 10.55], [0.1, 1.01, 2.62], 47, 0.01), "pan"], // medium serah ikatan bibit
  8: [C([-0.45, 1.14, 7.5], [0.22, 1.11, 2.8], 47), C([-1.0, 1.42, 10.0], [0.3, 1.03, 2.8], 47, 0.01), "pan"], // close bundle daun pisang -> medium bawa
  9: [C([-0.4, 1.95, 11.8], [0.1, 1.0, 2.8], 47, 0.01), C([0.35, 1.85, 11.3], [0.2, 0.98, 2.8], 47, -0.01), "pan"], // medium jalan angkot
  10: [C([3.0, 1.47, 11.25], [-0.25, 0.93, 2.2], 47), C([2.65, 1.37, 10.8], [-0.2, 0.91, 2.22], 47, 0.01), "pan"], // medium tanam bawah pohon keras
  11: [C([0.5, 1.57, 12.55], [-0.45, 0.93, 2.6], 47, -0.01), C([0.85, 1.47, 12.05], [-0.4, 0.91, 2.62], 47, 0.01), "pan"], // medium sayur vs kopi
  12: [C([-1.5, 1.22, 8.2], [0.55, 0.95, 2.6], 47), C([-1.2, 1.14, 7.85], [0.6, 0.93, 2.62], 47, -0.01), "pan"], // medium-close kopi muda kabut
  13: [C([0.1, 1.32, 7.4], [0.75, 1.25, 2.7], 47, 0.01), C([0.35, 1.24, 7.05], [0.8, 1.23, 2.72], 47), "pan"], // close cabang berbuah petik
  14: [C([-3.0, 1.52, 11.55], [0.35, 0.98, 2.8], 47), C([-2.65, 1.42, 11.15], [0.4, 0.96, 2.82], 47, 0.01), "pan"], // medium bagi bibit tetangga
  15: [C([4.7, 3.5, 16.95], [-0.1, 0.9, 0.4], 47, 0.01), C([4.15, 3.25, 16.15], [0.0, 0.88, 0.5], 47, -0.01), "pan"], // wide kelompok tani menanam
  16: [C([-3.3, 2.3, 13.95], [0.7, 1.35, -0.6], 47), C([-2.85, 2.15, 13.25], [0.75, 1.3, -0.45], 47, 0.01), "pan"], // medium agroforestri tegakan
  17: [C([0.35, 1.45, 9.6], [0.0, 0.55, 0.0], 47, -0.01), C([0.05, 1.36, 9.25], [0.05, 0.52, 0.0], 47, 0.01), "pan"], // cross-section akar+resapan
  18: [C([-4.9, 3.7, 16.2], [0.25, 0.9, -0.6], 47), C([-4.3, 3.4, 15.4], [0.3, 0.88, -0.4], 47, 0.01), "pan"], // wide lereng menghijau
  19: [C([-1.6, 1.45, 8.9], [0.35, 1.22, 0.8], 47, 0.01), C([-1.34, 1.38, 8.55], [0.4, 1.2, 0.82], 47, -0.01), "pan"], // medium kontes cicip
  20: [C([0.4, 1.37, 7.2], [0.35, 1.21, 1.7], 47), C([0.65, 1.29, 6.9], [0.4, 1.18, 1.72], 47, 0.01), "pan"], // close piala di tangan + tampah
  21: [C([7.0, 10.0, 21.5], [-0.2, 0.5, -0.4], 46, 0.01), C([6.1, 9.2, 20.2], [-0.15, 0.55, -0.2], 46), "pan"], // aerial agroforestri ratusan ha
  22: [C([-5.1, 3.9, 16.8], [0.45, 0.65, 1.4], 47), C([-4.5, 3.6, 16.0], [0.5, 0.62, 1.55], 47, -0.01), "pan"], // wide hulu Ciliwung
  23: [C([2.8, 1.57, 11.95], [-0.05, 0.98, 2.8], 47, -0.01), C([2.45, 1.47, 11.5], [0.0, 0.96, 2.82], 47, 0.01), "pan"], // medium panen + karung
  24: [C([-0.55, 1.27, 7.8], [0.28, 1.08, 2.7], 47), C([-0.25, 1.19, 7.45], [0.33, 1.06, 2.72], 47, -0.01), "pan"], // close bundle callback
  25: [C([2.5, 2.25, 12.2], [-0.1, 0.9, 0.8], 46), C([3.7, 3.5, 17.8], [0.0, 0.85, 0.6], 46, 0.01), "pan"], // wide golden slogan glide mundur
};
export const camAt = (id: number, f: number): Cam => {
  const { lf, u } = beatLocal(f);
  const [a, b, mode] = CAMS[id] ?? CAMS[1];
  const k = mode === "pan" ? glide(u) : glide(lf / 36);
  const base = mix(full(a), full(b), k);
  const dk = pushK(lf, 0.00045);
  return { ...base, pos: dolly(base.pos, base.look, dk).pos };
};

const DOF_BEAT = [10, 3, 4, 10, 5, 12, 10, 13, 9, 10, 10, 12, 14, 10, 5, 8, 7, 4, 10, 13, 3, 4, 10, 13, 5];
export const dofAt = (f: number): { cInf: number; focus?: (f: number) => V3 } => ({ cInf: DOF_BEAT[beatAt(f) - 1] ?? 10 });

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
