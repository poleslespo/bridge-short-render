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
  1: [C([4.1, 1.08, 11.8], [-0.35, 1.38, 0.1], 50, 0.012), C([2.9, 1.22, 10.9], [-0.25, 1.34, 0.2], 50, -0.008), "pan"], // HOOK rendah dari halaman kanan, kursi kosong
  2: [C([-3.9, 1.72, 8.4], [-0.7, 1.18, 0.7], 48, -0.01), C([2.6, 1.52, 9.6], [0.75, 1.12, 1.0], 48, 0.01), "pan"], // tracking mengikuti pembeli pergi
  3: [C([2.05, 1.92, 5.35], [0.55, 1.22, 0.75], 46, 0.01), C([1.72, 1.8, 5.05], [0.5, 1.2, 0.8], 46), "pan"], // CLOSE stoples+buku+kalender
  4: [C([-7.4, 9.8, 18.6], [0.3, 0.6, -2.0], 46, -0.012), C([-5.9, 8.8, 17.2], [0.25, 0.65, -1.8], 46, 0.006), "pan"], // aerial diagonal kiri lereng Merapi
  5: [C([0.2, 3.55, 16.8], [0, 0.95, 0.6], 48), C([-0.5, 3.25, 15.9], [0.1, 0.95, 0.8], 48, 0.008), "pan"], // wide tinggi tenda pengungsian + pulang
  6: [C([0.25, 3.25, 6.4], [-0.2, 0.98, 1.25], 46, -0.01), C([0.05, 3.05, 6.1], [-0.15, 1.0, 1.3], 46), "pan"], // high-angle CLOSE hitung uang meja
  7: [C([-4.8, 2.25, 10.8], [0.45, 1.08, 0.8], 48, 0.01), C([-4.15, 2.08, 10.2], [0.4, 1.06, 0.85], 48, -0.008), "pan"], // diagonal jauh iuran bergantian
  8: [C([-2.75, 1.95, 5.75], [-1.15, 1.35, 0.1], 46, -0.01), C([2.45, 1.82, 5.95], [0.75, 1.3, 0.15], 46, 0.01), "pan"], // pan CLOSE rak gula-teh-minyak
  9: [C([1.95, 1.22, 8.9], [-0.85, 0.92, 2.9], 48, 0.012), C([1.55, 1.32, 8.35], [-0.8, 0.94, 3.0], 48, -0.006), "pan"], // rendah CLOSE cangkul ladang
  10: [C([5.0, 2.05, 13.0], [-0.25, 1.22, 0.3], 48, -0.01), C([4.35, 1.9, 12.3], [-0.2, 1.2, 0.4], 48, 0.008), "pan"], // wide luar warung pengelola pergi
  11: [C([-2.65, 1.78, 5.55], [-1.05, 1.16, 1.15], 46, 0.01), C([-2.35, 1.68, 5.3], [-1.0, 1.14, 1.18], 46), "pan"], // CLOSE samping timbangan beras
  12: [C([1.85, 2.72, 5.75], [0.55, 1.12, 1.1], 46, -0.01), C([1.6, 2.55, 5.45], [0.58, 1.1, 1.12], 46, 0.008), "pan"], // top-angle CLOSE kembalian stoples
  13: [C([3.05, 2.05, 5.35], [1.45, 1.08, 1.15], 46, 0.01), C([2.8, 1.94, 5.1], [1.48, 1.06, 1.18], 46), "pan"], // over-shoulder CLOSE buku utang
  14: [C([-3.45, 1.85, 8.9], [0.55, 1.22, 0.35], 47, 0.01), C([-3.0, 1.72, 8.45], [0.5, 1.2, 0.42], 47, -0.008), "pan"], // malam dari kiri cek stok
  15: [C([0.15, 3.75, 13.8], [0, 1.05, 0.7], 48, -0.01), C([-0.35, 3.5, 13.1], [0.05, 1.04, 0.8], 48, 0.008), "pan"], // wide tinggi 26 ibu stasiun kerja
  16: [C([-4.45, 2.05, 11.1], [0.35, 1.3, -0.2], 48, -0.012), C([3.75, 1.92, 10.9], [-0.05, 1.28, -0.15], 48, 0.012), "pan"], // pan lebar sembako ke tani utuh
  17: [C([-1.05, 1.32, 5.45], [0.05, 1.14, 1.15], 46, 0.01), C([-0.8, 1.4, 5.2], [0.1, 1.12, 1.18], 46, -0.008), "pan"], // CLOSE rendah tumpukan koin harga
  18: [C([-3.65, 1.95, 11.5], [0.35, 1.02, 2.2], 48, 0.01), C([-3.15, 1.82, 10.9], [0.4, 1.0, 2.3], 48, -0.008), "pan"], // medium halaman lingkaran keluarga
  19: [C([4.25, 1.72, 9.1], [-0.35, 1.12, 0.8], 47, -0.01), C([3.8, 1.6, 8.65], [-0.3, 1.1, 0.85], 47, 0.008), "pan"], // reverse angle kanan modal kembali
  20: [C([-4.85, 2.65, 14.3], [0.25, 1.02, 1.6], 48, -0.01), C([-4.25, 2.45, 13.6], [0.3, 1.0, 1.7], 48, 0.008), "pan"], // wide kiri Lebaran amplop
  21: [C([3.45, 1.48, 12.1], [-0.35, 0.82, 3.4], 48, 0.012), C([2.95, 1.58, 11.5], [-0.3, 0.84, 3.5], 48, -0.008), "pan"], // rendah piknik anak bola tengah
  22: [C([4.05, 2.45, 11.8], [-0.3, 1.24, -0.1], 48, -0.01), C([3.55, 2.28, 11.15], [-0.25, 1.22, 0], 48, 0.008), "pan"], // wide berlawanan aset melimpah
  23: [C([0.45, 2.3, 14.2], [-0.15, 0.95, 0.7], 48, -0.008), C([0.05, 2.12, 13.5], [-0.1, 0.94, 0.8], 48, 0.008), "pan"], // wide kandang dua sapi utuh
  24: [C([3.35, 1.58, 7.9], [0.1, 1.18, 0.8], 47, -0.01), C([3.0, 1.5, 7.55], [0.15, 1.16, 0.85], 47, 0.008), "pan"], // malam CLOSE kanan bayar jujur
  25: [C([2.6, 2.1, 12.2], [-0.15, 1.02, 1.0], 46, -0.008), C([3.6, 3.3, 16.4], [-0.2, 0.95, 0.2], 46, 0.01), "pan"], // golden glide mundur slogan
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
