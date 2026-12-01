// Katanya Warga ep.12 "Jangkrik" — story / timeline / kamera / caption.
// SATU-SATUNYA tempat timing tinggal: DURATIONS + GAP_FRAMES di bawah.
// Parent ganti dengan timeline-ep12.json hasil Whisper nanti — cukup ubah
// DURATIONS (atau ganti buildShots) di sini, semua yang lain (SHOTS,
// TOTAL, caption, workflow) ikut berubah. JANGAN hardcode frame di file lain.
//
// TIMING "rata" (1 Des 2026, durasi file rata/line_NN.wav PUCK RAPID FIRE):
// Puck Pro (L0, L7-L13) + Flash (L14-L15), tempo rata-rata 2,21 kata/detik
// (173 kata / 78,13 dtk ucap + 15 jeda 0,3 dtk = 82,63 dtk; TOTAL 2481 frame
// karena pembulatan per shot di buildShots, video 82,70 dtk).
// Menggantikan timing v2 Autonoe (2806 frame). Cut di POSES diskala ulang
// per shot (rasio durasi-baru/durasi-lama, camAt pakai local relatif awal
// shot); musangAt shot 14 ikut diskala (77..149).
export const FPS = 30;
export type V3 = [number, number, number];
export type Light = "night";
export type ShotDef = { id: number; a: number; b: number; light: Light; tau: (t: number) => number };

/** Durasi AKTUAL per baris (detik), L0..L15 — durasi file rec/line_NN.wav Autonoe. */
export const DURATIONS: number[] = [
  4.62, 5.08, 4.74, 3.39, 3.71, 4.45, 3.62, 4.85,
  4.68, 6.19, 6.49, 6.47, 4.09, 4.95, 5.36, 5.43,
];
/** Jeda antar baris (detik) — mulut tertutup, tokoh diam sejenak. */
export const GAP_SECONDS = 0.3;
export const GAP_FRAMES = Math.round(GAP_SECONDS * FPS); // 9

const buildShots = (): ShotDef[] => {
  const shots: ShotDef[] = [];
  let a = 0;
  DURATIONS.forEach((d, i) => {
    const b = a + Math.round(d * FPS);
    shots.push({ id: i + 1, a, b, light: "night", tau: (t) => t / 30 });
    a = b + GAP_FRAMES;
  });
  return shots;
};
export const SHOTS: ShotDef[] = buildShots();
/** Total frame = frame akhir shot 16 (2481) = 82,70 detik @30fps (narasi 82,63 dtk; selisih 0,07 dtk dari pembulatan per shot). */
export const TOTAL = SHOTS[SHOTS.length - 1].b;
export const shotAt = (f: number) =>
  SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS.filter((s) => s.a <= f).slice(-1)[0] ?? SHOTS[0];
export const layersAt = (f: number) => [{ id: shotAt(f).id, alpha: 1 }];
export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const easeOutBack = (x: number) => { const c = 1.70158; const u = clamp01(x) - 1; return 1 + (c + 1) * u * u * u + c * u * u; };
export type CameraPose = { position: V3; target: V3; fov: number };

/* ------------------------------------------------------------------ *
 * KAMERA JangkrikShort (pola Kedutan v5 / Kentongan v2).
 * ATURAN KERAS (pelajaran verifikasi Kentongan + Kedutan):
 *  - SETIAP pose lookAt ke SUBJEK-nya. JANGAN PERNAH menatap titik asal
 *    dunia (0,~,0).
 *  - subjek utama di tengah frame (off-axis < ~6 deg), elemen sekunder
 *    masuk frame dgn margin >= ~1 deg dari tepi, atau sengaja di luar
 *    frame (close-up). Diperiksa numerik lewat check-framing-jangkrik.mjs.
 *  - push-in = dolly ke arah target (bukan geser x/z mentah).
 *  - cuts = ganti sudut kamera di tengah baris (2-3 sub-shot per baris);
 *    u dihitung ulang dari titik cut.
 *  - ECU JANGAN memenuhi frame (pelajaran Kentongan: user menolak v2
 *    karena terlalu ngezoom; Kedutan: ECU mata dipindah ke DALAM cermin).
 *    ECU jangkrik L0: jangkrik + batang bambu + sedikit latar kebaca,
 *    fov 46, kamera ~3,5 m dari subjek — bukan 0,5 m. (PERBAIKAN
 *    FRAMING v2: fov 40 -> 46 + mundur, kamera jangan terlalu sempit.)
 *  - MALAM HARI: semua shot night; lampu gantung + senter + bulan jadi
 *    sumber cahaya (lihat world.ts). Kamera tidak boleh menatap langsung
 *    ke langit gelap kosong tanpa subjek.
 * ------------------------------------------------------------------ */
export type Pose = { cam: V3; tgt: V3; fov: number; y2?: number; cuts?: { at: number; pose: Pose }[] };
const POSES: Record<number, Pose> = {
  // 1 (L0): ECU jangkrik di bambu — jangkrik + bambu + latar, BUKAN penuh
  // frame -> (cut) Dani & Bolang kaget di depan lumbung (LEBAR)
  // PERBAIKAN FRAMING v2 (29 Nov 15:41: kamera jangan terlalu sempit):
  // fov 40 -> 46 + kamera mundur 4.4 -> 5.0 supaya jangkrik + bambu punya
  // ruang napas; ECU tetap ECU, bukan memenuhi frame.
  1: { cam: [-3.2, 1.55, 5.0], tgt: [-3.2, 1.2, 1.5], fov: 46,
    cuts: [{ at: 48, pose: { cam: [0, 1.9, 5.2], tgt: [-0.2, 1.1, -1.2], fov: 54 } }] },
  // 2 (L1): wide lumbung malam, lampu gantung bergoyang -> (cut) CU gembok
  2: { cam: [0, 2.4, 7.5], tgt: [0, 1.6, -4.0], fov: 52,
    cuts: [{ at: 79, pose: { cam: [-0.8, 1.9, 0.6], tgt: [-0.8, 1.9, -2.95], fov: 46 } }] }, // PERBAIKAN FRAMING v2b: target lama y=1.0 (bawah pintu) bikin gembok (y=1,95) kepotong tepi atas + sprite Bolang ngintip dari bawah lumbung. Target kini y=1,9 (gembok), kamera sejajar, fov 46.
  // 3 (L2): Nenek di ambang pintu lumbung, serius -> (cut) CU Dani menelan ludah
  3: { cam: [-0.8, 1.8, 3.0], tgt: [-0.9, 1.2, -1.2], fov: 48, // v2-fix (still f403): tokoh pindah ke depan bangku (z=-1,1..-1,3), kamera ikut mundur supaya framing tetap medium
    cuts: [{ at: 78, pose: { cam: [-1.4, 1.6, 2.2], tgt: [-1.4, 1.3, -1.2], fov: 46 } }] }, // PERBAIKAN FRAMING v2: fov 42 -> 46, mundur 0.4 m
  // 4 (L3): Dani mundur ke gerbang gelap -> (cut) Bolang menarik lengan Dani
  4: { cam: [0, 1.6, -2.5], tgt: [0, 1.2, -8.0], fov: 50,
    cuts: [{ at: 61, pose: { cam: [1.5, 1.8, 0.5], tgt: [0.2, 1.1, -3.5], fov: 46 } }] },
  // 5 (L4): karung padi bertumpuk di lumbung -> (cut) jalan panjang ke kota
  5: { cam: [2.6, 2.0, 1.8], tgt: [1.9, 1.0, -2.3], fov: 52,
    cuts: [{ at: 70, pose: { cam: [0, 1.4, 3.0], tgt: [0, 1.0, -12.0], fov: 52 } }] },
  // 6 (L5): Pak Karto masuk halaman bawa senter -> (cut) jari ke bibir, Dani duduk
  6: { cam: [3.2, 1.9, 3.5], tgt: [1.0, 1.1, -1.5], fov: 48,
    cuts: [{ at: 70, pose: { cam: [0, 1.7, 2.6], tgt: [0, 1.2, -1.2], fov: 48 } }] },
  // 7 (L6): dua jangkrik di bambu, satu bunyi satu diam -> (cut) ECU jantan angkat sayap
  // PERBAIKAN FRAMING v2: fov 44 -> 48 + mundur 0.5 m; cut fov 40 -> 46 + mundur 0.5 m.
  7: { cam: [-3.2, 1.7, 5.1], tgt: [-3.2, 1.2, 1.5], fov: 48,
    cuts: [{ at: 64, pose: { cam: [-3.2, 1.5, 4.1], tgt: [-3.2, 1.25, 1.5], fov: 46 } }] },
  // 8 (L7): ECU sayap bergesekan -> (cut) Pak Karto meniru dgn kuku di sisir
  // PERBAIKAN FRAMING v2: fov 40 -> 46 + mundur 0.5 m.
  8: { cam: [-3.2, 1.5, 4.3], tgt: [-3.2, 1.25, 1.5], fov: 46,
    cuts: [{ at: 73, pose: { cam: [1.3, 1.9, 2.8], tgt: [0.45, 1.15, -0.4], fov: 52 } }] }, // v2-fix (still f1300): target geser kiri supaya Dani tidak terpotong + sisir baru (0.55,-0.25) masuk tengah frame
  // 9 (L8): jangkrik ramai di semak -> (cut) Dani lega, halaman tenang
  9: { cam: [1.8, 3.0, 8.8], tgt: [3.6, 1.2, 2.6], fov: 48, // v2-fix (still f1376): kamera lama [2.2,2.3,6.2] terlalu dekat — semak menelan 2/3 frame. Mundur + naik + semak dikecilkan di world.ts
    cuts: [{ at: 74, pose: { cam: [0, 1.9, 4.5], tgt: [-0.6, 1.1, -1.4], fov: 52 } }] },
  // 10 (L9): Pak Karto menunjuk telinga -> (cut) kaki Dani injak ranting, derik berhenti
  10: { cam: [0.5, 1.8, 2.6], tgt: [0.5, 1.1, -0.7], fov: 50,
    cuts: [{ at: 98, pose: { cam: [-0.2, 1.2, 2.0], tgt: [0, 0.3, -0.9], fov: 50 } }] }, // PERBAIKAN FRAMING v2: fov 46 -> 50, mundur 0.4 m
  // 11 (L10): CU jari Pak Karto menghitung -> (cut) termometer di dinding lumbung
  11: { cam: [0.6, 1.8, 2.2], tgt: [0.6, 1.2, -0.6], fov: 50,
    cuts: [{ at: 93, pose: { cam: [1.6, 2.0, 1.2], tgt: [1.6, 1.9, -2.94], fov: 46 } }] }, // PERBAIKAN FRAMING v2: fov 42 -> 46, mundur 0.4 m
  // 12 (L11): semua tokoh membeku -> (cut) senter menyapu halaman gelap
  12: { cam: [0, 1.9, 5.2], tgt: [-0.4, 1.1, -1.4], fov: 52,
    cuts: [{ at: 82, pose: { cam: [-2.5, 1.7, 2.0], tgt: [2.5, 0.8, -4.0], fov: 50 } }] },
  // 13 (L12): ground level musang merunduk di antara karung -> (cut) mata musang + ayam gelisah
  13: { cam: [3.2, 0.7, -0.5], tgt: [4.2, 0.5, -3.0], fov: 48,
    cuts: [{ at: 73, pose: { cam: [4.6, 1.2, -0.3], tgt: [4.6, 0.8, -3.5], fov: 48 } }] }, // PERBAIKAN FRAMING v2: fov 44 -> 48, mundur 0.5 m
  // 14 (L13): Dani mengayunkan tongkat, musang lari -> (cut) ayam tenang, jangkrik bunyi lagi
  14: { cam: [0.2, 2.6, 4.0], tgt: [1.8, 0.8, -2.4], fov: 52, // v2-fix (still f2301): kamera lama [1.8,1.8,1.8] nempel di dinding termometer/peti — Dani terpotong tepi, musang/kandang tak kelihatan. Pindah ke depan-kanan, lihat jalur lari Dani + kandang. v2-fix2 (f2301b): naik ke y=2,6 supaya Dani kelihatan di atas karung; akhir lari geser ke (1,5,-2,2)
    cuts: [{ at: 77, pose: { cam: [2.2, 2.6, 7.0], tgt: [3.6, 1.0, 1.0], fov: 48 } }] }, // v2-fix: sama dgn S9 — kamera lama terlalu dekat ke semak
  // 15 (L14): Dani tersenyum di depan lumbung, Nenek mengangguk -> (cut) teks "DIAM = ALARM"
  15: { cam: [0, 1.9, 4.5], tgt: [-0.5, 1.2, -1.5], fov: 46,
    cuts: [{ at: 64, pose: { cam: [0, 2.0, 5.5], tgt: [0, 2.2, -2.0], fov: 46 } }] },
  // 16 (L15): Dani menatap kamera -> (cut) jangkrik di bambu berbunyi lagi, senyum penutup
  16: { cam: [0, 1.9, 4.2], tgt: [0, 1.4, -1.0], fov: 42,
    cuts: [{ at: 99, pose: { cam: [-3.2, 1.6, 4.8], tgt: [-3.2, 1.2, 1.5], fov: 48 } }] }, // PERBAIKAN FRAMING v2: fov 44 -> 48, mundur 0.6 m
};
export const camAt = (id: number, f: number): CameraPose => {
  const shot = SHOTS[id - 1];
  const local = Math.max(0, f - shot.a), dur = Math.max(1, shot.b - shot.a);
  let p = POSES[id] ?? POSES[16];
  let segStart = 0;
  if (p.cuts) {
    for (const c of p.cuts) { if (local >= c.at) { p = c.pose; segStart = c.at; } }
  }
  const u = clamp01((local - segStart) / (dur - segStart));
  // push-in: dolly ke arah target (maks ~9% jarak), plus drift y bila ada y2
  const dx = p.tgt[0] - p.cam[0], dy = p.tgt[1] - p.cam[1], dz = p.tgt[2] - p.cam[2];
  const k = 0.02 + 0.07 * smooth(u);
  const y = p.y2 !== undefined ? p.cam[1] + (p.y2 - p.cam[1]) * u : p.cam[1];
  return { position: [p.cam[0] + dx * k, y + dy * k, p.cam[2] + dz * k], target: p.tgt, fov: p.fov };
};
/** DOF: fokus selalu = jarak kamera->subjek (dihitung di Jangkrik.tsx dari
 *  target yang dikembalikan world.update); cInf kecil = DOF nyaris off. */
export const dofAt = (_f: number) => ({ cInf: 0.018 });

/* ------------------------------------------------------------------ *
 * CAPTION — teks narasi persis (ikut teks TTS final kalau ada override).
 * Aturan: maks 6 kata/baris, maks 2 baris (= maks 12 kata per segmen).
 * Baris yang lebih panjang dari 12 kata (L10 = 15 kata) dipecah jadi 2
 * segmen caption yang tampil bergantian di paruh pertama/kedua shot.
 * Kata aktif = kata yang sedang diucapkan (perkiraan: kata dibagi rata
 * sepanjang durasi segmen) — diwarnai aksen di Jangkrik.tsx.
 * ------------------------------------------------------------------ */
export const LINES: string[] = [
  "Tengah malam, suara jangkrik di Desa Karangjati berhenti serentak.",
  "Dani dan Bolang sedang jaga lumbung. Besok pagi, padi diangkut ke kota.",
  "Kata Nenek Sari, jangkrik bunyi semalaman itu pertanda makhluk halus lewat.",
  "Dani merinding dan mau pulang, meninggalkan lumbung sendirian.",
  "Kalau lumbung ditinggal, panen satu musim bisa hilang.",
  "Pak Karto datang membawa senter. Dia minta Dani duduk dan mendengarkan.",
  "Yang bunyi itu cuma jangkrik jantan, sedang memanggil betina.",
  "Dia tidak bersuara pakai mulut, dia menggesekkan sayapnya seperti kuku di sisir.",
  "Jadi suara itu bukan pertanda, cuma panggilan kawin semalaman penuh.",
  "Yang tanda bahaya justru diamnya. Ada yang bergerak di dekatnya, jangkrik langsung diam.",
  "Pak Karto menghitung derik delapan detik, tambah lima, dan suhunya cocok dengan termometer di dinding.",
  "Tiba-tiba suara jangkrik berhenti lagi. Dani terdiam, lalu mengarahkan senter.",
  "Di sudut lumbung ada musang mengendap ke kandang ayam. Bukan hantu.",
  "Dani mengusir musang itu, ayam selamat, dan suara jangkrik kembali ramai.",
  "Jadi jangkrik bunyi bukan pertanda hantu. Kalau tiba-tiba diam, itu baru alarmnya.",
  "Pernah dengar jangkrik tiba-tiba diam? Coba ingat, apa yang bergerak di dekatnya.",
];
export type CaptionSeg = { lines: string[][]; active: number; wordOffset: number };
/** Bagi kata-kata jadi baris-baris maks 6 kata. */
const wrapWords = (words: string[]): string[][] => {
  const out: string[][] = [];
  for (let i = 0; i < words.length; i += 6) out.push(words.slice(i, i + 6));
  return out;
};
/** Caption untuk frame f: {lines (1-2 baris kata), active (indeks kata
 *  aktif di dalam segmen), wordOffset (indeks kata global awal segmen)}.
 *  Di luar shot (jeda antar baris) -> null (caption hilang sejenak). */
export const captionAt = (f: number): CaptionSeg | null => {
  const shot = SHOTS.find((s) => f >= s.a && f < s.b);
  if (!shot) return null;
  const words = LINES[shot.id - 1].split(" ");
  const dur = shot.b - shot.a;
  const local = f - shot.a;
  // pecah jadi segmen-segmen maks 12 kata, tampil bergantian sama rata
  const segCount = Math.ceil(words.length / 12);
  const segIdx = Math.min(segCount - 1, Math.floor((local / dur) * segCount));
  const segWords = words.slice(segIdx * 12, segIdx * 12 + 12);
  const segDur = dur / segCount;
  const segLocal = local - segIdx * segDur;
  const active = Math.min(segWords.length - 1, Math.floor((segLocal / segDur) * segWords.length));
  return { lines: wrapWords(segWords), active, wordOffset: segIdx * 12 };
};
/** Musang lari di shot 14 bagian B: dari kandang (4.6,-3.5) ke semak (5.5,2.5)
 *  selama local 77..149 (timeline rata 1 Des 2026). Dipakai world.ts supaya posisi musang sinkron. */
export const musangAt = (f: number): { x: number; z: number; running: boolean } => {
  const s = SHOTS[13];
  const local = Math.max(0, f - s.a);
  if (local < 77) return { x: 4.2, z: -3.0, running: false };
  const u = smooth((local - 77) / 72);
  return { x: 4.2 + (5.5 - 4.2) * u, z: -3.0 + (2.5 + 3.0) * u, running: true };
};
