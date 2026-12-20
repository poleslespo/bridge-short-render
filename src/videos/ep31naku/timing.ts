// Timing SEMENTARA Ep.31 (estimasi kata/3,35+pause) — DIGANTI dari
// timeline audio asli di ~/workspace/katanya-warga/ep31-naku/audio/ begitu ada.
// Naskah 25 baris persis proactivity/ep31-natal-cuci-negeri.md.
export const FPS = 30;
export const BEAT_START: number[] = [0, 110, 184, 303, 413, 532, 624, 716, 790, 859, 942, 1011, 1085, 1177, 1260, 1361, 1444, 1554, 1655, 1765, 1848, 1931, 2000, 2074, 2184];
export const TOTAL = 2321;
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
