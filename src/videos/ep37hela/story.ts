// Ep.37 Hela Rotan Aboru, Pulau Haruku, Maluku Tengah — 33 beat =
// 33 baris lines.json. Framing: 31 Des malam persiapan -> 1 Jan tarik
// -> esoknya patita + arak rotan ke pantai ditenggelamkan.
// Set persis cerita: jalan utama negeri pesisir (tali 300 m memanjang
// perspektif menyempit, dua kubu di ujung), CU anyaman urat, negeri
// pesisir rumah+pantai+gunung, Gunung Hatuasa hutan rotan, teras
// anyam, interior malam, penonton bertingkat, perempatan empat
// petuanan, masjid+gereja Salam-Sarane, meja patita, pantai/laut.
// Gate: hero wide tali beat 1,8,10 (3); CU/ECU 2,5,9,11,13,23,29,30
// (8); lokasi 11 set; cahaya malam lampu/pagi golden/siang/sore
// golden flashback/senja (5 mood). Nol sparkle, nol label atas,
// caption bawah saja (mux nanti).
// Kamera+aksi (nol gerakan sama berurutan):
// 1 push gelar tali, 2 diam ECU anyam, 3 pan negeri, 4 track naik
// gunung, 5 tilt potong->pikul, 6 track anyam sepanjang jalan,
// 7 diam pasang kayu penanda, 8 track malam tali menunggu,
// 9 push periksa ikatan, 10 diam dua kubu, 11 push tangan meraih,
// 12 track tarik, 13 diam kapata+tarik, 14 pan tifa/kapata,
// 15 tilt matahari pagi->malam, 16 crane penonton, 17 push piagam,
// 18 diam salaman, 19 push tetua cerita, 20 pan empat petuanan,
// 21 track empat negeri lambai, 22 diam Salam-Sarane,
// 23 push ECU simpul ikatan, 24 track tarik tertawa,
// 25 diam esok berkumpul, 26 pan meja patita, 27 push bangkit,
// 28 track arak pantai, 29 diam CU pikul tak sentuh tanah,
// 30 push ikat batu, 31 diam tali tenggelam, 32 track periksa pantai,
// 33 crane-out penutup pantai.
import { FPS, TOTAL, LINES, BEAT_START, BEAT_FRAMES, VISUAL_ID, beatAt, beatLocal } from "./timing";
export { FPS, TOTAL, beatAt, beatLocal };
export const D0 = 0;
export type V3 = [number, number, number];
export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 4;
export const ramp = (u: number, u0: number, du: number) => smooth((u - u0) / du);

export type Light = "day" | "golden" | "night";
export type SetName = "jalan" | "jalancu" | "negeri" | "gunung" | "teras"
  | "interior" | "penonton" | "empat" | "salam" | "patita" | "patitasiap" | "pantai" | "pantaibersih" | "tarik";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: SetName; tau: (t: number) => number };
const LIGHTS_BEAT: Light[] = [
  "night", "golden", "day", "day", "day", "day", "day", "night",
  "golden", "golden", "day", "day", "day", "day", "day", "day",
  "day", "golden", "golden", "golden", "day", "day", "day", "day",
  "day", "day", "day", "day", "day", "golden", "golden", "day", "golden",
];
const SETS_BEAT: SetName[] = [
  "jalan",    //1 malam 31 Des gelar tali 300 m hero
  "jalancu",  //2 ECU 500 urat anyaman di tangan
  "negeri",   //3 Negeri Aboru pesisir Haruku
  "gunung",   //4 naik Gunung Hatuasa
  "gunung",   //5 potong-bersihkan-pikul turun
  "jalan",    //6 anyam urat di jalan utama
  "jalancu",  //7 kayu besar penanda tengah dipasang
  "jalan",    //8 malam tali digelar menunggu 1 Jan
  "jalancu",  //9 perantau periksa ikatan
  "tarik",    //10 dua kubu sama besar hero tarik tambang
  "tarik",    //11 aba-aba tangan meraih tali melintang
  "tarik",    //12 tarik berlawanan kiri vs kanan
  "tarik",    //13 kapata sambil tarik kompak
  "tarik",    //14 kapata + tifa, kubu tetap menarik
  "tarik",    //15 pagi sampai malam tarik terus
  "tarik",    //16 ~10.000 hadir menonton tarik tambang
  "jalancu",  //17 piagam MURI
  "tarik",    //18 salaman antar kubu bukan adu kuat
  "teras",    //19 tetua cerita akar 1627
  "empat",    //20 empat petuanan disatukan
  "empat",    //21 Aboru Pelauw Oma Rohomoni lambai bergilir
  "salam",    //22 Salam-Sarane masjid+gereja
  "jalancu",  //23 ECU simpul ikatan rotan
  "tarik",    //24 kubu berhadapan merayakan persatuan
  "patitasiap", //25 esoknya belum bubar, meja disiapkan
  "patita",   //26 makan patita meja panjang daun kelapa
  "patita",   //27 aba-aba berkumpul, bangkit
  "pantaibersih", //28 arak sisa rotan ke pantai
  "jalancu",  //29 pikul rotan tak sentuh tanah
  "pantai",   //30 ikat batu besar
  "pantai",   //31 tali tenggelam ke dasar laut
  "pantaibersih", //32 periksa tak sepotong tertinggal
  "pantaibersih", //33 penutup lepas dendam, ikatan dijaga
];
export const SHOTS: ShotDef[] = SETS_BEAT.map((set, i) => ({
  id: i + 1, a: 0, b: TOTAL,
  light: LIGHTS_BEAT[i], set, tau: (t: number) => t,
}));
/** perubahan cahaya DALAM beat (audit 23 Des): world.ts menginterpolasi
 *  LIGHTS/LOOK dari->to sebesar k. null = cahaya statis SHOTS.light. */
export const lightPhaseAt = (id: number, u: number): { from: Light; to: Light; k: number } | null => {
  if (id === 8) return { from: "night", to: "golden", k: ramp(u, 0.55, 0.45) }; // langit ujung jalan terang pas "satu Januari" u0,77
  if (id === 15) // "pagi sampai malam" u0,57: pagi terang -> siang -> senja -> lampu malam
    return u < 0.55 ? { from: "day", to: "golden", k: ramp(u, 0.3, 0.25) }
                    : { from: "golden", to: "night", k: ramp(u, 0.55, 0.4) };
  if (id === 19) return { from: "golden", to: "night", k: ramp(u, 0.57, 0.3) * 0.55 }; // flashback kampung lama pas "1627"
  return null;
};
export const visualAt = (f: number): number => VISUAL_ID[beatAt(f) - 1];
export const FLASH_AT = 99999;
export const shotAt = (f: number) => SHOTS[visualAt(f) - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => [{ id: visualAt(f), alpha: 1 }];

export type Cam = { pos: V3; look: V3; fov: number; roll: number };
type Shot = Partial<Cam> & { pos: V3; look: V3 };
const mix = (a: Cam, b: Cam, k: number): Cam => ({
  pos: a.pos.map((v, i) => v + (b.pos[i] - v) * k) as V3,
  look: a.look.map((v, i) => v + (b.look[i] - v) * k) as V3,
  fov: a.fov + (b.fov - a.fov) * k, roll: a.roll + (b.roll - a.roll) * k,
});
const full = (c: Shot): Cam => ({ fov: 47, roll: 0, ...c });
type CamDef = [Shot, Shot];
const C = (pos: V3, look: V3, fov = 47, roll = 0): Shot => ({ pos, look, fov, roll });
// Zona aman v3 aktor x +-0.78, fx x +-0.88 (audit 23 Des). Kamera 3/4 miring
// +-20-24 derajat (offset samping di camAt), sisi bergantian per beat.
const CAMS: Record<number, CamDef> = {
  1: [C([0, 1.65, 12.0], [0, 1.12, 2.2], 52), C([0, 1.42, 10.2], [0, 1.08, 2.6], 51)], // push gelar tali hero
  2: [C([0, 1.35, 8.6], [0, 0.95, 3.95], 47), C([0, 1.35, 8.6], [0, 0.95, 3.95], 47)], // diam ECU anyam
  3: [C([0, 1.7, 11.4], [-0.3, 1.15, 2.6], 52), C([0, 1.7, 11.4], [0.3, 1.1, 2.8], 52)], // pan negeri
  4: [C([-1.5, 1.3, 9.6], [-0.7, 1.15, 3.8], 50), C([1.0, 1.55, 9.6], [0.6, 1.35, 3.8], 50)], // track naik gunung
  5: [C([0, 1.55, 8.8], [0, 1.25, 3.9], 48), C([0, 1.2, 8.8], [0.1, 0.8, 4.0], 48)], // tilt potong->pikul
  6: [C([-1.5, 1.22, 9.4], [-0.7, 1.08, 3.6], 50), C([1.0, 1.22, 9.4], [0.6, 1.08, 3.6], 50)], // track anyam
  7: [C([0, 1.5, 9.8], [0, 1.25, 3.6], 50), C([0, 1.5, 9.8], [0, 1.25, 3.6], 50)], // diam kayu penanda
  8: [C([-1.4, 1.45, 10.8], [-0.65, 1.1, 2.8], 51), C([1.0, 1.45, 10.8], [0.6, 1.1, 2.8], 51)], // track malam tali
  9: [C([0, 1.35, 9.0], [0, 1.05, 3.9], 48), C([0, 1.28, 8.2], [0.05, 1.02, 3.9], 48)], // push periksa ikatan
  10: [C([0.41, 1.62, 11.35], [0.00, 1.30, 3.60], 52), C([0.41, 1.62, 11.35], [0.00, 1.30, 3.60], 52)], // diam dua kubu hero tarik tambang
  11: [C([0.34, 1.54, 10.0], [0.00, 1.28, 3.60], 52), C([0.29, 1.50, 9.4], [0.00, 1.26, 3.60], 52)], // push tangan meraih tali
  12: [C([-0.32, 1.56, 11.0], [0.00, 1.31, 3.60], 53), C([0.36, 1.56, 11.0], [0.00, 1.31, 3.60], 53)], // track pelan sepanjang tali tarik
  13: [C([0.36, 1.52, 10.2], [0.00, 1.32, 3.60], 52), C([0.36, 1.52, 10.2], [0.00, 1.32, 3.60], 52)], // diam kapata + heave serentak
  14: [C([-0.36, 1.54, 10.7], [-0.20, 1.32, 3.60], 53), C([0.36, 1.54, 10.7], [0.20, 1.32, 3.60], 53)], // pan tifa antar kubu
  15: [C([-0.36, 1.58, 11.1], [0.00, 1.31, 3.60], 53), C([0.36, 1.58, 11.1], [0.00, 1.31, 3.60], 53)], // track pelan, cahaya pagi->malam yg berubah
  16: [C([0.41, 1.62, 10.85], [0.00, 1.28, 3.40], 53), C([0.41, 3.0, 12.6], [0.00, 1.22, 2.60], 55)], // crane penonton tarik tambang
  17: [C([0, 1.46, 9.8], [0, 1.12, 3.85], 48), C([0, 1.4, 9.1], [0.05, 1.08, 3.85], 48)], // push piagam
  18: [C([0.32, 1.52, 9.9], [0.00, 1.31, 3.70], 52), C([0.32, 1.52, 9.9], [0.00, 1.31, 3.70], 52)], // diam salaman antar kubu CU
  19: [C([0, 1.45, 9.6], [-0.1, 1.12, 3.8], 49), C([0, 1.36, 8.7], [0, 1.08, 3.8], 49)], // push tetua
  20: [C([0, 2.3, 11.6], [0, 1.0, 3.0], 52), C([0, 1.7, 10.6], [0, 1.05, 3.2], 51)], // crane turun: empat arah bertemu tengah
  21: [C([-1.5, 1.4, 10.0], [-0.7, 1.12, 3.7], 50), C([1.0, 1.4, 10.0], [0.6, 1.12, 3.7], 50)], // track lambai
  22: [C([0, 2.0, 12.2], [0, 1.55, 2.2], 52), C([0, 2.0, 12.2], [0, 1.55, 2.2], 52)], // diam salam masjid+gereja utuh
  23: [C([0, 1.35, 8.7], [0, 0.98, 3.95], 47), C([0, 1.28, 7.9], [0.05, 0.95, 3.95], 47)], // push ECU simpul
  24: [C([-0.32, 1.56, 11.0], [0.00, 1.31, 3.60], 53), C([0.36, 1.56, 11.0], [0.00, 1.31, 3.60], 53)], // track tarik tertawa antar kubu
  // patita v4: kamera DEKAT+RENDAH 3/4 menyusuri meja diagonal
  // (tanpa offset samping camAt): aktor depan 40-50% tinggi frame,
  // meja diagonal isi >60% lebar, look naik -> rumput foreground
  // kepangkas. Posisi di sini = posisi kamera sebenarnya.
  25: [C([2.05, 1.92, 8.6], [-0.35, 0.82, 2.0], 50), C([1.85, 1.82, 8.1], [-0.35, 0.84, 1.9], 50)], // push pelan menyiapkan meja
  26: [C([2.0, 1.78, 8.25], [-0.35, 0.86, 2.0], 50), C([1.78, 1.68, 7.75], [-0.35, 0.90, 1.8], 50)], // track 3/4 menyusuri meja diagonal
  27: [C([2.05, 1.82, 8.35], [-0.3, 0.91, 2.0], 50), C([1.85, 1.72, 7.9], [-0.28, 0.94, 1.85], 50)], // push bangkit+baris di tali
  // pantai v3 (28/30/31/33): kamera 3/4 menyamping persis di sini
  // (bebas offset camAt), agak tinggi supaya laut terbaca BIDANG
  // biru berarus diagonal + garis bundel hijau masuk laut +
  // kerumunan garis pantai + bukit hutan; foreground pasir/beton
  // kepangkas drastis, subjek mengisi frame, nol kepotong tepi.
  28: [C([1.38, 2.42, 9.35], [-0.12, 1.18, 3.0], 51), C([1.02, 2.34, 9.05], [0.02, 1.16, 2.95], 51)], // track arak ke pantai ramai
  29: [C([0, 1.45, 9.2], [0, 1.15, 3.85], 48), C([0, 1.45, 9.2], [0, 1.15, 3.85], 48)], // diam pikul tinggi
  30: [C([1.34, 2.46, 9.4], [-0.05, 1.14, 3.05], 50), C([1.16, 2.34, 8.7], [0.0, 1.12, 3.0], 50)], // push ikat batu tengah kerumunan
  31: [C([1.3, 2.5, 9.55], [0.05, 1.1, 2.8], 50), C([1.14, 2.4, 8.95], [0.08, 1.06, 2.7], 50)], // push pelan ke titik tenggelam
  32: [C([-1.4, 1.25, 9.3], [-0.65, 1.10, 3.8], 50), C([1.0, 1.25, 9.3], [0.6, 1.10, 3.8], 50)], // track periksa pantai
  33: [C([1.18, 2.36, 8.95], [-0.05, 1.16, 3.0], 51), C([1.48, 2.72, 9.75], [0.0, 1.1, 2.75], 51)], // crane-out pulang, laut tenang+bukit
};
const SIDE: Record<number, number> = Object.fromEntries(
  Array.from({ length: 33 }, (_, i) => [i + 1, i % 2 === 0 ? -1 : 1]),
);
export const camAt = (id: number, f: number): Cam => {
  const { u } = beatLocal(f);
  const [a, b] = CAMS[id] ?? CAMS[1];
  const c = mix(full(a), full(b), glide(u));
  if ((id >= 25 && id <= 27) || (id >= 10 && id <= 16) || id === 18 || id === 24
    || id === 28 || id === 30 || id === 31 || id === 33) return c; // patita + tarik tambang + pantai: CAMS sudah menyamping persis, offset besar merusak model kiri-vs-kanan/komposisi pantai
  const cl = (v: number, m: number) => Math.max(-m, Math.min(m, v));
  const side = SIDE[id] ?? 1;
  const distZ = Math.max(3.5, c.pos[2] - c.look[2]);
  let off = cl(distZ * 0.34, 2.2);
  if (off < 1.5) off = 1.5;
  const posX = c.look[0] * 0.85 + side * off + (c.pos[0] - c.look[0]) * 0.3;
  const near = [1, 6, 8, 28, 30, 31, 32, 33].includes(id); // jalan/pantai: lebih dekat+rendah, foreground kosong kepangkas (3/4 samping tetap)
  c.pos = [cl(posX, 3.2), c.pos[1] + (near ? 0.02 : 0.22), c.pos[2] + (near ? 0.3 : 0.7)];
  c.look = [cl(c.look[0], 0.3), c.look[1] - 0.02, c.look[2]]; c.fov += 2;
  if (id === 21) { // sorot bergilir Aboru/Pelauw/Oma/Rohomoni (u 0,03/0,24/0,38/0,49)
    const gx = u < 0.24 ? -0.72 : u < 0.38 ? -0.25 : u < 0.49 ? 0.25 : 0.72;
    c.look = [gx * 0.8, c.look[1], c.look[2]];
  }
  return c;
};
const DOF_BEAT = [0,1,0,1,1,1,1,0,1,0,1,1,1,1,0,0,1,1,1,0,1,0,1,1,1,1,1,1,1,1,1,1,0];
export const dofAt = (f: number): { cInf: number; focus?: (f: number) => V3 } => {
  const b = visualAt(f);
  return { cInf: DOF_BEAT[b - 1] ?? 1 };
};
export const CAPTIONS = LINES.map((line, i) => ({
  a: BEAT_START[i], b: BEAT_START[i] + BEAT_FRAMES[i], words: line.split(" "),
}));
export const captionAt = (f: number) => {
  const c = CAPTIONS[beatAt(f) - 1];
  const weights = c.words.map((w) => w.length + 2);
  const total = weights.reduce((s, w) => s + w, 0);
  let acc = c.a;
  const spans = c.words.map((w, i) => {
    const dur = ((c.b - c.a) * weights[i]) / total;
    const s = { w, a: acc, b: acc + dur };
    acc += dur;
    return s;
  });
  const idx = spans.findIndex((s) => f >= s.a && f < s.b);
  return { spans, active: idx < 0 ? spans.length - 1 : idx };
};
