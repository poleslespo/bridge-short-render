// Timing FINAL Ep.33 dari audio/timeline-ep33.json (Laomedeia, atempo 1,13,
// 103,000 dtk = 3090 frame @30fps, end L25 frame 3075).
export const FPS = 30;
export const BEAT_START: number[] = [0, 156, 286, 455, 604, 753, 865, 981, 1105, 1218, 1342, 1433, 1561, 1680, 1790, 1889, 2017, 2133, 2236, 2371, 2489, 2590, 2720, 2824, 2953];
export const TOTAL = 3090;
export const LINES: string[] = ["Pedagang sayur ini membabat rumput di tikungan kampung orang lain.", "Bukan petugas jalan, bukan pula disuruh siapa pun.", "Namanya Pak Asan, pedagang sayur dari Pulau Seram, Maluku.", "Sejak awal tahun dua ribu dua puluh enam, parangnya tak pernah diam.", "Setiap lewat tikungan bersemak tinggi, ia berhenti dan membabatnya.", "Pengendara yang lewat sampai menoleh dan bertanya-tanya.", "Kenapa capek-capek membersihkan jalan yang bukan tugasnya?", "Apalagi tikungan itu jauh dari rumahnya sendiri.", "Pak Asan cuma menjawab pendek, ini soal dendam.", "Dendamnya bukan pada orang, tapi pada rumput liar.", "Dulu ia pernah terperosok ke parit di sebuah tikungan.", "Semaknya terlalu tinggi, parit di tepi jalan tak terlihat.", "Ia tak melihat parit itu sampai roda motornya terperosok.", "Yang lebih parah menimpa saudara kembarnya sendiri.", "Kembarannya jatuh dari motor di tikungan bersemak.", "Seekor sapi berdiri di belakang rumput, sama sekali tak terlihat.", "Motornya menabrak sapi itu, dan ia terjatuh ke jalan.", "Sejak itu, semak tinggi di tikungan jadi musuhnya.", "Karena itu targetnya selalu tikungan tajam yang pandangannya tertutup.", "Di Kampung Solea, jalannya membentang tujuh kilometer.", "Butuh dua minggu kerja bareng teman-temannya sampai bersih.", "Semua dibabat manual pakai parang, tanpa obat rumput.", "Padahal di semak itu bisa ada ular berbisa dan lebah.", "Kini dari jauh, pengendara sudah bisa melihat lawan arahnya.", "Yang ia babat bukan rumputnya, tapi titik buta di tikungan itu."];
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
