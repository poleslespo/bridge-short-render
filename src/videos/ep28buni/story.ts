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
  1: [C([-0.7, 1.45, 9.9], [1.22, 0.75, 3.3], 47, -0.015), C([-0.4, 1.35, 9.5], [1.3, 0.72, 3.35], 47, 0.012), "pan"], // medium-close hook cangkul kena emas
  2: [C([4.6, 5.8, 16.5], [-0.2, 0.8, -0.8], 46), C([3.8, 5.1, 15.2], [-0.3, 0.85, -0.6], 46, 0.012), "pan"], // aerial kampung+sawah
  3: [C([3.1, 1.75, 10.0], [0.85, 0.85, 3.6], 47, 0.012), C([2.75, 1.65, 9.6], [0.95, 0.82, 3.6], 47, -0.012), "pan"], // medium gali parit
  4: [C([-0.8, 1.12, 8.6], [1.42, 0.55, 3.35], 47), C([-0.55, 1.05, 8.3], [1.47, 0.52, 3.35], 47, -0.012), "pan"], // close hantaman benda keras
  5: [C([3.0, 1.24, 9.2], [1.38, 0.55, 3.35], 47, -0.012), C([2.7, 1.14, 8.85], [1.43, 0.52, 3.35], 47), "pan"], // close gali pelan tulang+emas
  6: [C([3.6, 3.1, 17.8], [0.4, 0.8, 3.6], 47), C([3.15, 2.9, 17.0], [0.45, 0.78, 3.6], 47, 0.012), "pan"], // wide warga datang
  7: [C([5.4, 2.7, 11.8], [0.9, 0.65, 3.6], 47), C([5.05, 2.55, 11.3], [0.95, 0.63, 3.6], 47, 0.01), "pan"], // medium-high lubang emas bermunculan
  8: [C([0.9, 1.8, 6.8], [4.0, 0.95, -2.4], 47, 0.012), C([1.25, 1.7, 6.2], [4.05, 0.92, -2.4], 47, -0.012), "pan"], // medium lapak Pasar Emas
  9: [C([0.2, 1.62, 11.4], [1.12, 0.85, 3.3], 47), C([0.45, 1.52, 11.0], [1.17, 0.82, 3.3], 47, 0.012), "pan"], // medium arkeolog kaget
  10: [C([-0.7, 1.6, 6.9], [0.4, 1.15, 0.8], 47), C([-0.45, 1.53, 6.55], [0.45, 1.12, 0.8], 47, -0.01), "pan"], // close lab gerabah geometris
  11: [C([0.7, 1.9, 8.9], [0, 1.05, 0.7], 47, 0.01), C([0.4, 1.8, 8.5], [0, 1.02, 0.7], 47), "pan"], // medium meja artefak
  12: [C([0.3, 1.58, 8.3], [0.25, 1.15, 0.8], 47, -0.012), C([0.1, 1.5, 8.0], [0.27, 1.12, 0.8], 47), "pan"], // close pecahan India
  13: [C([-2.8, 2.3, 12.4], [0.6, 0.95, -1.8], 47), C([-2.3, 2.15, 11.7], [0.7, 0.92, -1.6], 47, 0.012), "pan"], // wide perahu dagang
  14: [C([0.2, 1.95, 13.8], [-0.1, 1.0, 2.4], 47, 0.012), C([-0.05, 1.85, 13.3], [0.0, 0.98, 2.4], 47), "pan"], // medium kampung kuno golden
  15: [C([-3.4, 3.2, 15.2], [0.6, 1.15, -2.6], 46), C([-2.9, 2.95, 14.4], [0.7, 1.1, -2.4], 46, 0.012), "pan"], // wide kuno vs candi jauh
  16: [C([0.6, 1.9, 12.2], [-0.2, 1.35, 0], 47), C([0.2, 1.75, 11.5], [-0.25, 1.3, 0], 47), "pan"], // cross-section bekal kubur
  17: [C([-0.4, 1.15, 8.4], [-0.3, 0.72, 0.2], 47, -0.01), C([-0.1, 1.05, 8.0], [-0.28, 0.7, 0.2], 47), "pan"], // cross-section close emas-tulang
  18: [C([3.6, 3.7, 17.4], [-0.2, 0.7, 3.4], 47), C([3.1, 3.45, 16.5], [-0.15, 0.68, 3.4], 47, -0.012), "pan"], // wide penggalian liar
  19: [C([1.15, 1.75, 5.7], [4.15, 0.92, -2.4], 47, -0.012), C([1.5, 1.68, 5.2], [4.2, 0.9, -2.4], 47), "pan"], // medium temuan dijual hilang
  20: [C([-1.7, 1.8, 8.0], [0.2, 1.15, 0.4], 47), C([-1.35, 1.7, 7.6], [0.25, 1.12, 0.4], 47, 0.01), "pan"], // medium lab simpan+teliti
  21: [C([-5.2, 3.2, 16.5], [0, 1.0, -1.0], 46, 0.01), C([-4.4, 2.9, 15.4], [0.1, 0.98, -0.8], 46), "pan"], // wide golden sawah kampung
  22: [C([3.0, 1.9, 11.0], [-0.6, 0.95, 1.6], 47), C([2.6, 1.8, 10.4], [-0.5, 0.92, 1.6], 47, -0.012), "pan"], // medium tukar barang pesisir
  23: [C([0.95, 1.42, 11.6], [1.42, 0.62, 3.35], 47, 0.012), C([1.15, 1.34, 11.2], [1.47, 0.6, 3.35], 47), "pan"], // close harta vs bukti dagang
  24: [C([2.9, 2.0, 10.8], [0.3, 0.8, 3.2], 47, -0.012), C([2.5, 1.9, 10.2], [0.35, 0.78, 3.2], 47), "pan"], // medium situs menunggu perlindungan
  25: [C([3.4, 2.45, 13.2], [0.3, 1.05, 1.2], 46), C([2.8, 2.2, 12.3], [0.4, 1.0, 1.5], 46, 0.012), "pan"], // wide golden slogan
};
export const camAt = (id: number, f: number): Cam => {
  const { lf, u } = beatLocal(f);
  const [a, b, mode] = CAMS[id] ?? CAMS[1];
  const k = mode === "pan" ? glide(u) : glide(lf / 36);
  const base = mix(full(a), full(b), k);
  const dk = pushK(lf, 0.00045);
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
