// Timing ASLI Ep.31 v2 dari timeline-ep32-v2.json (audio Zephyr take-v2-d,
// 102.267 dtk = 3068 frame @30fps, atempo 1.18).
// BEAT_START = start_frame tiap baris; beat terakhir menahan penutup
// cerita sampai 3068. Tanpa slogan tetap (aturan penutup sesuai cerita).
export const FPS = 30;
export const BEAT_START: number[] = [0, 156, 277, 422, 559, 713, 843, 988, 1091, 1163, 1294, 1400, 1505, 1632, 1756, 1887, 2021, 2157, 2257, 2399, 2507, 2610, 2705, 2817, 2939];
export const TOTAL = 3068;
export const LINES: string[] = ["Botol bekas di kampung ini tidak dibuang, tapi ditabung jadi emas.", "Ibu-ibu datang membawa karung berisi kaleng, botol, dan kardus.", "Sampah ditimbang, dicatat, lalu saldonya masuk buku tabungan emas.", "Kejadiannya di Bank Sampah Mawar, Patemon, Gunungpati, Semarang.", "Bank sampah ini mulai berjalan tahun dua ribu sembilan belas.", "Awalnya cuma kelompok ibu-ibu arisan di tingkat rukun warga.", "Bu Sumarni mengajak tetangganya memilah sampah dari rumah masing-masing.", "Plastik dipisah, kertas dipisah, kaleng dan botol juga dipisah.", "Setiap Minggu pagi, warga membawa sampah yang sudah dipilah.", "Di pos bank sampah, karung ditimbang satu per satu.", "Hasil timbangan dicatat atas nama warga yang menyetor.", "Sampah lalu dijual ke pengepul untuk diolah kembali.", "Uang hasil penjualan tidak langsung habis dibelanjakan.", "Warga bisa memilih ditukar tunai atau disimpan untuk Lebaran.", "Pilihan lain, uangnya dikonversi menjadi tabungan emas.", "Program ini kerja sama bank sampah dengan Pegadaian.", "Sedikit demi sedikit, saldo emas warga bertambah setiap setoran.", "Kini sekitar dua ratus nasabah aktif ikut menabung sampah.", "Tiga puluh lima di antaranya rutin menabung emas.", "Sebulan, sampah terkumpul satu setengah sampai dua ton.", "Tabungan emas nasabah sudah terkumpul sampai dua puluh lima gram.", "Ada warga yang saldonya mencapai lima gram dari sampah rumah.", "Emas itu pernah digadaikan untuk kebutuhan sekolah anaknya.", "Sampah yang dulu dibuang, kini jadi simpanan masa depan.", "Dari karung sampah, lahir tabungan emas sekampung."];
export const BEAT_FRAMES: number[] = BEAT_START.map(
  (st, i) => (i + 1 < BEAT_START.length ? BEAT_START[i + 1] : TOTAL) - st,
);
export const beatAt = (f: number): number => {
  let b = 1;
  for (let i = 0; i < BEAT_START.length; i++) if (f >= BEAT_START[i]) b = i + 1;
  return b;
};
export const beatLocal = (f: number): { beat: number; lf: number; dur: number; u: number } => {
  const beat = beatAt(f);
  const lf = f - BEAT_START[beat - 1];
  const dur = BEAT_FRAMES[beat - 1];
  return { beat, lf, dur, u: Math.max(0, Math.min(1, lf / Math.max(1, dur - 1))) };
};
