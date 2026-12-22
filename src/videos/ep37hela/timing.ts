// Ep.37 Hela Rotan Aboru — TIMING PLACEHOLDER (33 baris lines.json,
// ~3,6 dtk/baris). Ganti BEAT_START/TOTAL dari timeline-ep37.json
// begitu child audio selesai; VISUAL_ID identitas (beat = baris).
export const FPS = 30;
export const TOTAL = 3564;
export const BEAT_START: number[] = Array.from({ length: 33 }, (_, i) => i * 108);
export const VISUAL_ID: number[] = Array.from({ length: 33 }, (_, i) => i + 1);
export const LINES: string[] = [
  "Malam tahun baru, kampung ini menyiapkan tali tiga ratus meter.",
  "Bukan tambang biasa, talinya dari lima ratus urat rotan hutan.",
  "Ini Hela Rotan di Negeri Aboru, Pulau Haruku, Maluku Tengah.",
  "Dua minggu sebelumnya, warga naik Gunung Hatuasa mencari rotan.",
  "Rotan dipotong, dibersihkan, lalu dipikul turun ke kampung.",
  "Di jalan utama, urat demi urat dianyam jadi tali raksasa.",
  "Kayu besar dipasang di tengah sebagai penanda dua sisi.",
  "Malam ini rotan digelar memanjang, menunggu pagi satu Januari.",
  "Anak muda pulang merantau ikut memeriksa ikatan rotannya.",
  "Besok warga dibagi dua kubu sama besar, kiri kanan.",
  "Aba-aba terdengar, semua tangan meraih rotan bersamaan.",
  "Lalu dua kubu menarik berlawanan arah sekuat tenaga.",
  "Sambil menarik, kapata dilantunkan supaya tarikan tetap kompak.",
  "Kapata itu nyanyian adat penyemangat persaudaraan mereka.",
  "Tarik-menarik bisa berjalan dari pagi sampai malam hari.",
  "Yang hadir hampir sepuluh ribu orang, bukan cuma Aboru.",
  "Tradisi ini pernah mendapat piagam rekor MURI juga.",
  "Tapi tujuan mereka bukan menentukan siapa paling kuat.",
  "Menurut tetua adat, akarnya dari seribu enam ratus dua puluh tujuh.",
  "Waktu itu empat petuanan disatukan menjadi satu negeri.",
  "Aboru, Pelauw, Oma, Rohomoni, empat negeri di Haruku.",
  "Dua negeri Salam dan dua negeri Sarane, beda agama.",
  "Rotan yang diikat jadi lambang mereka tetap satu ikatan.",
  "Jadi kubu yang berhadapan sebenarnya sedang merayakan persatuan.",
  "Esoknya, setelah tarikan selesai, warga belum bubar pulang.",
  "Mereka makan patita di meja panjang beralas daun kelapa.",
  "Selesai makan, aba-aba berkumpul terdengar lagi di kampung.",
  "Semua sisa rotan wajib diarak menuju pantai Aboru.",
  "Selama diarak, rotan tidak boleh menyentuh tanah kampung.",
  "Di pantai, batu besar diikatkan supaya rotan tenggelam.",
  "Perlahan tali tiga ratus meter hilang ke dasar laut.",
  "Tidak boleh ada sepotong pun tertinggal di daratan negeri.",
  "Tahun baru dimulai dengan melepas dendam, ikatannya tetap dijaga."
];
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
