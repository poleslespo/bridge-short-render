// Timing ASLI Ep.30 dari timeline-ep30-v2.json (audio v2 take-k final 102,300 dtk =
// 3069 frame @30fps, suara Kore atempo 1.12). BEAT_START = start_frame
// tiap baris; beat terakhir menahan slogan sampai 3069.
// Naskah 25 baris persis ~/workspace/katanya-warga/riset-ep30-warga.md
// (judul: Warung Ini Buka 24 Jam Tanpa Penjaga, Belasan Tahun Tidak Pernah
// Rugi #shorts; nama samaran Pak Sarjiman, Bu Supriati).
export const FPS = 30;
export const BEAT_START: number[] = [0, 162, 294, 435, 619, 784, 903, 1032, 1167, 1308, 1444, 1554, 1662, 1787, 1895, 1993, 2119, 2233, 2342, 2442, 2545, 2636, 2743, 2842, 2972];
export const TOTAL = 3069;
export const LINES: string[] = [
  "Warung ini buka dua puluh empat jam, tapi tidak ada penjaganya sama sekali.",
  "Pembeli datang, ambil barang sendiri, lalu pergi begitu saja.",
  "Anehnya, belasan tahun berjalan, warung ini tidak pernah merugi.",
  "Kejadiannya di Dukuh Mbangan, Sidorejo, Kemalang, Klaten, di lereng Merapi.",
  "Warung ini lahir tahun dua ribu sepuluh, sesudah warga pulang dari pengungsian erupsi.",
  "Modal awalnya cuma sisa uang kas seratus empat puluh ribu rupiah.",
  "Ibu-ibu kampung lalu iuran lima ribu rupiah per orang setiap bulan.",
  "Uangnya dibelikan gula, teh, dan minyak untuk kebutuhan warga sekampung.",
  "Masalahnya, ibu-ibu itu petani, tidak bisa bergantian menjaga warung.",
  "Akhirnya warung dibuat tanpa penjaga, cukup bermodal saling percaya.",
  "Pembeli menimbang beras sendiri, memasukkan uang ke stoples sendiri.",
  "Kembaliannya pun diambil sendiri, tidak ada yang mengawasi.",
  "Kalau belum bisa bayar, warga mencatat utangnya sendiri di buku warung.",
  "Setiap malam, ibu pengelola mengecek catatan dan stok barangnya.",
  "Dua puluh enam ibu mengelola warung ini bersama-sama.",
  "Barang yang dijual makin lengkap, dari sembako sampai kebutuhan tani.",
  "Harganya bahkan lebih murah sekitar seribu rupiah dari warung biasa.",
  "Kata Pak Sarjiman, warung ini dianggap milik satu keluarga besar.",
  "Modal dari warga, keuntungan juga kembali untuk warga.",
  "Setiap Lebaran, laba warung dibagikan ke semua keluarga.",
  "Keuntungan juga dipakai piknik sekampung setiap tahun.",
  "Dari iuran lima ribu, aset warung kini lebih dari lima puluh juta.",
  "Ibu-ibu itu bahkan punya dua ekor sapi dari hasil warung.",
  "Yang dikira bakal habis dicuri orang, ternyata dijaga kejujuran sekampung.",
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
