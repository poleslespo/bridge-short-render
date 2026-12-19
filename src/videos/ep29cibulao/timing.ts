// Timing SEMENTARA Ep.29 Kopi Cibulao: estimasi proporsional kata,
// total 3300 frame = 110 dtk @30fps. AKAN DIGANTI timeline narasi asli
// (BEAT_START/TOTAL saja; struktur beatLocal/u jangan diubah).
// Naskah 25 baris persis ~/workspace/katanya-warga/riset-ep29-lain.md
// (judul: Dianggap Gila Menanam Kopi di Tanah Longsor, Kopinya Juara
// Nasional #shorts; nama samaran Bu Partini).
export const FPS = 30;
export const BEAT_START: number[] = [0, 133, 298, 457, 596, 748, 908, 1038, 1156, 1268, 1401, 1524, 1645, 1738, 1873, 1993, 2095, 2228, 2304, 2408, 2528, 2646, 2737, 2845, 2935];
export const TOTAL = 3014;
export const LINES: string[] = [
  "Keluarga ini dianggap gila karena menanam kopi di tanah bekas longsor.",
  "Kejadiannya di Kampung Cibulao, Cisarua, Bogor, di hulu Sungai Ciliwung.",
  "Dulu hutan di sana dirambah, hujan datang tanahnya longsor, kemarau kekeringan.",
  "Bu Partini dan suaminya cuma buruh kebun teh yang tinggal di kampung itu.",
  "Tahun dua ribu, saat mudik ke Temanggung, ia melihat lereng hijau ditanami kopi.",
  "Ia kepikiran, akar kopi kuat, mungkin bisa mengikat tanah Cibulao yang rapuh.",
  "Ia minta lima puluh bibit kopi ke kerabatnya, suaminya sampai heran.",
  "Bibit itu dibungkus daun pisang, dibawa pulang lima ratus kilometer.",
  "Belasan jam perjalanan, tujuh kali naik turun angkutan umum.",
  "Sampai rumah, bibit ditanam di lahan bekas longsor, di bawah pohon keras.",
  "Tetangga yang bertani sayur menganggap keluarga ini aneh, bahkan gila.",
  "Tapi kopi itu tumbuh subur di ketinggian seribu tiga ratus meter lebih.",
  "Sekitar dua tahun setengah kemudian, pohonnya mulai berbuah.",
  "Bu Partini lalu membeli ratusan bibit lagi, sebagian dibagi ke tetangga.",
  "Anaknya ikut menanam, kelompok tani hutan terbentuk tahun dua ribu tujuh.",
  "Kopi ditanam di bawah tegakan pohon, bukan membabat hutan.",
  "Akarnya menahan tanah, daunnya menutup permukaan, air hujan meresap pelan.",
  "Lereng yang dulu menganga pelan-pelan hijau lagi.",
  "Tahun dua ribu enam belas, kopi robusta Cibulao juara satu nasional.",
  "Kopi yang dulu ditertawakan ternyata menang kontes kopi spesialti Indonesia.",
  "Sekarang ratusan hektare hutan sosial dikelola warga dengan kopi agroforestri.",
  "Ratusan ribu pohon kopi dan pohon keras tumbuh di hulu Ciliwung.",
  "Warga dapat penghasilan, hutan tetap berdiri, tanah tidak gampang longsor.",
  "Semua mulai dari lima puluh bibit yang dibawa pulang pakai daun pisang.",
  "Yang dikira mitos, ternyata fakta."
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
