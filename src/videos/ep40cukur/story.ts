// Ep.40 Tukang Cukur Perlintasan Banyuwangi — 33 beat = 33 baris 1:1.
// Peta kamera+aksi: track hanya saat tokoh berpindah (1,9,22,23,27),
// push-in reveal (3,14,29), pan membuka rel (4,18), diam saat aksi
// sendiri bergerak (cukur, tahan, serah). Tidak ada gerak sama berurutan.
import { FPS, TOTAL, LINES, BEAT_START, BEAT_FRAMES, VISUAL_ID, beatAt, beatLocal } from "./timing";
export { FPS, TOTAL, beatAt, beatLocal };
export const D0 = 0;
export type V3 = [number, number, number];
export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 4;
export const ramp = (u: number, u0: number, du: number) => smooth((u - u0) / du);
export type Light = "day" | "golden" | "night";
export type SetName = "cukurIn" | "rel" | "relSirene" | "relPalang" | "toko" | "panti" | "graha" | "rumah" | "dinas";
const LIGHTS_BEAT: Light[] = ["day","day","day","day","golden","golden","golden","day","day","day","day","day","day","day","day","day","day","day","golden","day","day","day","day","day","golden","day","golden","day","day","day","golden","day","day"];
const SETS_BEAT: SetName[] = ["cukurIn","cukurIn","rel","rel","cukurIn","rel","rel","cukurIn","rel","rel","rel","relSirene","cukurIn","toko","relSirene","relSirene","relSirene","relPalang","relPalang","cukurIn","panti","panti","graha","cukurIn","rumah","panti","rumah","panti","dinas","dinas","relSirene","panti","rel"];
export type ShotDef = { id: number; a: number; b: number; light: Light; set: SetName; tau: (t: number) => number };
export const SHOTS: ShotDef[] = SETS_BEAT.map((set, i) => ({ id: i + 1, a: 0, b: TOTAL, light: LIGHTS_BEAT[i], set, tau: (t: number) => t }));
export const visualAt = (f: number): number => VISUAL_ID[beatAt(f) - 1];
export const FLASH_AT = 99999;
export const shotAt = (f: number) => SHOTS[visualAt(f) - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => [{ id: visualAt(f), alpha: 1 }];
export type Cam = { pos: V3; look: V3; fov: number; roll: number };
type Shot = Partial<Cam> & { pos: V3; look: V3 };
const mix = (a: Cam, b: Cam, k: number): Cam => ({ pos: a.pos.map((v, i) => v + (b.pos[i] - v) * k) as V3, look: a.look.map((v, i) => v + (b.look[i] - v) * k) as V3, fov: a.fov + (b.fov - a.fov) * k, roll: a.roll + (b.roll - a.roll) * k });
const full = (c: Shot): Cam => ({ fov: 47, roll: 0, ...c });
type CamDef = [Shot, Shot];
const C = (pos: V3, look: V3, fov = 47, roll = 0): Shot => ({ pos, look, fov, roll });
// diam = pos sama persis; track = pos+look geser sejajar; push = z mengecil
// v4 (26 Des 2026, vonis Rangga v3: "mlh km buat zoom bgt" — v3 aktor
// >=55% di 30/33 + CU >=75% 13 beat kebablasan, kepala/kaki kepotong).
// V4 SEDANG di tengah v2 (30-40% kejauhan) dan v3: aktor utama 45-60%
// tinggi frame mayoritas beat (jarak kamera ~3,6-4,4 m), kepala-kaki
// UTUH + ruang napas atas/bawah (look y ~0,92-0,98), CU sesekali maks
// ~70% (beat 1/5/13/20/25/32, d~3,0-3,2 m), wide maks 3 (3/17/33-awal,
// aktor >=35%), foreground over-shoulder utuh/tidak kepotong besar.
const CAMS: Record<number, CamDef> = {
  // 1 CU reaksi: cukur dekat -> dengar -> lari ke kanan-depan, kamera track ikut
  1: [C([-1.32,1.30,7.08],[0,0.92,4.4],48), C([-1.06,1.36,8.37],[0.32,0.92,5],48)],
  // 2 medium-close perkenalan, pelanggan foreground kanan (over-shoulder)
  2: [C([1.44,1.49,8.15],[-0.05,0.95,4.35],48), C([1.46,1.49,8.04],[-0.02,0.95,4.35],48)],
  // 3 WIDE establishing (1/3): pangkas -> rel, kereta jauh
  3: [C([-1.98,1.57,9.80],[0,0.95,4.6],50), C([-1.76,1.57,9.57],[0.15,0.95,4.55],50)],
  // 4 medium warga menyeberang memenuhi frame, motor foreground melintas
  4: [C([1.55,1.54,8.94],[0,0.95,4.9],48), C([1.48,1.54,8.86],[0,0.95,4.9],48)],
  // 5 CU reaksi dengar kereta -> jalan ke pintu mendekati kamera
  5: [C([-1.49,1.34,7.50],[0,0.92,4.4],48), C([-1.17,1.41,8.59],[0.32,0.92,4.95],48)],
  // 6 medium tahan angkot, bendera foreground besar
  6: [C([-1.45,1.52,8.50],[0.05,0.95,4.55],48), C([-1.39,1.52,8.36],[0.05,0.95,4.55],48)],
  // 7 medium tabrakan: angkot+kereta terbaca, reaksi shock push-in
  7: [C([1.47,1.54,8.97],[0,0.95,4.8],49), C([1.38,1.53,8.74],[0,0.95,4.8],49)],
  // 8 CU lari keluar (sisi berlawanan beat 5)
  8: [C([1.66,1.38,7.93],[0.05,0.92,4.4],48), C([1.75,1.43,8.89],[0.35,0.92,5],48)],
  // 9 medium tahan motor, bendera ECU foreground
  9: [C([1.46,1.54,8.83],[-0.1,0.95,4.85],48), C([1.41,1.53,8.69],[-0.1,0.95,4.85],48)],
  // 10 medium motor+mobil+pejalan ditahan, Siswanto tengah besar
  10: [C([-1.48,1.55,8.86],[0,0.95,4.8],48), C([-1.40,1.54,8.73],[0,0.95,4.8],48)],
  // 11 CU reaksi + over-shoulder tetangga foreground kanan besar
  11: [C([-1.55,1.42,8.32],[0,0.95,4.6],48), C([-1.63,1.41,8.23],[0,0.95,4.65],48)],
  // 12 medium track patroli kiri->kanan, antre foreground
  12: [C([1.22,1.54,8.86],[-0.25,0.95,4.85],48), C([1.65,1.54,8.86],[0.18,0.95,4.85],48)],
  // 13 ECU uang+toples di meja, Siswanto upper-body besar
  13: [C([0.86,1.43,7.45],[-0.05,0.95,4.4],47), C([0.81,1.43,7.36],[-0.05,0.95,4.4],47)],
  // 14 ECU speaker+uang serah, tetangga over-shoulder kanan
  14: [C([-1.04,1.52,8.29],[0,0.98,4.4],47), C([-1.05,1.51,8.19],[0,0.98,4.4],47)],
  // 15 medium pasang tiang speaker, speaker ECU di atas
  15: [C([1.41,1.53,8.63],[-0.05,1.02,4.55],48), C([1.35,1.50,8.49],[-0.05,1.02,4.55],48)],
  // 16 medium sirene nyala + tahan warga, kereta latar
  16: [C([1.34,1.55,8.57],[-0.1,1,4.75],48), C([1.27,1.53,8.43],[-0.1,1,4.75],48)],
  // 17 WIDE viral kumpul (2/3) push-in pelan
  17: [C([-1.97,1.57,10.00],[0,0.95,4.9],50), C([-1.79,1.57,9.59],[0,0.95,4.9],50)],
  // 18 medium over-shoulder petugas ambil alih, Siswanto mundur
  18: [C([-1.53,1.51,8.78],[0.05,0.95,4.8],48), C([-1.51,1.49,8.62],[0.05,0.95,4.8],48)],
  // 19 medium track jalan bawa tas, lansia menyambut foreground
  19: [C([1.15,1.48,8.55],[-0.18,0.95,4.75],48), C([1.54,1.47,8.63],[0.28,0.95,4.8],48)],
  // 20 ECU gunting cukur lansia -> bangkit senyum
  20: [C([-1.50,1.36,7.55],[0,0.92,4.35],47), C([-1.62,1.41,7.76],[0,0.92,4.4],47)],
  // 21 medium antre ganti pelanggan, kepala-kepala memenuhi frame
  21: [C([1.47,1.52,8.59],[0,0.95,4.25],48), C([1.43,1.52,8.49],[0,0.95,4.3],48)],
  // 22 medium track masuk panti, anak menyambut foreground
  22: [C([1.17,1.48,8.60],[-0.18,0.95,4.75],48), C([1.45,1.47,8.71],[0.12,0.95,4.85],48)],
  // 23 CU cukur difabel, gunting besar
  23: [C([1.49,1.36,7.92],[-0.05,0.92,4.3],47), C([1.51,1.36,7.86],[-0.05,0.92,4.35],47)],
  // 24 ECU uang di meja, lansia over-shoulder kanan
  24: [C([-0.97,1.52,8.36],[0,0.95,4.45],47), C([-0.99,1.51,8.25],[0,0.95,4.45],47)],
  // 25 CU reaksi senyum + salaman lansia
  25: [C([1.20,1.31,7.30],[0,0.92,4.4],47), C([1.22,1.33,7.23],[0,0.92,4.45],47)],
  // 26 CU anak selesai, lansia tepuk foreground kanan
  26: [C([-1.60,1.38,8.05],[0,0.92,4.4],47), C([-1.62,1.37,7.98],[0,0.92,4.45],47)],
  // 27 medium over-shoulder Siswanto foreground kanan, ODGJ lewat->duduk
  27: [C([-1.43,1.50,8.88],[0,0.95,4.8],48), C([-1.26,1.47,8.72],[0.05,0.95,4.75],48)],
  // 28 medium cukur + anak bawa tas foreground kiri
  28: [C([1.30,1.49,8.53],[0,0.95,4.5],48), C([1.25,1.47,8.39],[0,0.95,4.5],48)],
  // 29 CU sertifikat ECU + salaman
  29: [C([-1.05,1.47,8.29],[0,0.95,4.4],47), C([-1.05,1.46,8.19],[0,0.95,4.4],47)],
  // 30 medium letak sertifikat -> kembali mencukur
  30: [C([1.30,1.49,8.48],[0,0.95,4.45],48), C([1.26,1.47,8.33],[0,0.95,4.45],48)],
  // 31 medium tahan motor, bendera foreground
  31: [C([1.36,1.49,8.69],[0,0.95,4.85],48), C([1.28,1.48,8.56],[0,0.95,4.85],48)],
  // 32 CU salaman ODGJ senyum
  32: [C([-1.46,1.35,7.68],[0,0.92,4.4],47), C([-1.50,1.37,7.59],[0,0.92,4.45],47)],
  // 33 WIDE penutup (3/3) warga menyeberang -> push-in Siswanto besar di akhir
  33: [C([-1.99,1.57,10.00],[0,0.95,4.8],50), C([-1.30,1.51,8.75],[-0.1,0.95,4.7],48)],
};
export const camAt = (id: number, f: number): Cam => {
  const { u } = beatLocal(f);
  const [a, b] = CAMS[id] ?? CAMS[1];
  // gerak kamera di jendela tengah beat, hold awal/akhir (bukan glide penuh)
  return mix(full(a), full(b), glide(Math.max(0, Math.min(1, (u - 0.12) / 0.68))));
};
// tokoh tidak pernah DOF-blur (aturan terkunci); semua tajam
const DOF_BEAT = [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0];
export const dofAt = (f: number): { cInf: number; focus?: (f: number) => V3 } => ({ cInf: DOF_BEAT[visualAt(f) - 1] ?? 1 });
export const CAPTIONS = LINES.map((line, i) => ({ a: BEAT_START[i], b: BEAT_START[i] + BEAT_FRAMES[i], words: line.split(" ") }));
export const captionAt = (f: number) => {
  const c = CAPTIONS[beatAt(f) - 1];
  const weights = c.words.map((w) => w.length + 2);
  const total = weights.reduce((s, w) => s + w, 0);
  let acc = c.a;
  const spans = c.words.map((w, i) => { const dur = ((c.b - c.a) * weights[i]) / total; const s = { w, a: acc, b: acc + dur }; acc += dur; return s; });
  const idx = spans.findIndex((s) => f >= s.a && f < s.b);
  return { spans, active: idx < 0 ? spans.length - 1 : idx };
};
