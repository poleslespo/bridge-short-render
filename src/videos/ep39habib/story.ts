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
// v3 (26 Des, penolakan "beda jauh sama channel animasi di YouTube"):
// bahasa shot referensi konon/Jadi Gini Ya — tokoh BESAR memenuhi frame.
// Kamera dekat 2-3 m setinggi mata, cut tiap beat skala/sudut beda drastis:
// ECU wajah/prop, CU reaksi, over-shoulder foreground, medium-close,
// wide establishing hanya beat 24. Aktor dewasa ~1,58 m; fov 48 ->
// tinggi frame di aktor = 0,89*jarak, jadi jarak 2,0 = aktor 89% frame,
// 2,5 = 71%, 2,9 = 61%, 3,1 = 57%, 4,2 (wide) = 42%.
// Tabel per beat: [jarakAwal, jarakAkhir, lookXawal, lookXakhir, lookY,
// lookZ, sudutSampingDerajat, rollDerajat]. lookX bergerak PARSIAL
// mengikuti aksi (tracking penuh membatalkan gerak tokoh, pelajaran v2);
// tokoh tetap melintasi frame dan boleh masuk/keluar tepi dekat kamera.
// Sudut samping bergantian tanda supaya set terbaca 3/4, bukan frontal.
type Shot3 = [number, number, number, number, number, number, number, number];
const SHOTS3: Record<number, Shot3> = {
  1: [2.05, 2.35, -0.32, 0.38, 0.98, 4.65, -10, 1],   // ECU telepon+wajah -> keluar
  2: [2.65, 2.65, -0.38, 0.18, 1.05, 4.95, 12, -1],   // OS tetangga tertawa, Habib melintas dekat
  3: [2.95, 2.85, -0.42, 0.22, 0.95, 4.85, -13, 0],   // MS usung keranda
  4: [2.55, 2.45, -0.30, 0.28, 0.95, 4.75, 11, 1],    // muda jalan->duduk, anak OS
  5: [2.75, 2.60, -0.32, 0.32, 1.02, 4.80, -12, -1],  // kejar razia, reaksi tertangkap
  6: [2.05, 2.15, -0.34, -0.22, 0.72, 4.80, 9, 0],    // CU wajah tidur emperan, OS lewat
  7: [2.55, 2.45, 0.00, 0.00, 1.12, 4.45, -11, 1],    // ECU papan Hafara diangkat
  8: [2.95, 2.85, -0.05, 0.05, 0.95, 4.80, 12, 0],    // OS Habib sambut anak masuk
  9: [2.65, 2.55, -0.28, 0.24, 1.00, 4.65, -12, -1],  // telepon->angkat keranda, OS relawan
  10: [2.95, 2.85, -0.40, 0.24, 0.95, 4.90, 13, 0],   // MS usung pinggir kali
  11: [2.95, 2.85, -0.10, 0.18, 0.98, 4.80, -12, 1],  // ambulans masuk, OS warga mundur
  12: [2.45, 2.35, -0.12, 0.02, 1.02, 4.80, 10, 0],   // ECU gayung+air ke keranda
  13: [2.55, 2.55, 0.05, 0.05, 1.00, 4.85, -9, 0],    // CU salat sinkron
  14: [2.75, 2.65, 0.02, 0.08, 0.88, 4.70, 12, -1],   // gali->keranda turun tali
  15: [2.55, 2.70, 0.02, 0.02, 0.95, 4.80, -12, 0],   // tabur bunga->pergi berlawanan
  16: [2.35, 2.25, -0.05, 0.18, 0.92, 4.65, 11, 1],   // ECU nisan polos+sapu
  17: [2.55, 2.45, -0.08, 0.10, 1.05, 4.75, -12, -1], // OS reaksi kabar berantai
  18: [2.75, 2.60, -0.34, 0.20, 1.00, 4.90, 12, 0],   // usung keranda, OS tetangga geleng
  19: [2.65, 2.55, -0.08, 0.08, 0.95, 4.80, -11, 1],  // sajikan+makan
  20: [2.55, 2.55, -0.10, 0.12, 0.90, 4.90, 11, 0],   // relawan OS melayani 3 penghuni
  21: [2.15, 2.05, -0.05, 0.05, 0.88, 4.80, -10, 0],   // CU suapi->selimut->dampingi
  22: [2.25, 2.15, 0.02, 0.05, 1.05, 4.55, 10, 1],    // ECU medali terpasang
  23: [3.15, 3.05, -0.05, 0.05, 0.98, 4.85, -12, 0],   // antrean 70, OS Habib foreground
  24: [4.25, 4.10, 0.00, 0.00, 1.08, 4.85, 11, 0],    // WIDE satu-satunya: 94 penghuni
  25: [2.65, 2.55, -0.28, 0.30, 1.00, 4.70, -12, -1], // antar bantuan 2 rumah
  26: [2.65, 2.50, -0.30, 0.30, 1.02, 4.90, 12, 1],   // flashback diburu razia
  27: [3.05, 2.90, -0.18, 0.22, 0.95, 4.95, -11, 0],  // motor melintas, OS relawan
  28: [2.15, 2.05, -0.18, 0.12, 1.00, 4.80, 10, 0],   // CU datang->tabur->doa
  29: [2.25, 2.35, -0.30, -0.18, 0.80, 4.85, -10, -1],// CU anak ulur tangan, OS lewat
  30: [2.75, 2.65, -0.05, 0.08, 0.98, 4.80, 12, 1],   // aktivitas panti+bola OS
  31: [2.55, 2.45, -0.08, 0.16, 0.95, 4.85, -11, 0],  // suapi+bantu lansia jalan, OS relawan
  32: [2.05, 2.35, -0.32, 0.40, 0.98, 4.65, 10, -1],  // ECU telepon lagi->berangkat
  33: [2.75, 2.55, 0.05, 0.22, 0.95, 4.95, -12, 0],   // nisan+doa->pulang mendekat kamera
};
export const camAt = (id: number, f: number): Cam => {
  const { u } = beatLocal(f);
  const d = SHOTS3[id] ?? SHOTS3[1];
  const k = glide(u);
  const dist = d[0] + (d[1] - d[0]) * k;
  const look: V3 = [d[2] + (d[3] - d[2]) * k, d[4], d[5]];
  const az = (d[6] * Math.PI) / 180;
  // kamera setinggi mata tokoh (sedikit di atas look), bukan dari atas:
  // tanah kosong terpotong, langit minim, set mengisi frame.
  const pos: V3 = [look[0] + Math.sin(az) * dist, look[1] + 0.04, look[2] + Math.cos(az) * dist];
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
