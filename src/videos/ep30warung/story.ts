// Ep.30 Warung Kejujuran Merapi — 25 beat 1:1 baris naskah.
// TANPA label atas/tulisan in-scene (aturan Ep.26): caption karaoke bawah saja.
// View variatif tiap beat: close counter / medium interior / wide warung /
// aerial kampung / ladang / kandang / piknik. Kamera glide halus, cut antar beat.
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

export type Light = "day" | "golden" | "night";
export type SetName = "warung" | "kampung" | "ladang" | "kandang";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: SetName; tau: (t: number) => number };
const LIGHTS_BEAT: Light[] = [
  "day", "day", "day", "day", "day", "day", "day", "day", "day", "day",
  "day", "day", "day", "night", "day", "day", "day", "day", "day", "day",
  "day", "day", "day", "night", "golden",
];
const SETS_BEAT: SetName[] = [
  "warung", "warung", "warung", "kampung", "kampung", "warung", "warung", "warung", "ladang", "warung",
  "warung", "warung", "warung", "warung", "warung", "warung", "warung", "kampung", "warung", "kampung",
  "kampung", "warung", "kandang", "warung", "kampung",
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
// warung: dinding belakang z=-1.6, rak z=-1.15 (3 tingkat y1.2/1.8/2.4),
//   meja counter permukaan y=0.92, z 0.55..1.25, x -2.6..2.6;
//   timbangan (-1.55,0.92,0.95), stoples (0.8,0.92,0.95), buku (1.8,0.92,1.0);
//   lantai z -1.6..3.2, halaman/path z>3.2, tiang teras x=+-3.4 z=2.7,
//   atap overhang y~3.5 z 2.9. Pembeli berdiri z~1.9 (depan counter),
//   pengelola z~0.1 (belakang counter) bila ada.
// kampung: warung terbuka tengah-belakang z~-3, rumah genteng samping,
//   Merapi kerucut besar latar z~-40, path tengah, halaman depan z 2..8.
// ladang: teras kebun naik ke belakang, baris tanaman, gubuk, Merapi latar.
// kandang: atap kandang kiri-belakang, pagar, tumpukan jerami, rumput.
type CamDef = [Shot, Shot, "reframe" | "pan"];
const C = (pos: V3, look: V3, fov = 47, roll = 0): Shot => ({ pos, look, fov, roll });
const CAMS: Record<number, CamDef> = {
  1: [C([-1.9, 1.75, 9.6], [0.15, 1.25, 0.4], 47, -0.01), C([-1.45, 1.62, 9.0], [0.2, 1.22, 0.45], 47, 0.008), "pan"], // HOOK medium-wide warung kosong + jam berputar
  2: [C([2.7, 1.55, 8.9], [-0.35, 1.15, 0.6], 47, 0.01), C([2.35, 1.45, 8.4], [-0.3, 1.12, 0.65], 47, -0.008), "pan"], // medium pembeli ambil dari rak lalu pergi
  3: [C([-0.5, 1.5, 7.6], [0.35, 1.3, 0.2], 47), C([-0.15, 1.42, 7.15], [0.4, 1.28, 0.25], 47, 0.01), "pan"], // medium kalender berganti + stoples penuh
  4: [C([7.2, 10.5, 22.5], [-0.3, 0.6, -2.5], 46, 0.01), C([6.2, 9.6, 21.0], [-0.35, 0.65, -2.2], 46), "pan"], // aerial kampung lereng Merapi
  5: [C([-4.6, 2.7, 14.6], [0.4, 1.0, -1.5], 47, -0.01), C([-4.0, 2.5, 13.8], [0.45, 0.98, -1.3], 47, 0.008), "pan"], // wide pulang pengungsian tenda -> rumah
  6: [C([0.9, 1.55, 6.6], [-0.25, 1.05, 1.0], 47, 0.01), C([0.65, 1.47, 6.25], [-0.2, 1.03, 1.02], 47), "pan"], // close-medium meja hitung modal kas
  7: [C([-2.8, 1.7, 8.8], [0.3, 1.1, 0.9], 47, -0.008), C([-2.4, 1.6, 8.3], [0.35, 1.08, 0.92], 47, 0.01), "pan"], // medium iuran bergantian masuk kaleng
  8: [C([1.6, 1.5, 6.9], [-0.45, 1.2, 0.4], 47), C([1.35, 1.43, 6.55], [-0.4, 1.18, 0.42], 47, -0.01), "pan"], // close-medium gula teh minyak ditaruh di rak
  9: [C([4.4, 2.9, 14.2], [-0.4, 0.9, 0.2], 47, 0.01), C([3.9, 2.7, 13.4], [-0.35, 0.88, 0.35], 47), "pan"], // wide ladang ibu petani bekerja
  10: [C([-3.1, 1.85, 10.4], [0.3, 1.2, 0.3], 47, -0.01), C([-2.65, 1.74, 9.8], [0.35, 1.18, 0.35], 47, 0.008), "pan"], // wide warung tanpa penjaga, pengelola pergi
  11: [C([-1.15, 1.62, 5.9], [-0.85, 1.12, 1.0], 47, 0.01), C([-0.95, 1.55, 5.6], [-0.8, 1.1, 1.02], 47), "pan"], // CLOSE timbangan beras + stoples
  12: [C([1.45, 1.58, 5.7], [0.72, 1.14, 1.0], 47, -0.01), C([1.28, 1.51, 5.4], [0.75, 1.12, 1.02], 47, 0.008), "pan"], // CLOSE kembalian diambil dari stoples
  13: [C([2.35, 1.6, 6.1], [1.35, 1.1, 1.05], 47, 0.008), C([2.15, 1.53, 5.8], [1.38, 1.08, 1.07], 47), "pan"], // CLOSE buku utang dicatat
  14: [C([-1.7, 1.66, 7.9], [0.45, 1.22, 0.4], 47, -0.008), C([-1.35, 1.57, 7.45], [0.5, 1.2, 0.45], 47, 0.01), "pan"], // medium malam lampu, cek buku+stok
  15: [C([0.4, 2.15, 11.6], [0.0, 1.15, 0.2], 47, 0.01), C([0.05, 2.02, 11.0], [0.05, 1.13, 0.25], 47), "pan"], // wide 26 ibu kerja beda-beda
  16: [C([-3.4, 1.8, 9.2], [0.55, 1.35, -0.4], 47, -0.01), C([1.8, 1.72, 9.0], [0.1, 1.32, -0.35], 47, 0.01), "pan"], // pan menyapu rak sembako -> tani
  17: [C([0.25, 1.52, 6.8], [0.1, 1.12, 1.0], 47), C([0.45, 1.45, 6.45], [0.15, 1.1, 1.02], 47, -0.01), "pan"], // close-medium harga: tumpukan koin lebih sedikit
  18: [C([-2.6, 1.7, 11.2], [0.35, 1.05, 1.6], 47, 0.01), C([-2.2, 1.6, 10.6], [0.4, 1.03, 1.65], 47), "pan"], // medium-wide Pak Sarjiman + warga halaman
  19: [C([2.5, 1.62, 8.2], [-0.2, 1.12, 0.8], 47, -0.01), C([2.15, 1.53, 7.8], [-0.15, 1.1, 0.85], 47, 0.008), "pan"], // medium iuran masuk -> sembako kembali
  20: [C([3.4, 2.0, 12.4], [-0.2, 1.05, 1.2], 47, 0.008), C([3.0, 1.9, 11.8], [-0.15, 1.03, 1.25], 47), "pan"], // wide Lebaran bagi amplop + ketupat
  21: [C([-4.2, 2.4, 13.6], [0.4, 0.85, 2.2], 47, -0.01), C([-3.7, 2.25, 12.9], [0.45, 0.83, 2.3], 47, 0.01), "pan"], // wide piknik tikar halaman
  22: [C([-0.3, 1.9, 10.8], [0.15, 1.3, -0.2], 47, 0.01), C([-0.05, 1.8, 10.2], [0.2, 1.28, -0.15], 47), "pan"], // wide aset: rak penuh + stoples menggunung
  23: [C([2.9, 1.75, 10.6], [-0.5, 1.0, 1.2], 47, -0.01), C([2.55, 1.65, 10.0], [-0.45, 0.98, 1.25], 47, 0.008), "pan"], // medium-wide kandang dua sapi
  24: [C([-2.2, 1.7, 9.4], [0.4, 1.2, 0.5], 47, 0.01), C([-1.85, 1.6, 8.9], [0.45, 1.18, 0.55], 47), "pan"], // medium malam pembeli tetap bayar jujur
  25: [C([2.4, 2.1, 12.0], [-0.1, 1.0, 0.6], 46, -0.008), C([3.6, 3.6, 18.2], [-0.15, 0.95, 0.2], 46, 0.01), "pan"], // wide golden slogan glide mundur Merapi
};
export const camAt = (id: number, f: number): Cam => {
  const { lf, u } = beatLocal(f);
  const [a, b, mode] = CAMS[id] ?? CAMS[1];
  const k = mode === "pan" ? glide(u) : glide(lf / 36);
  const base = mix(full(a), full(b), k);
  const dk = pushK(lf, 0.00045);
  return { ...base, pos: dolly(base.pos, base.look, dk).pos };
};

const DOF_BEAT = [9, 10, 11, 3, 5, 12, 10, 12, 5, 8, 13, 13, 13, 11, 6, 8, 12, 9, 10, 7, 7, 7, 9, 10, 5];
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
