// Timing SEMENTARA Ep.34: naskah asli ep34-paku/naskah-ep34.md (25 baris),
// beat proporsional panjang baris, total 3090 frame = 103,0 dtk @30fps.
// Audio paralel belum ada timeline-ep34.json saat visual dibuat —
// sesuaikan BEAT_START/TOTAL dari timeline itu sebelum mux final.
export const FPS = 30;
export const BEAT_START: number[] = [0, 115, 231, 331, 451, 566, 674, 789, 921, 1033, 1168, 1288, 1415, 1543, 1656, 1790, 1930, 2053, 2194, 2327, 2445, 2559, 2684, 2816, 2953];
export const TOTAL = 3090;
export const LINES: string[] = ["Sopir ini menyapu jalanan Jakarta pakai magnet kulkas.", "Bukan petugas kebersihan, bukan pula disuruh siapa pun.", "Namanya Pak Rohman, sopir pribadi di Jakarta.", "Awal tahun dua ribu sepuluh, ia pulang kerja naik sepeda.", "Di Jalan Daan Mogot, ratusan paku bertebaran di aspal.", "Besoknya ia lewat lagi, paku-paku itu muncul lagi.", "Awalnya ia memungutnya satu-satu dengan tangan kosong.", "Lalu magnet tempelan kulkas diikat kawat, diseret menyisir jalan.", "Paku-paku kecil itu menempel berurutan di magnetnya.", "Melihat itu, seorang kondektur Kopaja memberinya magnet yang besar.", "Sejak itu, menyapu paku jadi rutinitas sepulang kerjanya.", "Pengendara sampai bertanya, buat apa capek-capek menyapu paku?", "Padahal paku di aspal itu bukan sampah yang jatuh begitu saja.", "Paku itu ditebar jadi ranjau untuk membuat ban bocor.", "Bukan semua tukang tambal ban, hanya oknum yang diduga menebarnya.", "Tanggal lima Agustus dua ribu sebelas, ia mendirikan sebuah komunitas.", "Namanya Komunitas Saber, singkatan Sapu Bersih Ranjau Paku.", "Bersama rekan-rekannya, ia menyisir jalanan Jakarta mencari ranjau itu.", "Tapi relawan Saber kerap dimusuhi oknum yang diduga menebar paku.", "Pak Rohman pernah diteriaki ancaman bunuh di Daan Mogot.", "Ia juga hampir ditabrak sengaja dan diteror lewat SMS.", "Meski begitu, magnet besarnya tetap diseret menyusuri aspal.", "Sehari, paku yang terkumpul bisa seperempat sampai lima kilogram.", "Sampai tahun dua ribu delapan belas, totalnya tiga koma delapan ton.", "Yang ia sapu bukan sampah, tapi ranjau yang menunggu ban berikutnya."];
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
