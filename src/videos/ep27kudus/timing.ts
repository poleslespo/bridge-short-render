// Timing Ep.27 sync timeline audio Autonoe take D (119,001 dtk).
// Naskah 25 baris: ~/workspace/katanya-warga/riset-ep27.md
// (nama disamarkan: Kades Sofwan -> Pak Sofyan).
export const FPS = 30;
export const BEAT_START: number[] = [0, 183, 341, 521, 646, 816, 965, 1153, 1300, 1435, 1559, 1705, 1841, 1955, 2116, 2245, 2365, 2525, 2650, 2789, 2935, 3071, 3193, 3322, 3457];
export const TOTAL = 3570;
export const LINES: string[] = [
  "Warga antre bawa botol dan jeriken, berebut air yang keluar sendiri dari fondasi rumah ini.",
  "Airnya jernih, mengalir terus siang malam, padahal tidak ada sumur di situ.",
  "Kejadiannya di Dukuh Masin, Desa Kandangmas, Kecamatan Dawe, Kabupaten Kudus.",
  "Awalnya cuma rembesan kecil di sela-sela fondasi teras rumah seorang warga.",
  "Lama-lama alirannya makin deras, seperti mata air baru yang muncul tiba-tiba.",
  "Kabar menyebar cepat, warga datang berbondong-bondong membawa wadah apa saja.",
  "Ada yang bawa botol, jeriken, ember, sampai galon, antre bergantian mengisi.",
  "Air itu dipercaya membawa berkah, bahkan disebut bisa menyembuhkan penyakit.",
  "Kerumunan bertahan berhari-hari, halaman rumah itu tidak pernah sepi.",
  "Pemilik rumah sendiri bingung, air sebanyak itu datangnya dari mana.",
  "Kepala desa, Pak Sofyan, akhirnya turun memeriksa bersama petugas terkait.",
  "Mereka menelusuri aliran air itu, mengikuti rembesannya ke bawah tanah.",
  "Tanah di samping fondasi lalu digali untuk melihat sumbernya langsung.",
  "Dan di situlah jawabannya ketemu, bukan mata air, bukan pula berkah gaib.",
  "Di bawah fondasi itu ada pipa jaringan PDAM yang bocor dan rusak.",
  "Air bersih dari pipa bertekanan, lalu mencari jalan keluar ke permukaan.",
  "Celah fondasi teras rumah jadi jalan pintasnya, tampak seperti mata air.",
  "Jadi air jernih yang direbutkan itu sebenarnya air PDAM biasa.",
  "Petugas PDAM segera memperbaiki pipa yang bocor itu dan menutup galiannya.",
  "Begitu pipa beres, aliran dari fondasi berhenti, kerumunan pun bubar.",
  "Pak Sofyan mengimbau warga tidak mudah percaya kabar yang belum jelas sumbernya.",
  "Air bocoran pipa juga belum tentu aman diminum langsung tanpa diolah.",
  "Yang dikira mata air berkah, ternyata pipa bocor di bawah fondasi.",
  "Kadang yang tampak ajaib cuma butuh digali sedikit untuk ketemu faktanya.",
  "Yang dikira mitos, ternyata fakta.",
];
export const BEAT_FRAMES: number[] = BEAT_START.map(
  (st, i) => (i + 1 < BEAT_START.length ? BEAT_START[i + 1] : TOTAL) - st,
);
/** beat (1-25) pada frame f */
export const beatAt = (f: number): number => {
  let b = 1;
  for (let i = 0; i < BEAT_START.length; i++) if (f >= BEAT_START[i]) b = i + 1;
  return b;
};
/** frame lokal di dalam beat + progres 0..1 */
export const beatLocal = (f: number): { beat: number; lf: number; dur: number; u: number } => {
  const beat = beatAt(f);
  const lf = f - BEAT_START[beat - 1];
  const dur = BEAT_FRAMES[beat - 1];
  return { beat, lf, dur, u: Math.max(0, Math.min(1, lf / Math.max(1, dur - 1))) };
};
