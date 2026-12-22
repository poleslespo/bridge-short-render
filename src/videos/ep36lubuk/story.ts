// Ep.36 Lubuk Larangan Karak Apung, Bungo, Jambi — 32 beat placeholder
// (naskah final jalur audio; pemetaan di ep36-lubuk/peta-visual.md).
// Set persis cerita: Sungai Batang Bungo lubuk dalam + papan larangan,
// pos penjaga pemuda, bawah air cekungan, masjid dusun, jalan mudik,
// rumah panggung Melayu Jambi, sungai panen, meja timbang panitia,
// madrasah, dapur + ruang makan rumah panggung, madrasah luar.
// Gate: hero wide sungai 2 beat (12, 32), CU/ECU 1,4,6,14,15,18,20,21,
// 23,24 (10), lokasi 13 set, cahaya pagi golden/siang/bawah-air teal/
// hujan/sore panen golden/malam lampu (6 mood).
// Kamera+aksi sesuai cerita, nol 2 beat berurutan gerakan sama:
// 1 push reveal ikan, 2 track warga, 3 diam tegur, 4 tilt jala turun,
// 5 pan bawah air, 6 diam ECU telur, 7 crane musim, 8 diam senja,
// 9 pan masjid, 10 track mudik, 11 push sambut, 12 diam wide panen,
// 13 track mencebur, 14 diam CU tarik jala, 15 push ikan lompat,
// 16 diam tolak setrum, 17 track keranjang, 18 push ECU timbang,
// 19 diam bagi wadah, 20 push CU serah ikan, 21 diam ECU amplop,
// 22 pan madrasah, 23 push ECU buku, 24 diam CU wajan, 25 pan makan,
// 26 track antar piring, 27 crane gotong royong, 28 tilt tali/papan,
// 29 track patroli malam, 30 pan anak ikan, 31 diam lambai,
// 32 crane-out wide penutup.
// Caption karaoke BAWAH saja (mux nanti), nol label atas, nol sparkle.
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
export type SetName = "sungai" | "pos" | "bawahair" | "masjid" | "jalan" | "rumah"
  | "panen" | "meja" | "madrasah" | "dapur" | "makan" | "madrasahLuar" | "posMalam" | "jembatan" | "sungai3";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: SetName; tau: (t: number) => number };
const LIGHTS_BEAT: Light[] = [
  "golden", "golden", "day", "golden", "day", "day", "day", "day", "day", "day", "golden", "day", "day", "day", "day", "day", "golden", "golden", "golden", "golden", "golden", "day", "day", "night", "night", "night", "day", "day", "night", "day", "golden", "golden", "day", "day", "day", "day", "day", "day", "golden", "day", "day", "golden",
];
const SETS_BEAT: SetName[] = [
  "sungai",       //1 CU hook ikan besar + papan larangan
  "sungai",       //2 track warga tergoda bawa jala (skala/arah beda)
  "pos",          //3 pemuda penjaga menegur di pos
  "sungai",       //4 CU jala diturunkan ke tanah
  "bawahair",     //5 ikan berkumpul di cekungan lubuk
  "bawahair",     //6 ECU telur + anak ikan menetas
  "sungai",       //7 crane musim hujan, ikan membesar
  "pos",          //8 golden penantian setahun di pos
  "masjid",       //9 pengumuman masjid dusun
  "jalan",        //10 track perantau mudik
  "rumah",        //11 sambutan tangga rumah panggung
  "sungai",       //12 hero wide pagi panen berkumpul di tepi (depan papan)
  "panen",        //13 track mencebur, jala dilempar
  "panen",        //14 CU jala ditarik ikan kena
  "panen",        //15 CU ikan besar melompat ditangkap
  "meja",         //16 setrum ditolak panitia di tepi
  "panen",        //17 track keranjang ikan ke tepi
  "meja",         //18 ECU timbangan jarum naik
  "meja",         //19 bagi tiga wadah
  "meja",         //20 CU serah ikan ke warga tak menangkap
  "madrasah",     //21 ECU amplop gaji guru berpindah tangan
  "madrasah",     //22 guru mengajar anak ngaji
  "madrasah",     //23 ECU jari anak menunjuk buku
  "dapur",        //24 CU wajan ikan dimasak malam lampu
  "makan",        //25 makan bersama keluarga
  "jalan",        //26 track antar piring ke tetangga malam
  "madrasahLuar", //27 gotong royong perbaiki madrasah
  "sungai3",      //28 L03 TIGA papan lubuk berurutan sepanjang sungai
  "posMalam",     //29 patroli malam pemuda penjaga
  "bawahair",     //30 anak ikan berkumpul lagi
  "sungai",       //31 warga melambai, ikan lewat permukaan
  "sungai",       //32 hero wide sungai tenang penutup
  "sungai",       //33 L02 warga lewat tepi, pemuda menjaga
  "pos",          //34 L05 hukuman adat/sosial, warga menjauh
  "sungai",       //35 L09 dialog pemuda menunjuk ikan
  "bawahair",     //36 L11 lubuk dalam tenang
  "bawahair",     //37 L13 tinggal ikan kecil
  "jembatan",     //38 L16 anak menyeberang jembatan kayu dusun di atas lubuk
  "sungai",       //39 L17 bapak pulang jala kosong senja
  "rumah",        //40 L21 perantau datang, warga siapkan jala
  "panen",        //41 L23 jala dilempar, ikan melompat
  "meja",         //42 L26 dikumpulkan + ditimbang
];
export const SHOTS: ShotDef[] = SETS_BEAT.map((set, i) => ({
  id: i + 1, a: 0, b: TOTAL,
  light: LIGHTS_BEAT[i], set, tau: (t: number) => t,
}));
export const visualAt = (f: number): number => VISUAL_ID[beatAt(f) - 1];
export const FLASH_AT = 99999;
export const shotAt = (f: number) => SHOTS[visualAt(f) - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => [{ id: visualAt(f), alpha: 1 }];

export type Cam = { pos: V3; look: V3; fov: number; roll: number };
type Shot = Partial<Cam> & { pos: V3; look: V3 };
const mix = (a: Cam, b: Cam, k: number): Cam => ({
  pos: a.pos.map((v, i) => v + (b.pos[i] - v) * k) as V3,
  look: a.look.map((v, i) => v + (b.look[i] - v) * k) as V3,
  fov: a.fov + (b.fov - a.fov) * k, roll: a.roll + (b.roll - a.roll) * k,
});
const full = (c: Shot): Cam => ({ fov: 47, roll: 0, ...c });
type CamDef = [Shot, Shot];
const C = (pos: V3, look: V3, fov = 47, roll = 0): Shot => ({ pos, look, fov, roll });
// Zona aman aktor x +-0.97 (CU +-0.6), fx x +-0.88: kamera z>=8.2,
// sumbu x ditarik ke tengah agar pan/track tidak membuang tokoh.
const CAMS: Record<number, CamDef> = {
  1: [C([-0.45,1.14,9.4],[0.0,1.18,3.45],50), C([-0.32,1.07,8.7],[0.05,1.16,3.45],50)], // push reveal ikan+papan
  2: [C([-1.5,1.28,9.4],[-0.7,1.14,3.8],50), C([0.9,1.28,9.4],[0.55,1.14,3.8],50)], // track warga
  3: [C([0.7,1.32,9.5],[0.0,1.16,3.8],49), C([0.7,1.32,9.5],[0.0,1.16,3.8],49)], // diam tegur
  4: [C([-0.4,1.5,8.6],[0.0,1.05,3.95],48), C([-0.4,1.16,8.4],[0.05,0.62,4.1],48)], // tilt ke jala di tanah
  5: [C([-0.8,1.34,9.1],[-0.6,1.18,3.3],50), C([0.8,1.34,9.1],[0.6,1.18,3.3],50)], // pan ikut ikan
  6: [C([0.3,1.15,8.4],[0.0,0.62,3.8],46), C([0.3,1.15,8.4],[0.0,0.62,3.8],46)], // diam ECU telur
  7: [C([-0.5,1.42,9.3],[0.0,1.1,3.6],50), C([-0.9,2.85,10.9],[0.0,1.02,3.0],51)], // crane musim
  8: [C([0.9,1.34,9.6],[0.0,1.16,3.7],49), C([0.9,1.34,9.6],[0.0,1.16,3.7],49)], // diam senja pos
  9: [C([0.0,1.95,11.9],[-0.55,1.55,3.0],52), C([0.0,1.95,11.9],[0.55,1.38,3.4],52)], // pan masjid->warga
  10: [C([-1.6,1.12,9.3],[-0.8,1.2,3.85],50), C([1.1,1.12,9.3],[0.7,1.2,3.85],50)], // track mudik
  11: [C([-0.9,1.34,9.4],[-0.15,1.14,3.85],49), C([-0.55,1.24,8.7],[0.0,1.12,3.85],49)], // push sambut
  12: [C([-0.3,1.36,10.4],[0.0,1.18,3.3],51), C([-0.3,1.36,10.4],[0.0,1.18,3.3],51)], // diam hero wide panen
  13: [C([-1.5,1.26,9.4],[-0.7,1.08,3.8],50), C([1.0,1.26,9.4],[0.6,1.08,3.8],50)], // track mencebur
  14: [C([0.55,1.3,8.3],[0.0,0.98,4.0],48), C([0.55,1.3,8.3],[0.0,0.98,4.0],48)], // diam CU tarik jala
  15: [C([-0.7,1.34,8.8],[0.0,1.06,3.85],49), C([-0.45,1.26,8.1],[0.05,1.06,3.85],49)], // push ikan lompat
  16: [C([0.75,1.34,9.5],[0.0,1.14,3.85],49), C([0.75,1.34,9.5],[0.0,1.14,3.85],49)], // diam tolak setrum
  17: [C([-1.4,1.28,9.4],[-0.65,1.1,3.85],50), C([1.05,1.28,9.4],[0.65,1.1,3.85],50)], // track keranjang
  18: [C([-0.5,1.32,8.4],[0.05,1.0,3.9],48), C([-0.3,1.26,7.8],[0.08,0.98,3.9],48)], // push ECU timbang
  19: [C([0.6,1.32,9.4],[0.0,1.12,3.9],49), C([0.6,1.32,9.4],[0.0,1.12,3.9],49)], // diam bagi wadah
  20: [C([-0.75,1.24,8.8],[-0.05,1.12,3.85],49), C([-0.5,1.18,8.1],[0.0,1.1,3.85],49)], // push CU serah ikan
  21: [C([0.35,1.45,8.5],[0.0,0.95,3.9],46), C([0.35,1.45,8.5],[0.0,0.95,3.9],46)], // diam ECU amplop
  22: [C([0.0,1.60,11.3],[-0.8,1.05,3.8],48), C([0.0,1.60,11.3],[0.75,1.00,3.9],48)], // pan madrasah
  23: [C([-0.55,1.4,8.8],[0.0,0.85,4.0],46), C([-0.35,1.32,8.1],[0.05,0.82,4.0],46)], // push ECU buku
  24: [C([0.5,1.5,8.8],[0.0,0.88,4.0],46), C([0.5,1.5,8.8],[0.0,0.88,4.0],46)], // diam CU wajan
  25: [C([0.0,1.95,11.0],[-0.75,0.82,3.9],48), C([0.0,1.95,11.0],[0.7,0.82,3.9],48)], // pan makan bersama
  26: [C([-1.5,1.3,9.5],[-0.75,1.14,3.85],50), C([1.05,1.3,9.5],[0.65,1.14,3.85],50)], // track antar piring
  27: [C([-0.4,1.3,12.9],[0.0,1.58,2.6],55), C([-0.7,1.72,13.4],[0.0,1.64,2.4],55)], // crane gotong royong
  28: [C([-0.35,1.48,11.5],[-0.1,1.34,3.0],52), C([0.35,1.48,11.1],[0.1,1.34,3.0],52)], // tilt tali->papan
  29: [C([-1.45,1.3,9.5],[-0.7,1.14,3.85],50), C([1.0,1.3,9.5],[0.6,1.14,3.85],50)], // track patroli
  30: [C([0.8,1.32,9.0],[0.6,1.12,3.45],49), C([-0.8,1.32,9.0],[-0.6,1.12,3.45],49)], // pan anak ikan (arah balik)
  31: [C([-0.85,1.32,9.6],[0.0,1.14,3.7],49), C([-0.85,1.32,9.6],[0.0,1.14,3.7],49)], // diam lambai
  32: [C([-0.4,1.66,10.5],[0.0,1.1,3.3],51), C([-0.7,2.6,12.0],[0.0,1.04,2.9],52)], // crane-out wide penutup
  33: [C([-1.5,1.28,9.4],[-0.7,1.14,3.8],50), C([0.9,1.28,9.4],[0.55,1.14,3.8],50)], // track warga lewat tepi
  34: [C([-0.9,1.34,9.4],[-0.15,1.16,3.85],49), C([-0.55,1.24,8.7],[0.0,1.12,3.85],49)], // push hukuman adat
  35: [C([-0.7,1.34,8.8],[0.0,1.06,3.85],49), C([-0.45,1.26,8.1],[0.05,1.06,3.85],49)], // push dialog pemuda
  36: [C([0.3,1.22,8.2],[0.0,1.02,3.6],48), C([0.3,1.22,8.2],[0.0,1.02,3.6],48)], // diam lubuk tenang
  37: [C([0.8,1.32,9.0],[0.6,1.12,3.45],49), C([-0.8,1.32,9.0],[-0.6,1.12,3.45],49)], // pan balik ikan kecil
  38: [C([-0.35,2.35,13.4],[-0.2,0.92,4.0],53), C([0.45,2.35,13.4],[0.2,0.92,4.0],53)], // track pelan miring, jembatan utuh + ikan di bawah dek
  39: [C([1.1,1.28,9.4],[0.6,1.14,3.8],50), C([-1.3,1.28,9.4],[-0.75,1.14,3.8],50)], // track balik pulang senja
  40: [C([-0.9,1.34,9.4],[-0.15,1.14,3.85],49), C([-0.55,1.24,8.7],[0.0,1.12,3.85],49)], // push siapkan jala
  41: [C([-0.7,1.32,8.9],[0.0,1.02,3.9],49), C([-0.45,1.24,8.3],[0.05,1.02,3.9],49)], // push jala dilempar
  42: [C([-0.5,1.32,8.4],[0.05,1.0,3.9],48), C([-0.3,1.26,7.8],[0.08,0.98,3.9],48)], // push ECU timbang+kumpul
};
// Kamera 3/4 miring (Rangga 22 Des 2026: "backgroundnya kyk ga 3d
// bneran" — v1 frontal semua karena pos.x dikompres x0,62 clamp 1,05).
// Tiap beat diambil dari sudut miring +-20-24 derajat: kamera digeser
// ke samping (skala jarak) sementara look tetap dekat tengah, jadi
// tokoh tetap utuh di tengah tapi dinding samping bangunan, tepi
// sungai diagonal, dan lapisan foreground/background terbaca dimensi.
// Sisi bergantian mengikuti URUTAN NARASI (VISUAL_ID), bukan id
// visual, supaya beat tetangga tidak miring ke sisi yang sama.
// Gerakan asal dipertahankan: track tetap track (kamera+look bergeser
// sejajar, sudut miring konstan), pan tetap pan, diam tetap diam —
// tidak ada zoom/pan filler baru.
const SIDE: Record<number, number> = {
  1: -1, 33: 1, 28: -1, 8: 1, 34: -1, 2: 1, 5: -1, 3: 1, 35: -1, 4: 1,
  36: -1, 30: 1, 37: -1, 29: 1, 7: -1, 38: 1, 39: -1, 12: 1, 10: -1,
  9: 1, 40: -1, 13: 1, 41: -1, 16: 1, 14: -1, 42: 1, 19: -1, 27: 1,
  21: -1, 22: 1, 24: -1, 25: 1, 32: -1,
};
export const camAt = (id: number, f: number): Cam => {
  const { u } = beatLocal(f);
  const [a, b] = CAMS[id] ?? CAMS[1];
  const c = mix(full(a), full(b), glide(u));
  const cl = (v: number, m: number) => Math.max(-m, Math.min(m, v));
  const side = SIDE[id] ?? 1;
  const distZ = Math.max(3.5, c.pos[2] - c.look[2]);
  // jembatan: offset lebih kecil supaya kedua pangkal dek tetap masuk frame
  let off = id === 38 ? 2.45 : id === 28 ? 1.3 : id === 27 ? 1.1 : cl(distZ * 0.42, 2.85);
  if (off < 1.9 && id !== 28 && id !== 27) off = 1.9;
  const posX = c.look[0] * 0.85 + side * off + (c.pos[0] - c.look[0]) * 0.3;
  c.pos = [cl(posX, 3.6), c.pos[1] + 0.14, c.pos[2]];
  c.look = [cl(c.look[0], 0.45), c.look[1] - 0.04, c.look[2]];
  return c;
};
// DOF sangat ringan; fokus di look target (tokoh tidak pernah blur).
const DOF_BEAT = [1,2,2,1,0,1,0,2,0,2,2,0,2,1,1,2,2,1,2,1,1,2,1,1,2,2,0,2,2,0,2,0,2,2,1,1,0,2,2,2,1,1];
export const dofAt = (f: number): { cInf: number; focus?: (f: number) => V3 } => {
  const b = visualAt(f);
  return { cInf: DOF_BEAT[b - 1] ?? 2 };
};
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
