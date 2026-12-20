// Timing PLACEHOLDER Ep.30 Warung Kejujuran Merapi: timeline audio
// (~/workspace/katanya-warga/ep30-warung/audio/timeline-ep30.json) BELUM ada
// saat visual dibuat (20 Des 2026 pagi; audio baru teks-tts). Estimasi
// proporsional kata @2,58 kata/dtk (tempo Ep.29) + jeda, total 3042 frame
// = 101,4 dtk @30fps. GANTI BEAT_START/TOTAL saja dari timeline asli;
// struktur beatLocal/u jangan diubah (semua aksi pakai progres u).
// Naskah 25 baris persis ~/workspace/katanya-warga/riset-ep30-warga.md
// (judul: Warung Ini Buka 24 Jam Tanpa Penjaga, Belasan Tahun Tidak Pernah
// Rugi #shorts; nama samaran Pak Sarjiman, Bu Supriati).
export const FPS = 30;
export const BEAT_START: number[] = [0, 162, 277, 392, 519, 680, 819, 957, 1084, 1199, 1314, 1429, 1533, 1671, 1787, 1890, 2017, 2144, 2270, 2374, 2477, 2569, 2719, 2846, 2973];
export const TOTAL = 3042;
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
