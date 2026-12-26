// Ep.39 Pak Habib Bantul — 33 beat = 33 baris narasi 1:1.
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
export type SetName = "gang" | "malioboro" | "makam" | "emperan" | "shalat" | "rumah" | "masjid" | "ruang" | "kali" | "panti" | "ruangPanti";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: SetName; tau: (t: number) => number };
const LIGHTS_BEAT: Light[] = ["night","day","golden","day","day","night","day","day","night","day","night","day","day","day","golden","day","day","day","day","day","day","day","day","day","day","golden","night","golden","golden","day","day","night","golden"];
const SETS_BEAT: SetName[] = ["ruang","gang","makam","malioboro","malioboro","emperan","rumah","rumah","emperan","kali","emperan","shalat","shalat","masjid","makam","makam","gang","gang","panti","ruangPanti","ruangPanti","panti","panti","panti","gang","malioboro","gang","makam","emperan","panti","ruangPanti","ruang","makam"];
export const SHOTS: ShotDef[] = SETS_BEAT.map((set, i) => ({ id: i + 1, a: 0, b: TOTAL, light: LIGHTS_BEAT[i], set, tau: (t: number) => t }));
export const visualAt = (f: number): number => VISUAL_ID[beatAt(f) - 1];
export const FLASH_AT = 99999;
export const shotAt = (f: number) => SHOTS[visualAt(f) - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => [{ id: visualAt(f), alpha: 1 }];
export type Cam = { pos: V3; look: V3; fov: number; roll: number };
// v4 (26 Des, penolakan v3 "Apa sih mlh km buat zoom bgt"):
// framing SEDANG di tengah v2 (aktor 30-40%, terlalu jauh) dan v3
// (57-87%, CU/ECU >=75% di 20/33, OS foreground kepotong 13 beat).
// Target v4: aktor utama 45-60% tinggi frame mayoritas beat (medium/
// medium-wide, kepala-kaki utuh, ruang napas atas+bawah, caption bawah
// tidak menutup kaki), CU hanya 4 beat (1,21,22,28) maks ~64% tanpa
// kepala kepotong, wide maks 3 beat (11,23,24) aktor min ~38%,
// over-shoulder foreground kepotong DIHAPUS (pendukung utuh di bidang
// aksi, lihat cast.ts). Aktor dewasa gambar ~1,58 m x skala ~1,12
// (audit v3 lupa mengalikan skala, persennya kekecilan ~12%);
// fov 48 -> tinggi frame di aktor = 0,89*jarak, jadi jarak 3,1 =
// aktor ~64% (CU), 3,8 = ~52%, 4,15 = ~48%, 5,0 = ~40% (wide).
// lookY ~0,85 (CU 0,72) menaruh kaki di ~75% tinggi frame (di atas
// caption MarginV 300/1920) dan kepala di ~13-25% (ruang napas).
// Kamera sedikit di atas look (+0,42) + sudut samping +-9-13 derajat:
// set terbaca 3/4 berlapis, bukan frontal, bukan zoom filler; jarak
// hampir tetap per beat, lookX bergerak parsial mengikuti aksi.
// Tabel: [jarakAwal, jarakAkhir, lookXawal, lookXakhir, lookY, lookZ,
// sudutSampingDerajat, rollDerajat].
type Shot4 = [number, number, number, number, number, number, number, number];
const SHOTS4: Record<number, Shot4> = {
  1: [3.10, 3.25, -0.25, 0.25, 0.72, 4.65, -10, 1],   // CU telepon+wajah -> bangkit keluar
  2: [3.90, 3.90, -0.20, 0.15, 0.85, 4.90, 12, -1],   // MS Habib melintas, tetangga utuh mengejek
  3: [4.15, 4.15, -0.30, 0.30, 0.88, 4.85, -13, 0],   // MS usung keranda melintas makam
  4: [3.75, 3.75, -0.20, 0.15, 0.80, 4.75, 11, 1],    // MS muda jalan->duduk karton
  5: [4.00, 4.00, -0.20, 0.20, 0.85, 4.80, -12, -1],  // MS kejar razia, tertangkap
  6: [3.45, 3.45, -0.25, -0.10, 0.68, 4.80, 9, 0],    // MS duduk rebah selimut, orang lewat utuh
  7: [3.90, 3.90, 0.00, 0.00, 0.92, 4.50, -11, 1],    // MS papan Hafara diangkat-dipaku
  8: [4.05, 4.05, 0.00, 0.00, 0.80, 4.80, 12, 0],     // MS sambut anak masuk duduk makan
  9: [3.85, 3.85, -0.15, 0.10, 0.85, 4.65, -12, -1],  // MS telepon->jalan->angkat keranda
  10: [4.15, 4.15, -0.30, 0.30, 0.88, 4.90, 13, 0],   // MS usung keranda pinggir kali
  11: [4.65, 4.65, -0.10, 0.05, 0.95, 4.80, -12, 1],  // WIDE ambulans masuk, keranda dimuat
  12: [3.55, 3.55, -0.05, 0.05, 0.78, 4.80, 10, 0],   // MS gayung menyiram keranda tertutup
  13: [3.70, 3.70, 0.00, 0.00, 0.80, 4.95, -9, 0],    // MS salat sinkron rukuk-sujud
  14: [4.00, 4.00, 0.02, 0.02, 0.80, 4.75, 12, -1],   // MS gali->keranda turun tali->timbun
  15: [4.10, 4.10, 0.00, 0.00, 0.82, 4.85, -12, 0],   // MS tabur bunga->pergi berlawanan
  16: [3.65, 3.65, -0.05, 0.15, 0.82, 4.70, 11, 1],   // MS nisan polos+sapu daun
  17: [3.90, 3.90, -0.05, 0.05, 0.85, 4.80, -12, -1], // MS kabar berantai A->B->C utuh
  18: [4.15, 4.15, -0.30, 0.30, 0.88, 4.90, 12, 0],   // MS usung keranda, tetangga geleng utuh
  19: [3.90, 3.90, 0.00, 0.05, 0.80, 4.80, -11, 1],   // MS sajikan piring->penghuni makan
  20: [3.95, 3.95, -0.05, 0.05, 0.78, 4.90, 11, 0],   // MS relawan melayani 3 penghuni duduk
  21: [3.15, 3.15, 0.00, 0.00, 0.72, 4.80, -10, 0],   // CU suapi->selimut->dampingi
  22: [3.25, 3.25, 0.00, 0.00, 0.78, 4.45, 10, 1],    // CU medali terpasang di dada
  23: [4.65, 4.65, -0.05, -0.05, 0.95, 4.85, -8, 0],  // WIDE antrean penghuni duduk
  24: [5.00, 5.00, 0.00, 0.00, 1.00, 4.85, 11, 0],    // WIDE halaman 94 penghuni, menghitung
  25: [4.00, 4.00, -0.20, 0.20, 0.85, 4.75, -12, -1], // MS antar bantuan 2 rumah
  26: [4.00, 4.00, -0.20, 0.20, 0.85, 4.90, 12, 1],   // MS flashback diburu razia
  27: [4.20, 4.20, -0.15, 0.15, 0.88, 4.95, -11, 0],  // MS motor tegak melintas berhenti
  28: [3.20, 3.20, -0.10, 0.10, 0.75, 4.80, 10, 0],   // CU datang->tabur bunga->doa nisan
  29: [3.50, 3.50, -0.20, -0.10, 0.68, 4.85, -10, -1],// MS anak ulur tangan diabaikan
  30: [4.15, 4.15, 0.00, 0.00, 0.88, 4.85, 12, 1],    // MS aktivitas panti sapu/bola/jemur
  31: [4.00, 4.00, -0.05, 0.10, 0.80, 4.85, -11, 0],  // MS suapi+bantu lansia berdiri jalan
  32: [3.60, 3.75, -0.25, 0.25, 0.78, 4.65, 10, -1],  // MS telepon lagi->bangkit berangkat
  33: [3.90, 3.90, 0.05, 0.15, 0.85, 4.90, -12, 0],   // MS pasang nisan+tabur+doa->pulang
};
export const camAt = (id: number, f: number): Cam => {
  const { u } = beatLocal(f);
  const d = SHOTS4[id] ?? SHOTS4[1];
  const k = glide(u);
  const dist = d[0] + (d[1] - d[0]) * k;
  const look: V3 = [d[2] + (d[3] - d[2]) * k, d[4], d[5]];
  const az = (d[6] * Math.PI) / 180;
  // kamera sedikit di atas look: tanah berlapis terbaca, kaki di atas caption.
  const pos: V3 = [look[0] + Math.sin(az) * dist, look[1] + 0.42, look[2] + Math.cos(az) * dist];
  return { pos, look, fov: 48, roll: (d[7] * Math.PI) / 180 };
};
const DOF_BEAT = [1,1,0,1,0,1,0,1,1,0,1,1,0,0,0,1,1,1,0,1,1,1,1,0,0,0,0,1,1,0,1,1,0];
export const dofAt = (f: number): { cInf: number; focus?: (f: number) => V3 } => ({ cInf: DOF_BEAT[visualAt(f) - 1] ?? 2 });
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
