// Ep.28 Situs Buni Bekasi — 25 beat 1:1 baris naskah, kamera/set/cahaya/DOF.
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
export type SetName = "ext" | "under" | "lab" | "sea";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: SetName; tau: (t: number) => number };
const LIGHTS_BEAT: Light[] = [
  "day", "day", "day", "day", "day", "day", "day", "day", "day", "day",
  "day", "day", "day", "golden", "day", "day", "day", "day", "day", "day",
  "day", "day", "day", "day", "golden",
];
const SETS_BEAT: SetName[] = [
  "ext", "ext", "ext", "ext", "ext", "ext", "ext", "ext", "ext", "lab",
  "lab", "lab", "sea", "sea", "sea", "under", "under", "ext", "ext", "lab",
  "ext", "sea", "ext", "ext", "ext",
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
// ext: parit tengah x~0 memanjang z 0..9, titik gali DIG=(0.9,0,3.4) di
// pematang kanan parit, petak sawah kiri/kanan, kampung latar z -6..-10,
// lapak pasar tepi kampung (4.2,0,-2.6).
// lab: dinding belakang z=-1.6, meja artefak z~0.9 permukaan y=0.95.
// sea: pasir z 1..9, air z -30..1, gubuk pesisir kiri (-4.6,0,2.6).
// under: lapisan tanah y -3.6..2.4, permukaan sawah y=2.4, lapisan kubur
// y 0.1..1.15 di muka penampang z~0.45.
type CamDef = [Shot, Shot, "reframe" | "pan"];
const C = (pos: V3, look: V3, fov = 47, roll = 0): Shot => ({ pos, look, fov, roll });
const CAMS: Record<number, CamDef> = {
  1: [C([-1.65, 1.26, 8.55], [1.0, 0.8, 3.6], 50, -0.02), C([-1.2, 1.17, 7.75], [1.05, 0.78, 3.65], 50, 0.015), "pan"], // HOOK close rendah: cangkul UTUH+emas dalam frame, parit diagonal foreground
  2: [C([7.6, 7.6, 13.6], [-0.5, 0.6, 0.4], 46), C([6.6, 6.7, 12.4], [-0.4, 0.65, 0.6], 46, 0.012), "pan"], // aerial diagonal kampung+sawah
  3: [C([5.4, 2.42, 8.9], [0.5, 0.8, 3.7], 47, 0.015), C([4.75, 2.14, 8.25], [0.58, 0.78, 3.7], 47, -0.012), "pan"], // medium sisi kanan gali parit, ayunan cangkul utuh
  4: [C([-1.2, 1.06, 7.8], [1.15, 0.6, 3.7], 52), C([-0.88, 1.0, 7.28], [1.18, 0.58, 3.72], 52, -0.015), "pan"], // close tanah hantaman, bilah+gagang utuh
  5: [C([4.1, 1.04, 8.1], [0.78, 0.55, 3.85], 50, -0.015), C([3.6, 0.97, 7.55], [0.84, 0.54, 3.85], 50), "pan"], // close kanan tulang+emas muncul, cangkul utuh
  6: [C([-6.6, 4.3, 13.6], [0.4, 0.7, 3.8], 47), C([-5.7, 3.9, 12.6], [0.45, 0.7, 3.8], 47, 0.012), "pan"], // wide kiri warga berdatangan
  7: [C([4.7, 2.7, 10.0], [1.15, 0.6, 3.35], 47), C([4.15, 2.45, 9.3], [1.2, 0.6, 3.4], 47, 0.012), "pan"], // medium-high diagonal tiga lubang
  8: [C([1.1, 1.72, 2.7], [4.25, 1.0, -2.5], 47, 0.012), C([1.55, 1.62, 2.15], [4.3, 0.98, -2.5], 47, -0.012), "pan"], // medium lapak Pasar Emas
  9: [C([-1.55, 1.5, 6.6], [1.15, 0.85, 3.95], 49), C([-1.2, 1.42, 6.15], [1.2, 0.84, 3.95], 49, 0.012), "pan"], // over-shoulder penggali ke gerabah+arkeolog
  10: [C([-1.35, 1.78, 5.3], [0.35, 1.25, 1.0], 49), C([-1.0, 1.7, 4.9], [0.4, 1.24, 1.0], 49, -0.01), "pan"], // close lab gerabah
  11: [C([-2.3, 1.92, 6.3], [-0.75, 1.2, 0.9], 47, 0.01), C([2.3, 1.92, 6.3], [0.75, 1.2, 0.9], 47, -0.01), "pan"], // tracking menyapu meja artefak
  12: [C([2.45, 1.72, 5.5], [0.15, 1.3, 1.0], 49, -0.012), C([2.05, 1.65, 5.1], [0.2, 1.29, 1.0], 49), "pan"], // close pecahan India sisi kanan
  13: [C([-4.9, 1.45, 10.6], [0.9, 1.1, -2.6], 47), C([-4.2, 1.4, 9.8], [0.95, 1.08, -2.4], 47, 0.012), "pan"], // wide rendah garis pantai perahu datang
  14: [C([3.9, 1.85, 9.1], [-0.25, 0.95, 3.4], 47, 0.012), C([3.35, 1.72, 8.4], [-0.15, 0.94, 3.45], 47), "pan"], // medium kampung kuno golden
  15: [C([-5.6, 3.7, 13.2], [1.3, 1.25, -3.0], 46), C([-4.8, 3.35, 12.3], [1.35, 1.2, -2.8], 46, 0.012), "pan"], // wide tinggi kuno vs candi horizon
  16: [C([2.9, 2.25, 10.6], [-0.1, 1.2, 0.3], 47), C([2.35, 2.05, 9.9], [-0.05, 1.18, 0.3], 47), "pan"], // cross-section medium miring
  17: [C([-2.1, 1.32, 7.3], [-0.25, 0.75, 0.4], 50, -0.012), C([-1.7, 1.24, 6.85], [-0.2, 0.74, 0.4], 50), "pan"], // cross-section close emas-tulang
  18: [C([-7.1, 4.7, 13.2], [0.3, 0.7, 3.8], 47, -0.012), C([-6.2, 4.3, 12.3], [0.35, 0.7, 3.8], 47), "pan"], // wide tinggi kiri penggalian liar
  19: [C([0.5, 1.82, 3.5], [4.3, 0.95, -2.4], 47, -0.012), C([2.2, 1.72, 4.4], [5.3, 0.92, -1.7], 47), "pan"], // tracking mengikuti kotak dibawa pergi
  20: [C([2.7, 1.88, 6.9], [0.05, 1.2, 1.0], 47), C([2.25, 1.8, 6.4], [0.12, 1.19, 1.0], 47, 0.01), "pan"], // medium lab sisi kanan
  21: [C([8.1, 5.1, 14.2], [-0.4, 0.8, 0.0], 46, 0.01), C([7.0, 4.5, 13.0], [-0.3, 0.82, 0.2], 46), "pan"], // aerial diagonal berlawanan beat2
  22: [C([-3.5, 1.68, 8.7], [0.05, 1.0, 3.3], 48), C([-2.95, 1.6, 8.1], [0.12, 0.99, 3.35], 48, -0.012), "pan"], // medium-close tukar barang pesisir
  23: [C([3.3, 1.02, 7.7], [1.3, 0.55, 3.9], 50, 0.012), C([2.9, 0.97, 7.2], [1.36, 0.54, 3.92], 50), "pan"], // close tanah gerabah+pecahan
  24: [C([-3.3, 1.48, 8.9], [0.55, 0.85, 3.5], 47, -0.012), C([-2.8, 1.4, 8.3], [0.6, 0.84, 3.55], 47), "pan"], // medium rendah patok foreground
  25: [C([3.7, 2.05, 10.6], [0.05, 0.95, 4.2], 47), C([3.05, 1.9, 9.8], [0.15, 0.94, 4.25], 47, 0.012), "pan"], // medium golden penutup terang
};
export const camAt = (id: number, f: number): Cam => {
  const { lf, u } = beatLocal(f);
  const [a, b, mode] = CAMS[id] ?? CAMS[1];
  const k = mode === "pan" ? glide(u) : glide(lf / 36);
  const base = mix(full(a), full(b), k);
  const dk = pushK(lf, 0.0011); // push-in glide terasa tiap beat
  return { ...base, pos: dolly(base.pos, base.look, dk).pos };
};

const DOF_BEAT = [11, 3, 10, 13, 13, 5, 10, 10, 10, 13, 11, 13, 5, 9, 3, 6, 11, 4, 11, 10, 4, 9, 12, 9, 5];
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
