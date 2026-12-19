// Ep.26 FULL 25 beat — kamera, set, cahaya, DOF, caption karaoke.
// Timing ada di timing.ts (satu file, mudah digeser mengikuti narasi final).
// Bahasa kamera skill cartoon-3d-short: glide smootherstep, hold selalu creep
// push-in (tidak ada hold statis), cut antar beat (lompatan tempat/waktu),
// roll kecil di beat penekanan, view VARIATIF tiap beat.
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
export type SetName = "int" | "ext" | "under" | "lab";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: SetName; tau: (t: number) => number };
const LIGHTS_BEAT: Light[] = [
  "day", "day", "day", "golden", "day", "day", "day", "day", "day", "day",
  "day", "day", "day", "day", "day", "day", "day", "day", "day", "day",
  "day", "day", "golden", "day", "golden",
];
const SETS_BEAT: SetName[] = [
  "int", "int", "ext", "int", "int", "int", "int", "ext", "ext", "under",
  "ext", "ext", "ext", "ext", "under", "int", "ext", "int", "lab", "lab",
  "lab", "lab", "int", "ext", "ext",
];
export const SHOTS: ShotDef[] = LINES.map((_, i) => ({
  id: i + 1, a: BEAT_START[i], b: BEAT_START[i] + BEAT_FRAMES[i],
  light: LIGHTS_BEAT[i], set: SETS_BEAT[i], tau: (t: number) => t,
}));
export const FLASH_AT = 99999; // tanpa flash: hook = api kasur itu sendiri
export const shotAt = (f: number) => SHOTS[beatAt(f) - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => [{ id: beatAt(f), alpha: 1 }];

/** cahaya api berdenyut per beat: [x,y,z,intensitas] (0 = tidak ada api) */
export const FIRE_LIGHT: Record<number, [number, number, number, number]> = {
  1: [-1.35, 1.25, -0.7, 26], 2: [1.8, 1.4, -1.1, 24], 4: [-1.6, 1.2, -0.85, 30],
  5: [0.2, 1.3, -1.0, 20], 6: [-1.2, 1.2, -1.2, 12], 7: [1.7, 0.9, 0.7, 20],
  10: [-0.6, 3.6, 0.4, 14], 14: [1.8, 1.9, 0.9, 10], 20: [-0.75, 1.45, -1.0, 12],
  21: [-0.2, 1.5, -1.0, 10],
};
/** sumber bara beterbangan per beat */
export const EMBER_SRC: Record<number, V3> = {
  1: [-1.35, 0.8, -0.8], 2: [1.8, 1.0, -1.15], 4: [-1.65, 0.8, -0.9],
  5: [0.2, 0.9, -1.1], 7: [1.75, 0.35, 0.85], 20: [-0.78, 1.25, -1.05],
};

export type Cam = { pos: V3; look: V3; fov: number; roll: number };
type Shot = Partial<Cam> & { pos: V3; look: V3 };
const mix = (a: Cam, b: Cam, k: number): Cam => ({
  pos: a.pos.map((v, i) => v + (b.pos[i] - v) * k) as V3,
  look: a.look.map((v, i) => v + (b.look[i] - v) * k) as V3,
  fov: a.fov + (b.fov - a.fov) * k, roll: a.roll + (b.roll - a.roll) * k,
});
const full = (c: Shot): Cam => ({ fov: 44, roll: 0, ...c });
/** creep push-in: dolly ke titik look, rate/frame sejak awal beat */
const pushK = (lf: number, rate: number) => Math.exp(-rate * Math.max(0, lf));
const dolly = (pos: V3, look: V3, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos: [look[0] + (pos[0] - look[0]) * k, look[1] + (pos[1] - look[1]) * k, look[2] + (pos[2] - look[2]) * k], look, ...rest });

// Kamera per beat: [A, B, mode] — "reframe" glide 36f lalu creep; "pan" glide
// sepanjang beat (mengikuti aksi); B selalu view berbeda dari A (variatif).
type CamDef = [Shot, Shot, "reframe" | "pan"];
const C = (pos: V3, look: V3, fov = 44, roll = 0): Shot => ({ pos, look, fov, roll });
const CAMS: Record<number, CamDef> = {
  1: [C([-0.05, 1.5, 6.9], [-0.72, 1.02, -0.5], 47, -0.02), C([0.1, 1.42, 6.7], [-0.68, 1.02, -0.5], 47, 0.015), "pan"],
  2: [C([0.9, 1.5, 7.0], [0.45, 1.0, -0.8], 47, 0.02), C([0.55, 1.6, 6.7], [0.35, 0.98, -0.8], 47, -0.015), "pan"],
  3: [C([4.2, 3.2, 13.5], [-0.2, 1.3, 0.5], 46), C([3.2, 2.6, 11.8], [-0.3, 1.2, 0.7], 46, 0.015), "pan"],
  4: [C([0.1, 1.48, 6.8], [-0.55, 1.0, -0.6], 47, -0.02), C([0.4, 1.56, 6.55], [-0.5, 0.98, -0.6], 47, 0.015), "pan"],
  5: [C([0.35, 1.95, 7.2], [0.35, 1.0, -0.6], 47), C([-0.25, 1.82, 6.9], [0.1, 0.98, -0.6], 47, -0.02), "pan"],
  6: [C([0.55, 1.5, 6.9], [-0.35, 1.05, -0.8], 47, 0.02), C([0.3, 1.62, 6.65], [-0.42, 1.02, -0.8], 47), "pan"],
  7: [C([0.15, 1.75, 7.6], [0.15, 0.85, 0.2], 50, -0.02), C([-0.35, 1.65, 7.3], [-0.55, 0.85, 0.0], 50, 0.02), "pan"],
  8: [C([2.5, 4.2, 17.0], [0, 1.0, -0.5], 47), C([1.6, 3.7, 15.6], [-0.1, 0.95, -0.5], 47), "pan"],
  9: [C([1.9, 1.95, 9.6], [0.05, 1.05, 3.1], 47, 0.015), C([1.35, 1.85, 9.0], [0, 1.02, 3.1], 47, -0.015), "pan"],
  10: [C([0.35, 1.35, 12.6], [0.1, 0.85, 0], 47), C([-0.7, 1.05, 11.4], [-0.1, 0.7, 0], 47, 0.015), "pan"],
  11: [C([-1.2, 2.0, 11.5], [0.35, 1.05, 2.2], 47), C([-0.6, 1.9, 10.8], [0.35, 1.02, 2.3], 47, -0.015), "pan"],
  12: [C([2.9, 2.05, 10.2], [0.1, 0.95, 2.6], 47, 0.015), C([2.2, 1.9, 9.5], [0.05, 0.92, 2.6], 47), "pan"],
  13: [C([10.5, 13.5, 21], [0, 0, -1.2], 46), C([7.2, 10.6, 17.5], [0, 0, -0.6], 45), "pan"],
  14: [C([-3.0, 6.0, 17.5], [0, 0.9, -0.8], 47), C([-2.2, 5.3, 16.0], [0, 0.9, -0.6], 47), "pan"],
  15: [C([1.15, 0.85, 11.8], [0.35, 0.35, 0], 47, -0.015), C([0.6, 0.7, 11.2], [0.3, 0.3, 0], 47), "pan"],
  16: [C([0.7, 1.5, 6.6], [-0.15, 0.78, -0.6], 48, 0.02), C([0.45, 1.42, 6.3], [-0.18, 0.75, -0.6], 48), "pan"],
  17: [C([-2.4, 1.85, 9.0], [-0.45, 1.1, 2.0], 47, -0.015), C([-1.8, 1.75, 8.4], [-0.4, 1.08, 2.0], 47), "pan"],
  18: [C([-0.2, 1.5, 6.2], [-0.55, 0.9, -0.6], 47, 0.02), C([0.35, 1.6, 6.5], [-0.3, 0.92, -0.4], 47), "pan"],
  19: [C([1.55, 1.8, 6.0], [0.25, 1.15, -0.9], 47, -0.02), C([1.15, 1.68, 5.6], [0.3, 1.12, -0.9], 47), "pan"],
  20: [C([0.3, 1.65, 5.9], [-0.45, 1.02, -1.0], 47, 0.02), C([0.0, 1.56, 5.55], [-0.48, 1.0, -1.0], 47), "pan"],
  21: [C([1.35, 1.75, 6.0], [0.35, 1.12, -0.9], 47), C([1.0, 1.65, 5.6], [0.38, 1.1, -0.9], 47, -0.015), "pan"],
  22: [C([0.9, 1.7, 5.9], [0.3, 1.15, -0.9], 47, 0.015), C([0.6, 1.62, 5.5], [0.32, 1.12, -0.9], 47), "pan"],
  23: [C([0.75, 1.48, 6.7], [-0.55, 0.95, -0.7], 47, -0.015), C([0.5, 1.56, 6.45], [-0.6, 0.94, -0.7], 47), "pan"],
  24: [C([1.6, 1.9, 9.8], [-0.35, 1.02, 2.4], 47, 0.015), C([1.1, 1.82, 9.2], [-0.35, 1.02, 2.4], 47), "pan"],
  25: [C([4.4, 2.9, 12.2], [0, 1.3, 0.8], 46), C([1.9, 1.85, 8.6], [0.2, 1.05, 2.0], 46, 0.015), "pan"],
};
export const camAt = (id: number, f: number): Cam => {
  const { lf, u } = beatLocal(f);
  const [a, b, mode] = CAMS[id] ?? CAMS[1];
  const k = mode === "pan" ? glide(u) : glide(lf / 36);
  const base = mix(full(a), full(b), k);
  // creep push-in sepanjang beat supaya tidak ada hold statis
  const dk = pushK(lf, 0.00045); // creep halus, jangan sampai aktor keluar frame di akhir beat
  return { ...base, pos: dolly(base.pos, base.look, dk).pos };
};

/** DOF cInf px @1080: close 13, medium 10-11, wide 4-6, aerial 0. Fokus = titik look. */
const DOF_BEAT = [13, 11, 5, 13, 10, 11, 12, 2, 10, 6, 9, 10, 0, 2, 6, 13, 10, 12, 11, 13, 11, 12, 11, 10, 6];
export const dofAt = (f: number): { cInf: number; focus?: (f: number) => V3 } => ({ cInf: DOF_BEAT[beatAt(f) - 1] ?? 10 });

/** Caption karaoke per baris naskah, timing kata proporsional panjang kata. */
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
