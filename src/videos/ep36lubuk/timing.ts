// Ep.36 Lubuk Larangan Karak Apung, Bungo, Jambi — TIMING FINAL audio
// Puck take G v2 126,4 dtk (timeline-ep36-v2.json). 33 baris narasi;
// VISUAL_ID memetakan baris -> beat visual (32 beat asal + varian
// 33-42 memakai set yang sama, urutan diselaraskan ke naskah final).
export const FPS = 30;
export const TOTAL = 3792;
export const BEAT_START: number[] = [0, 169, 334, 463, 557, 683, 804, 930, 1049, 1150, 1262, 1359, 1453, 1552, 1665, 1778, 1898, 2014, 2133, 2284, 2375, 2470, 2600, 2713, 2830, 2934, 3023, 3132, 3241, 3315, 3437, 3527, 3652];
export const VISUAL_ID: number[] = [1, 33, 28, 8, 34, 2, 5, 3, 35, 4, 36, 30, 37, 29, 7, 38, 39, 12, 10, 9, 40, 13, 41, 16, 14, 42, 19, 27, 21, 22, 24, 25, 32];
export const LINES: string[] = ['Ikan sebesar paha berenang di depan mata, tapi haram diambil sendirian.', 'Di Dusun Karak Apung, Bungo, Jambi, sungai dijaga dari warganya sendiri.', 'Namanya Lubuk Larangan, tiga titik di Sungai Batang Bungo.', 'Ikan yang masuk lubuk dalam itu dilindungi adat.', 'Mengambil untuk diri sendiri berarti kena hukuman adat dan sosial.', 'Suatu sore, seorang bapak datang membawa jala untuk keluarganya.', 'Ikan semah dan belido besar berenang, tinggal sekali lempar.', 'Baru jala diangkat, pemuda penjaga menegurnya dari tepi sungai.', 'Tahan dulu, Pak. Ikan ini bukan untuk satu orang.', 'Bapak itu menurunkan jala, wajahnya masih belum rela.', 'Lubuk adalah bagian sungai yang dalam dan tenang.', 'Di sanalah ikan besar berkumpul dan berkembang biak.', 'Diambil setiap hari, yang tersisa cuma ikan kecil.', 'Maka warga membiarkannya setahun, dijaga aturan adat.', 'Musim berganti, air naik lalu surut lagi.', 'Anak-anak menyeberang jembatan, ikan besar berenang di bawahnya.', 'Bapak tadi pulang membawa jala kosong, menunggu pembukaan.', 'Setahun sekali, lubuk akhirnya dibuka untuk semua warga.', 'Biasanya saat perantau mudik: Idul Fitri, Idul Adha, atau Maulid.', 'Pengumuman dari masjid membuat dusun langsung ramai.', 'Perantau berdatangan, warga menyiapkan jala dan jaring.', 'Pagi pembukaan, puluhan warga mencebur bersama ke sungai.', 'Jala dilempar, ikan melompat, air muncrat ke mana-mana.', 'Alat setrum dilarang, ikan ditangkap dengan jala dan tangan.', 'Bapak yang dulu ditegur kini menarik jala paling depan.', 'Hasil tangkapan dikumpulkan dan ditimbang di tepi sungai.', 'Lalu dibagi tiga: penangkap, pemuda, dan dusun.', 'Bagian dusun dipakai memperbaiki masjid dan madrasah kampung.', 'Dari bagian itu juga guru agama digaji.', 'Di madrasah, anak-anak mengaji diajar guru mereka.', 'Di dapur, ibu menggoreng ikan bagian keluarga.', 'Malamnya keluarga itu makan bersama, hasil menunggu setahun.', 'Ikan yang tak boleh diambil sendirian akhirnya menghidupi sekampung.'];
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
