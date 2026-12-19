// Timing ASLI narasi final Ep.28 take-d Zephyr (timeline-ep28.json):
// 101,041 dtk, 3.031 frame @30fps. BEAT_START = start_frame tiap baris.
// Naskah 25 baris persis ~/workspace/katanya-warga/riset-ep28-segar.md
// (judul: Gali Sawah Kena Emas, Ternyata Kampung Ini Sudah Dagang dengan
// India 2.000 Tahun Lalu #shorts; nama generik seorang warga).
export const FPS = 30;
export const BEAT_START: number[] = [0, 197, 341, 446, 559, 691, 821, 931, 1063, 1152, 1273, 1418, 1534, 1664, 1800, 1889, 2011, 2121, 2252, 2375, 2476, 2599, 2717, 2834, 2940];
export const TOTAL = 3031;
export const LINES: string[] = [
  "Cangkul warga ini kena emas di sawah, ternyata di bawah kampungnya ada peradaban dua ribu tahun.",
  "Kejadiannya tahun seribu sembilan ratus lima puluh delapan, di Babelan, Bekasi.",
  "Seorang warga sedang menggali parit untuk sawahnya seperti biasa.",
  "Tiba-tiba cangkulnya menghantam benda keras di dalam tanah.",
  "Pas digali pelan-pelan, yang muncul tulang manusia dan perhiasan emas.",
  "Kabarnya menyebar cepat, warga dari mana-mana datang ikut menggali.",
  "Cincin, gelang, manik-manik emas bermunculan dari tanah sawah.",
  "Kampung itu sampai dijuluki Pasar Emas karena ramainya jual beli temuan.",
  "Tapi yang bikin arkeolog kaget bukan emasnya.",
  "Mereka datang meneliti dan menemukan gerabah bermotif geometris yang khas.",
  "Ada beliung batu, artefak perunggu dan besi, gelang kaca, dan manik-manik.",
  "Bahkan ada pecahan tembikar dari India, jauh sekali dari Bekasi.",
  "Artinya warga pesisir sini dulu sudah berdagang sampai ke seberang lautan.",
  "Peradaban ini disebut Kebudayaan Buni, hidup sekitar empat ratus sebelum Masehi.",
  "Jauh sebelum kerajaan Tarumanegara berdiri di tanah Jawa.",
  "Orang-orang Buni menguburkan jenazah dengan bekal perhiasan dan gerabah.",
  "Makanya emas-emas itu ditemukan berdekatan dengan tulang manusia.",
  "Sayangnya, bertahun-tahun penggalian liar merusak situsnya sebelum sempat dilindungi.",
  "Banyak temuan dijual dan hilang, konteks sejarahnya ikut tercerai-berai.",
  "Sebagian sisa temuan kini disimpan dan diteliti para arkeolog.",
  "Kampung sawah yang kelihatan biasa ternyata menyimpan bab awal sejarah Bekasi.",
  "Bukan kerajaan besar, tapi komunitas pesisir yang sudah terhubung dunia.",
  "Yang dikira cuma harta karun di sawah, ternyata bukti perdagangan kuno.",
  "Dan situs sepenting ini sampai sekarang masih menunggu perlindungan resmi.",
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
