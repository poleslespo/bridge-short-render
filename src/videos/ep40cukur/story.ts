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
// v3 (26 Des 2026, vonis Rangga: v2 beda jauh sama channel animasi YT):
// kamera DEKAT setinggi mata 2-3,3 m dari aktor utama (bukan 4-6 m),
// reframing drastis per beat: ECU wajah/prop, over-shoulder foreground,
// medium-close pinggang ke atas; wide cuma beat 3/17/33 (awal).
// Target terukur: aktor >=55% tinggi frame >=24/33, CU/ECU >=75% >=12,
// over-shoulder >=6, ECU prop >=4, reaksi wajah CU >=6, tanah kosong <=20%.
// pos/look ditulis LANGSUNG (transform lama camAt yg menjauhkan kamera dibuang).
const CAMS: Record<number, CamDef> = {
  // 1 CU reaksi: cukur dekat -> dengar -> lari ke kanan-depan, kamera track ikut
  1: [C([-0.95,1.42,6.43],[0.05,1.22,4.4],48), C([-0.3,1.42,7.08],[0.55,1.22,5],48)],
  // 2 medium-close perkenalan, pelanggan foreground kanan (over-shoulder)
  2: [C([0.95,1.4,6.9],[-0.05,1.12,4.35],48), C([0.9,1.38,6.65],[-0.02,1.12,4.35],48)],
  // 3 WIDE establishing (1/3): pangkas -> rel, kereta jauh
  3: [C([-1.9,1.65,9.6],[0,1.05,4.6],50), C([-1.55,1.58,9.4],[0.3,1.05,4.55],50)],
  // 4 medium warga menyeberang memenuhi frame, motor foreground melintas
  4: [C([1.15,1.4,7.9],[0,1.05,4.9],48), C([1.05,1.38,7.7],[0,1.05,4.9],48)],
  // 5 CU reaksi dengar kereta -> jalan ke pintu mendekati kamera
  5: [C([-0.9,1.42,6.48],[0.1,1.22,4.4],48), C([-0.25,1.4,7.03],[0.6,1.19,4.95],48)],
  // 6 medium tahan angkot, bendera foreground besar
  6: [C([-1.05,1.38,7.45],[0.05,1.05,4.55],48), C([-0.95,1.36,7.2],[0.05,1.05,4.55],48)],
  // 7 medium tabrakan: angkot+kereta terbaca, reaksi shock push-in
  7: [C([1.25,1.45,8.35],[0,1.05,4.8],49), C([1.15,1.42,7.95],[0.05,1.05,4.8],49)],
  // 8 CU lari keluar (sisi berlawanan beat 5)
  8: [C([1.05,1.42,6.48],[0.1,1.22,4.4],48), C([1.4,1.4,7.08],[0.65,1.19,5],48)],
  // 9 medium tahan motor, bendera ECU foreground
  9: [C([0.85,1.38,7.65],[-0.25,1.05,4.85],48), C([0.8,1.36,7.45],[-0.22,1.05,4.85],48)],
  // 10 medium motor+mobil+pejalan ditahan, Siswanto tengah besar
  10: [C([-1.15,1.42,7.95],[0,1.05,4.8],48), C([-1.05,1.4,7.75],[0,1.05,4.8],48)],
  // 11 CU reaksi + over-shoulder tetangga foreground kanan besar
  11: [C([-0.95,1.4,6.83],[-0.02,1.19,4.6],48), C([-0.88,1.38,6.63],[0.02,1.19,4.65],48)],
  // 12 medium track patroli kiri->kanan, antre foreground
  12: [C([0.55,1.4,7.85],[-0.55,1.05,4.85],48), C([1.45,1.4,7.85],[0.35,1.05,4.85],48)],
  // 13 ECU uang+toples di meja, Siswanto upper-body besar
  13: [C([0.7,1.36,7.0],[-0.08,1.05,4.4],47), C([0.65,1.34,6.8],[-0.05,1.05,4.4],47)],
  // 14 ECU speaker+uang serah, tetangga over-shoulder kanan
  14: [C([-0.8,1.4,7.2],[-0.05,1.1,4.4],47), C([-0.74,1.38,7.0],[-0.02,1.1,4.4],47)],
  // 15 medium pasang tiang speaker, speaker ECU di atas
  15: [C([0.85,1.45,7.35],[-0.15,1.18,4.55],48), C([0.8,1.44,7.15],[-0.12,1.2,4.55],48)],
  // 16 medium sirene nyala + tahan warga, kereta latar
  16: [C([0.95,1.42,7.8],[-0.2,1.08,4.75],48), C([0.88,1.4,7.6],[-0.18,1.08,4.75],48)],
  // 17 WIDE viral kumpul (2/3) push-in pelan
  17: [C([-1.7,1.6,9.3],[0,1.05,4.9],50), C([-1.45,1.5,8.7],[0,1.05,4.9],50)],
  // 18 medium over-shoulder petugas ambil alih, Siswanto mundur
  18: [C([-1.0,1.4,7.7],[0.15,1.08,4.8],48), C([-0.92,1.38,7.5],[0.18,1.08,4.8],48)],
  // 19 medium track jalan bawa tas, lansia menyambut foreground
  19: [C([0.7,1.4,7.75],[-0.35,1.08,4.75],48), C([1.55,1.4,7.85],[0.55,1.08,4.8],48)],
  // 20 ECU gunting cukur lansia -> bangkit senyum
  20: [C([-0.85,1.45,6.38],[0.1,1.25,4.35],47), C([-0.8,1.42,6.23],[0.08,1.22,4.4],47)],
  // 21 medium antre ganti pelanggan, kepala-kepala memenuhi frame
  21: [C([1.1,1.42,7.5],[0,1.08,4.25],48), C([1.02,1.4,7.3],[0,1.08,4.3],48)],
  // 22 medium track masuk panti, anak menyambut foreground
  22: [C([0.45,1.4,7.75],[-0.6,1.08,4.75],48), C([1.3,1.4,7.9],[0.25,1.08,4.85],48)],
  // 23 CU cukur difabel, gunting besar
  23: [C([0.85,1.42,6.53],[-0.1,1.22,4.3],47), C([0.8,1.4,6.33],[-0.08,1.22,4.35],47)],
  // 24 ECU uang di meja, lansia over-shoulder kanan
  24: [C([-0.75,1.36,7.15],[-0.08,1.05,4.45],47), C([-0.7,1.34,6.95],[-0.05,1.05,4.45],47)],
  // 25 CU reaksi senyum + salaman lansia
  25: [C([0.95,1.42,6.58],[0.05,1.22,4.4],47), C([0.9,1.4,6.38],[0.05,1.2,4.45],47)],
  // 26 CU anak selesai, lansia tepuk foreground kanan
  26: [C([-0.95,1.4,6.68],[0.05,1.19,4.4],47), C([-0.88,1.38,6.48],[0.05,1.19,4.45],47)],
  // 27 medium over-shoulder Siswanto foreground kanan, ODGJ lewat->duduk
  27: [C([-1.05,1.4,7.85],[0.02,1.08,4.8],48), C([-0.85,1.38,7.7],[0.12,1.08,4.75],48)],
  // 28 medium cukur + anak bawa tas foreground kiri
  28: [C([1.05,1.42,7.6],[0.05,1.1,4.5],48), C([0.98,1.4,7.4],[0.05,1.1,4.5],48)],
  // 29 CU sertifikat ECU + salaman
  29: [C([-0.8,1.42,7.35],[0,1.12,4.4],47), C([-0.76,1.4,7.15],[0,1.12,4.4],47)],
  // 30 medium letak sertifikat -> kembali mencukur
  30: [C([1.0,1.42,7.55],[0,1.1,4.45],48), C([0.94,1.4,7.35],[0,1.1,4.45],48)],
  // 31 medium tahan motor, bendera foreground
  31: [C([1.05,1.42,7.95],[-0.05,1.08,4.85],48), C([0.98,1.4,7.75],[-0.02,1.08,4.85],48)],
  // 32 CU salaman ODGJ senyum
  32: [C([-0.9,1.42,6.53],[0.05,1.22,4.4],47), C([-0.85,1.4,6.33],[0.05,1.2,4.45],47)],
  // 33 WIDE penutup (3/3) warga menyeberang -> push-in Siswanto besar di akhir
  33: [C([-1.8,1.62,9.5],[0,1.05,4.8],50), C([-1.15,1.45,7.9],[-0.2,1.1,4.7],48)],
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
