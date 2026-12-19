// SATU-SATUNYA file timing Ep.26 full. Narasi dikerjakan paralel: begitu durasi
// per baris final ada, cukup ubah BEAT_DUR_SEC di bawah — kamera, staging,
// caption, dan total frame mengikuti otomatis (semua animasi relatif ke beat).
// Estimasi sekarang: 4,2 dtk/baris x 25 = 105 dtk.
export const FPS = 30;
export const BEAT_DUR_SEC: number[] = [
  4.2, 4.2, 4.2, 4.2, 4.2, // 1-5
  4.2, 4.2, 4.2, 4.2, 4.2, // 6-10
  4.2, 4.2, 4.2, 4.2, 4.2, // 11-15
  4.2, 4.2, 4.2, 4.2, 4.2, // 16-20
  4.2, 4.2, 4.2, 4.2, 4.2, // 21-25
];
export const LINES: string[] = [
  "Puluhan titik api muncul sendiri di rumah ini, peneliti UGM sampai turun tangan.",
  "Kasur terbakar, sofa menyala, gorden ikut hangus, padahal tidak ada yang menyalakan.",
  "Kejadiannya di sebuah rumah warga di Seyegan, Sleman, Yogyakarta.",
  "Api pertama muncul Jumat malam, dua puluh dua Mei dua ribu dua puluh enam.",
  "Sesudah itu titik api datang lagi dan lagi, berpindah-pindah tempat di dalam rumah.",
  "Menurut pemilik rumah, kemunculannya mencapai lima puluh tujuh titik api.",
  "Yang terbakar benda-benda rumah tangga, kain, tikar, kasur, dan perabot lainnya.",
  "Anehnya, rumah tetangga di sekitarnya tidak mengalami hal yang sama.",
  "Warga bertanya, ini gas dari bawah tanah, atau ada apa sebenarnya.",
  "Dugaan awalnya memang rembesan gas alam yang naik lewat lantai rumah.",
  "Tim peneliti Fakultas Teknik UGM lalu memeriksa rumah itu berminggu-minggu.",
  "Mereka mengukur gas, medan elektromagnetik, sampai memindai bawah tanah pakai georadar.",
  "Pemetaan dilakukan sampai radius dua ratus meter dari rumah tersebut.",
  "Hasilnya, api hanya muncul di rumah itu, tetangga sekitarnya bersih.",
  "Di bawah tanah memang ada retakan belasan meter, tapi tidak berisi gas alam.",
  "Tidak ditemukan gas yang bisa menyala sendiri pada suhu ruangan.",
  "Ketua tim peneliti, Pak Alvin Tontara, memastikan bukan rembesan gas alam.",
  "Lalu peneliti membawa residu bekas bakaran ke laboratorium.",
  "Diuji pakai alat FTIR, ketemu jejak resin PVC di titik-titik kebakaran.",
  "Resin PVC itu material yang mudah terbakar kalau bertemu sumber api.",
  "Saat PVC terbakar, gas yang keluar sempat terbaca alat sebagai hidrogen.",
  "Jadi dugaan gas misterius dari tanah ternyata keliru baca alat ukur.",
  "Tapi jujur saja, sumber pemantik apinya sampai sekarang belum ketemu.",
  "UGM menyerahkan penyelidikan pemantik itu ke BPBD Sleman dan pihak berwenang.",
  "Yang dikira api gaib dari bawah tanah, ternyata jejaknya ada di residu bakaran.",
];
/** frame awal tiap beat (indeks 0 = beat 1) */
export const BEAT_START: number[] = (() => {
  const out: number[] = [];
  let acc = 0;
  for (const d of BEAT_DUR_SEC) { out.push(Math.round(acc)); acc += d * FPS; }
  return out;
})();
export const BEAT_FRAMES: number[] = BEAT_DUR_SEC.map((d) => Math.round(d * FPS));
export const TOTAL = BEAT_START[BEAT_START.length - 1] + BEAT_FRAMES[BEAT_FRAMES.length - 1];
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
