// Timing ASLI Ep.31 v2 dari timeline-ep31-v2.json (audio Zephyr take-v2-d,
// 102.267 dtk = 3068 frame @30fps, atempo 1.18).
// BEAT_START = start_frame tiap baris; beat terakhir menahan penutup
// cerita sampai 3068. Tanpa slogan tetap (aturan penutup sesuai cerita).
export const FPS = 30;
export const BEAT_START: number[] = [0, 156, 277, 422, 559, 713, 843, 988, 1091, 1163, 1294, 1400, 1505, 1632, 1756, 1887, 2021, 2157, 2257, 2399, 2507, 2610, 2705, 2817, 2939];
export const TOTAL = 3068;
export const LINES: string[] = ["Di kampung ini, sebelum Natal, seluruh warga turun mencuci kampungnya sendiri.", "Namanya cuci negeri, di Negeri Naku, Ambon.", "Deni yang baru pulang merantau heran melihat tetangganya membawa ember dan sapu.", "Kata Opa Nus, kampung yang kotor tidak pantas menyambut hari besar.", "Pagi itu tiap keluarga berkumpul dulu di rumah soa, rumah komunitas marganya.", "Di sana mereka berdoa dan berunding siapa membersihkan apa.", "Lalu warga berjalan beramai-ramai menuju baileo, rumah adat negeri.", "Sepanjang jalan mereka bernyanyi lagu bahasa setempat.", "Anak muda menari diiringi tabuhan tifa.", "Ibu-ibu membawa sirih dan pinang sebagai seserahan adat.", "Sampai di baileo, pekerjaan sesungguhnya dimulai.", "Warga membersihkan parigi, sumur tua peninggalan leluhur.", "Airnya ditimba, lumut di dinding sumur dikerok sampai bersih.", "Rumah-rumah tua tiap soa juga disapu dan dirapikan.", "Batu teung, batu adat tiap marga, dibersihkan satu per satu.", "Jalan kampung disapu, selokan dikeruk, sampah diangkut bersama.", "Tidak ada yang dibayar, semua turun karena ini kampung mereka sendiri.", "Kata Opa Nus, yang dicuci bukan cuma sumur dan jalan.", "Hati dan pikiran warga juga harus dibersihkan dari dendam setahun ini.", "Sore harinya warga makan bersama di depan baileo.", "Kampung yang tadinya kotor sekarang bersih dan terang.", "Malam Natal tiba, lonceng gereja berbunyi.", "Dari pelabuhan, sirene kapal ikut dibunyikan serempak.", "Deni baru paham, di sini Natal disambut bukan cuma dengan lampu.", "Tapi dengan kampung yang dicuci bersih, luar dan dalam."];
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
