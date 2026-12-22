// Timing FINAL Ep.35 dari audio/timeline-ep35.json (Autonoe take F v2, 94,5 dtk = 2835 frame @30fps).
export const FPS = 30;
export const BEAT_START: number[] = [0,162,278,389,519,608,703,811,936,1058,1184,1309,1433,1543,1640,1756,1868,1983,2074,2176,2278,2366,2452,2567,2685];
export const TOTAL = 2835;
export const LINES: string[] = ["Tiap tahun dua umat di kampung ini perang, tapi senjatanya ketupat.", "Bukan perang beneran, tidak ada yang pulang membawa dendam.", "Ini Perang Topat di Lingsar, Lombok Barat.", "Di satu kompleks suci, ada dua tempat ibadah sekaligus.", "Pura Gaduh untuk umat Hindu Bali.", "Kemaliq untuk masyarakat Muslim Sasak.", "Di tengahnya, mata air yang sama dijaga bersama.", "Menurut tuturan sesepuh, dulu pembangunan pura sempat ditentang.", "Dua pihak nyaris berperang sungguhan memperebutkan tempat ini.", "Para sesepuh lalu mengubah perang itu jadi saling lempar ketupat.", "Sejak pagi, ibu-ibu menganyam ketupat kecil dari daun kelapa.", "Ukurannya sekepalan tangan, diisi beras lalu direbus.", "Kerbau diarak mengelilingi kompleks, disambut gamelan.", "Umat Hindu berdoa di Pura Gaduh membawa sesaji.", "Di Kemaliq, warga Sasak juga berdoa menurut keyakinannya.", "Selesai berdoa, dua kubu berhadapan di taman kompleks.", "Lalu ketupat-ketupat kecil itu beterbangan ke segala arah.", "Terkena lemparan, bukannya marah, malah tertawa.", "Anak-anak sampai orang tua ikut saling membalas lemparan.", "Begitu perang selesai, sisa ketupatnya justru diperebutkan.", "Warga memungutnya dari tanah untuk dibawa pulang.", "Sisa itu ditebar di sawah dan kebun mereka.", "Sebagian digantung di pohon, dipercaya membawa berkah kesuburan.", "Tradisi ini jadi Warisan Budaya Takbenda sejak tahun dua ribu dua puluh.", "Perang ini tidak meninggalkan dendam, sisanya dibawa pulang untuk sawah."];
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
