// SATU-SATUNYA file timing Ep.26 full. Timing ASLI narasi final
// (~/workspace/katanya-warga/ep26-api/audio/timeline-ep26.json):
// 111,041 dtk, 3.331 frame @30fps. BEAT_START = start_frame tiap baris
// persis dari timeline; beat berjalan sampai baris berikutnya mulai
// (jeda antar baris ikut beat sebelumnya), beat 25 sampai frame 3331.
export const FPS = 30;
export const BEAT_START: number[] = [0, 166, 358, 488, 614, 758, 885, 1032, 1153, 1288, 1409, 1535, 1699, 1823, 1952, 2078, 2186, 2314, 2419, 2573, 2695, 2823, 2936, 3052, 3183];
export const TOTAL = 3331;
export const LINES: string[] = [
  "Puluhan titik api muncul sendiri di rumah ini, peneliti UGM sampai turun tangan.",
  "Kasur terbakar, sofa ikut terbakar, tirai ikut hangus, padahal tidak ada yang menyulut api.",
  "Kejadiannya di sebuah rumah warga di Seyegan, Sleman, Yogyakarta.",
  "Api pertama muncul Jumat malam, dua puluh dua Mei dua ribu dua puluh enam.",
  "Sesudah itu titik api datang lagi dan lagi, berpindah-pindah tempat di dalam rumah.",
  "Menurut pemilik rumah, kemunculannya mencapai lima puluh tujuh titik api.",
  "Yang terbakar benda-benda rumah tangga, kain, tikar, kasur, dan perabot lainnya.",
  "Anehnya, rumah tetangga di sekitarnya tidak mengalami hal yang sama.",
  "Warga bertanya, ini gas dari bawah tanah, atau ada apa sebenarnya.",
  "Dugaan awalnya memang rembesan gas alam yang naik lewat lantai rumah.",
  "Tim peneliti Fakultas Teknik UGM lalu memeriksa rumah itu berminggu-minggu.",
  "Mereka mengukur gas, medan elektromagnetik, sampai memindai bawah tanah menggunakan georadar.",
  "Pemetaan dilakukan sampai radius dua ratus meter dari rumah tersebut.",
  "Hasilnya, api hanya muncul di rumah itu, tetangga sekitarnya bersih.",
  "Di bawah tanah memang ada retakan belasan meter, tapi tidak berisi gas alam.",
  "Tidak ditemukan gas yang bisa menyala sendiri pada suhu ruangan.",
  "Ketua tim peneliti, Pak Alvin Tontara, menyatakan bukan rembesan gas alam.",
  "Lalu peneliti membawa residu bekas bakaran ke laboratorium.",
  "Diuji menggunakan alat FTIR, ketemu jejak resin PVC di titik-titik kebakaran.",
  "Resin PVC itu material yang mudah terbakar kalau bertemu sumber api.",
  "Saat PVC terbakar, gas yang keluar sempat terbaca alat sebagai hidrogen.",
  "Jadi dugaan gas misterius dari tanah ternyata keliru baca alat ukur.",
  "Tapi jujur saja, sumber pemantik apinya sampai sekarang belum ketemu.",
  "UGM menyerahkan penyelidikan pemantik itu ke BPBD Sleman dan pihak berwenang.",
  "Yang dikira api gaib dari bawah tanah, ternyata jejaknya ada di residu bakaran.",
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
