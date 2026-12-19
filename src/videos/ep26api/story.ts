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
  1: [C([0.35, 1.62, 5.5], [-0.85, 0.95, -0.65], 46, -0.03), C([0.05, 1.52, 5.15], [-0.95, 0.92, -0.65], 45, 0.02), "pan"],
  2: [C([-0.55, 1.72, 5.7], [0.35, 1.02, -1.0], 46, 0.03), C([0.25, 1.88, 5.45], [0.8, 1.32, -1.35], 45, -0.03), "pan"],
  3: [C([5.4, 3.7, 14.8], [0, 1.55, 0], 44), C([3.3, 2.35, 11.2], [-0.25, 1.35, 0.7], 43, 0.02), "pan"],
  4: [C([-0.15, 1.42, 4.5], [-1.4, 0.85, -0.8], 45, -0.035), C([0.35, 1.58, 5.1], [-1.05, 0.9, -0.7], 45, 0.02), "pan"],
  5: [C([0.15, 1.95, 6.6], [0.05, 1.0, -1.0], 47), C([-0.75, 1.8, 6.1], [-0.3, 1.0, -1.0], 46, -0.025), "pan"],
  6: [C([0.75, 1.72, 5.6], [-0.45, 1.02, -1.2], 46, 0.025), C([0.15, 1.62, 5.05], [-0.75, 1.05, -1.3], 45), "pan"],
  7: [C([2.05, 1.52, 4.9], [1.5, 0.55, 0.15], 45, -0.03), C([-0.55, 1.62, 5.4], [-1.25, 0.82, -0.7], 45, 0.025), "pan"],
  8: [C([7.8, 6.8, 16.5], [0, 1.1, -1.2], 45), C([5.6, 5.3, 14.2], [0, 1.05, -0.6], 44), "pan"],
  9: [C([2.8, 1.95, 8.9], [0.15, 1.0, 2.5], 44, 0.02), C([1.7, 1.78, 7.8], [-0.05, 0.98, 2.4], 43, -0.02), "pan"],
  10: [C([0.2, 1.35, 11.8], [0, 0.95, 0], 44), C([-1.3, 1.05, 10.4], [-0.45, 0.8, 0], 43, 0.02), "pan"],
  11: [C([-3.8, 2.3, 10.8], [0.35, 1.0, 2.1], 45), C([-2.5, 1.95, 9.4], [0.45, 0.98, 2.35], 44, -0.02), "pan"],
  12: [C([3.4, 2.05, 9.3], [0.15, 0.9, 2.1], 45, 0.02), C([2.3, 1.82, 8.2], [0.05, 0.88, 2.15], 44), "pan"],
  13: [C([10.5, 13.5, 21], [0, 0, -1.2], 46), C([7.2, 10.6, 17.5], [0, 0, -0.6], 45), "pan"],
  14: [C([-8.4, 7.8, 17.5], [0, 1.0, -1.2], 45), C([-6.2, 6.2, 15.2], [0, 0.95, -0.6], 44), "pan"],
  15: [C([1.7, 1.0, 11.4], [0.2, 0.62, 0], 44, -0.02), C([0.45, 0.75, 10.0], [0, 0.5, 0], 43), "pan"],
  16: [C([1.45, 1.3, 4.4], [0.3, 0.52, -0.5], 45, 0.025), C([1.05, 1.18, 3.85], [0.25, 0.48, -0.55], 44), "pan"],
  17: [C([-3.0, 1.85, 8.5], [-0.55, 1.12, 1.8], 44, -0.02), C([-2.1, 1.72, 7.6], [-0.45, 1.08, 1.8], 43), "pan"],
  18: [C([-0.35, 1.38, 4.1], [-1.4, 0.72, -0.8], 45, 0.03), C([0.55, 1.6, 5.3], [-0.65, 0.92, -0.5], 45), "pan"],
  19: [C([2.05, 1.85, 5.5], [0.5, 1.14, -1.1], 45, -0.025), C([1.45, 1.68, 4.6], [0.62, 1.14, -1.15], 44), "pan"],
  20: [C([0.35, 1.6, 4.0], [-0.4, 1.12, -1.05], 45, 0.03), C([-0.05, 1.48, 3.45], [-0.5, 1.1, -1.05], 44), "pan"],
  21: [C([2.35, 1.8, 5.1], [0.85, 1.34, -1.2], 45), C([1.8, 1.68, 4.35], [0.92, 1.34, -1.2], 44, -0.02), "pan"],
  22: [C([1.0, 1.74, 4.55], [0.72, 1.3, -1.2], 44, 0.02), C([0.6, 1.62, 4.0], [0.68, 1.28, -1.2], 43), "pan"],
  23: [C([0.95, 1.64, 5.7], [-0.75, 0.9, -0.8], 45, -0.02), C([0.45, 1.52, 5.05], [-0.95, 0.88, -0.8], 44), "pan"],
  24: [C([3.1, 1.9, 9.1], [0.05, 1.08, 2.0], 44, 0.02), C([2.2, 1.78, 8.0], [-0.05, 1.05, 2.0], 43), "pan"],
  25: [C([5.0, 3.1, 12.8], [0, 1.45, 0.6], 44), C([1.95, 1.72, 6.7], [0.5, 1.0, 2.3], 42, 0.02), "pan"],
};
export const camAt = (id: number, f: number): Cam => {
  const { lf, u } = beatLocal(f);
  const [a, b, mode] = CAMS[id] ?? CAMS[1];
  const k = mode === "pan" ? glide(u) : glide(lf / 36);
  const base = mix(full(a), full(b), k);
  // creep push-in sepanjang beat supaya tidak ada hold statis
  const dk = pushK(lf, 0.0011);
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
