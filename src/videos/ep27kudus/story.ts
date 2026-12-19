// Ep.27 Air Berkah Kudus — 25 beat 1:1 baris naskah, kamera/set/cahaya/DOF.
// Timing placeholder dari Ep.26 (timing.ts), nanti disync timeline audio.
// TANPA label atas/tulisan in-scene (aturan Ep.26): caption karaoke bawah saja.
// View variatif tiap beat: close/medium/wide/aerial/cross-section.
import { FPS, TOTAL, LINES, BEAT_START, BEAT_FRAMES, beatAt, beatLocal } from "./timing";
export { FPS, TOTAL, beatAt, beatLocal };
export const D0 = 0;
export type V3 = [number, number, number];
export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 4;
export const ramp = (u: number, u0: number, du: number) => smooth((u - u0) / du);

export type Light = "day" | "golden";
export type SetName = "ext" | "under";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: SetName; tau: (t: number) => number };
const LIGHTS_BEAT: Light[] = [
  "day", "day", "day", "day", "day", "day", "day", "day", "day", "day",
  "day", "day", "day", "day", "day", "day", "day", "day", "day", "day",
  "day", "day", "day", "day", "day",
];
const SETS_BEAT: SetName[] = [
  "ext", "ext", "ext", "ext", "ext", "ext", "ext", "ext", "ext", "ext",
  "ext", "ext", "ext", "ext", "ext", "under", "under", "ext", "ext", "ext",
  "ext", "ext", "under", "ext", "ext",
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

// Geografi set: rumah fasad z=0.4, teras z 0.4..1.7, celah fondasi
// SRC=(0.85,0.58,1.72), wadah di tanah z~2.15, antre halaman z 2.9..5.5,
// galian samping fondasi kanan (2.95,0,2.5), gerbang pagar z=5.6, jalan z~9.
type CamDef = [Shot, Shot, "reframe" | "pan"];
const C = (pos: V3, look: V3, fov = 47, roll = 0): Shot => ({ pos, look, fov, roll });
const CAMS: Record<number, CamDef> = {
  1: [C([-0.9, 2.6, 12.2], [0.55, 0.95, 2.7], 47, -0.012), C([-0.55, 2.48, 11.65], [0.55, 0.95, 2.7], 47, 0.012), "pan"], // medium antre fondasi
  2: [C([2.7, 1.7, 6.6], [0.8, 0.6, 2.1], 47, -0.012), C([3.05, 1.58, 6.05], [0.8, 0.6, 2.1], 47, 0.012), "pan"], // close aliran golden
  3: [C([6.2, 4.6, 16.5], [0, 1.2, 0.8], 46), C([4.6, 3.7, 14.6], [-0.2, 1.15, 1.0], 46, 0.012), "pan"], // wide dukuh
  4: [C([-0.7, 1.9, 8.2], [0.55, 0.85, 2.1], 47, -0.012), C([-0.35, 1.78, 7.65], [0.55, 0.85, 2.1], 47, 0.012), "pan"], // close rembesan
  5: [C([-1.5, 2.3, 11.2], [0.3, 0.95, 2.3], 47, -0.012), C([-1.15, 2.18, 10.65], [0.3, 0.95, 2.3], 47, 0.012), "pan"], // medium deras
  6: [C([4.2, 3.2, 15.0], [-0.1, 1.0, 3.2], 47, -0.012), C([4.55, 3.08, 14.45], [-0.1, 1.0, 3.2], 47, 0.012), "pan"], // wide berbondong
  7: [C([0.9, 2.7, 10.6], [0.9, 0.65, 2.4], 47, -0.012), C([1.25, 2.58, 10.05], [0.9, 0.65, 2.4], 47, 0.012), "pan"], // medium wadah bergantian
  8: [C([-3.1, 2.4, 11.0], [0.55, 1.0, 2.8], 47, -0.012), C([-2.75, 2.28, 10.45], [0.55, 1.0, 2.8], 47, 0.012), "pan"], // medium doa
  9: [C([0.4, 7.6, 16.5], [0, 0.3, 3.0], 47, -0.012), C([0.75, 7.48, 15.95], [0, 0.3, 3.0], 47, 0.012), "pan"], // aerial halaman penuh
  10: [C([-1.6, 2.3, 11.0], [0.05, 1.05, 2.3], 47, -0.012), C([-1.25, 2.18, 10.45], [0.05, 1.05, 2.3], 47, 0.012), "pan"], // medium pemilik bingung
  11: [C([3.9, 2.8, 14.0], [0.1, 1.0, 3.1], 47, -0.012), C([4.25, 2.68, 13.45], [0.1, 1.0, 3.1], 47, 0.012), "pan"], // medium-wide Sofyan datang
  12: [C([3.3, 2.05, 9.4], [1.15, 0.8, 2.3], 47, -0.012), C([3.65, 1.93, 8.85], [1.15, 0.8, 2.3], 47, 0.012), "pan"], // close telusuri rembesan
  13: [C([5.6, 2.6, 11.2], [2.45, 0.8, 2.7], 47, -0.012), C([5.95, 2.48, 10.65], [2.45, 0.8, 2.7], 47, 0.012), "pan"], // medium gali cangkul
  14: [C([1.3, 2.3, 9.8], [2.8, 0.65, 2.6], 47, -0.012), C([1.65, 2.18, 9.25], [2.8, 0.65, 2.6], 47, 0.012), "pan"], // close galian jawaban
  15: [C([4.9, 1.9, 9.2], [2.95, 0.7, 2.6], 47, -0.012), C([5.25, 1.78, 8.65], [2.95, 0.7, 2.6], 47, 0.012), "pan"], // close pipa menyembur
  16: [C([0.4, 1.8, 10.6], [-0.2, 1.35, 0], 47, -0.012), C([0.75, 1.68, 10.05], [-0.2, 1.35, 0], 47, 0.012), "pan"], // cross-section tekanan
  17: [C([-0.1, 2.75, 8.2], [-0.25, 2.25, 0], 47), C([0.15, 2.62, 7.8], [-0.25, 2.22, 0], 47), "pan"], // cross-section celah fondasi
  18: [C([2.4, 2.0, 9.4], [0.8, 0.7, 2.3], 47, -0.012), C([2.75, 1.88, 8.85], [0.8, 0.7, 2.3], 47, 0.012), "pan"], // close jeriken PDAM biasa
  19: [C([5.3, 2.4, 10.6], [2.85, 0.7, 2.6], 47, -0.012), C([5.65, 2.28, 10.05], [2.85, 0.7, 2.6], 47, 0.012), "pan"], // medium kunci pas
  20: [C([-4.6, 3.5, 15.6], [0.1, 1.0, 3.4], 47, -0.012), C([-4.25, 3.38, 15.05], [0.1, 1.0, 3.4], 47, 0.012), "pan"], // wide bubar
  21: [C([0.15, 2.6, 12.6], [0, 1.05, 3.3], 47, -0.012), C([0.5, 2.48, 12.05], [0, 1.05, 3.3], 47, 0.012), "pan"], // medium imbauan
  22: [C([2.2, 2.15, 9.6], [0.85, 0.85, 2.6], 47, -0.012), C([2.55, 2.03, 9.05], [0.85, 0.85, 2.6], 47, 0.012), "pan"], // close jeriken disilang
  23: [C([0.8, 2.1, 12.8], [0, 1.45, 0], 47), C([0.45, 2.0, 12.2], [-0.05, 1.42, 0], 47), "pan"], // cross-section kering
  24: [C([-3.4, 2.6, 12.2], [1.75, 0.85, 2.6], 47, -0.012), C([-3.05, 2.48, 11.65], [1.75, 0.85, 2.6], 47, 0.012), "pan"], // medium gali sedikit
  25: [C([4.2, 2.6, 13.8], [0, 1.2, 1.6], 46), C([3.2, 2.2, 12.2], [0.1, 1.12, 1.8], 46, 0.012), "pan"], // wide golden tenang
};
export const camAt = (id: number, f: number): Cam => {
  const { lf, u } = beatLocal(f);
  const [a, b, mode] = CAMS[id] ?? CAMS[1];
  const k = mode === "pan" ? glide(u) : glide(lf / 36);
  const base = mix(full(a), full(b), k);
  const dk = pushK(lf, 0.00045);
  return { ...base, pos: dolly(base.pos, base.look, dk).pos };
};

const DOF_BEAT = [10, 13, 4, 13, 10, 6, 11, 10, 0, 10, 8, 12, 10, 12, 12, 6, 11, 12, 11, 5, 10, 12, 6, 9, 5];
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
