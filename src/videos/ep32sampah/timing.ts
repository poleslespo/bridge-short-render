// Timing ASLI Ep.31 v2 dari timeline-ep32-v2.json (audio Zephyr take-v2-d,
// 102.267 dtk = 3068 frame @30fps, atempo 1.18).
// BEAT_START = start_frame tiap baris; beat terakhir menahan penutup
// cerita sampai 3068. Tanpa slogan tetap (aturan penutup sesuai cerita).
export const FPS = 30;
export const BEAT_START: number[] = [0, 156, 277, 422, 559, 713, 843, 988, 1091, 1163, 1294, 1400, 1505, 1632, 1756, 1887, 2021, 2157, 2257, 2399, 2507, 2610, 2705, 2817, 2939];
export const TOTAL = 3068;
export const LINES: string[] = ["Botol bekas ini tidak dibuang, tapi ditabung sampai jadi emas.", "Ibu-ibu datang membawa karung berisi kaleng, botol, dan kardus.", "Sampahnya ditimbang, lalu dicatat di buku tabungan emas.", "Ini Bank Sampah Mawar, di Patemon, Gunungpati, Semarang.", "Bank sampah ini mulai berjalan sejak tahun dua ribu sembilan belas.", "Awalnya dari kelompok arisan ibu-ibu di kampung ini.", "Bu Sumarni mengajak tetangganya memilah sampah dari rumah.", "Plastik, kertas, kaleng, dan botol dipisah ke wadah berbeda.", "Setiap Minggu pagi, warga membawa sampah yang sudah dipilah.", "Karung mereka ditimbang satu per satu di depan petugas.", "Beratnya dicatat atas nama masing-masing penyetor.", "Sampah terkumpul dijual ke pengepul untuk diolah lagi.", "Uang hasil penjualan tidak langsung dibelanjakan begitu saja.", "Warga bisa memilih diambil tunai atau saat Lebaran.", "Atau diubah menjadi tabungan emas sedikit demi sedikit.", "Bank sampah ini bekerja sama dengan Pegadaian.", "Saldo emas mereka bertambah setiap kali menyetor sampah.", "Sekarang nasabahnya sudah sekitar dua ratus orang.", "Tiga puluh lima di antaranya rutin menabung emas.", "Sampah yang terkumpul mencapai dua ton setiap bulan.", "Tabungan emas warga terkumpul sampai dua puluh lima gram.", "Ada warga yang saldonya sudah mencapai lima gram.", "Emas itu bisa digadaikan untuk biaya sekolah anak.", "Sampah yang dulu dibuang, kini jadi simpanan keluarga.", "Dari karung sampah, lahir tabungan emas sekampung."];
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
