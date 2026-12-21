// Ep.33 Membabat Rumput Tikungan Seram — 25 beat 1:1 naskah final.
// TANPA label atas/tulisan in-scene (aturan Ep.26): caption karaoke bawah saja.
// KOREKSI KAMERA 21 Des (binding): kamera + aksi sama-sama main, kamera
// TIDAK bergerak terus. Track hanya perjalanan/kerja menyusuri, push-in
// hanya reveal, pan hanya reveal yang disebut narasi, kamera DIAM saat
// aksi bekerja (membabat/ular/jatuh). Nol zoom/kental-kentul pengisi.
// Peta+audit: ~/workspace/katanya-warga/ep33-rumput/peta-kamera-aksi.md
import { FPS, TOTAL, LINES, BEAT_START, BEAT_FRAMES, beatAt, beatLocal } from "./timing";
export { FPS, TOTAL, beatAt, beatLocal };
export const D0 = 0;
export type V3 = [number, number, number];
export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 4;
export const ramp = (u: number, u0: number, du: number) => smooth((u - u0) / du);

export type Light = "day" | "golden" | "night";
export type SetName = "tikLebat" | "tikLebatB" | "tikSedang" | "tikBersih" | "tikGot"
  | "jalan" | "kampung" | "gang" | "pasar" | "kebun" | "teras" | "taman";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: SetName; tau: (t: number) => number };
// Semua siang: preset golden ep32 terlalu gelap (coklat/biru) utk flashback+penutup.
// V4 cahaya ikut cerita: pagi pasar(3), siang babat, GOLDEN flashback
// 11-17 (masa lalu beda cahaya), sore golden penutup 25.
const LIGHTS_BEAT: Light[] = [
  "day","day","golden","day","day","day","day","day","day","day",
  "golden","golden","golden","day","golden","golden","golden","day","day","day",
  "day","day","day","day","golden",
];
// V4: set bervariasi nyata (jalan kampung / gang dialog / kampung Solea /
// tikungan lebat-sedang-bersih), bukan satu set jalan yang sama terus.
// V4 ROMBAK (riset-visual-v4): lokasi beda >=8, wide tikungan hero
// hanya 19/24/25, tiap beat beda skala/sudut/lokasi/cahaya dari tetangga.
const SETS_BEAT: SetName[] = [
  "tikLebat",   //1 hook medium babat
  "tikLebatB",  //2 kerja sendiri bahu jalan raya tikungan
  "pasar",      //3 pasar pagi pedagang sayur
  "tikSedang",  //4 close parang di tikungan jalan raya
  "tikLebatB",  //5 POV berhenti di tikungan semak
  "tikLebatB",  //6 CU pengendara menoleh di tikungan
  "teras",      //7 two-shot dialog teras warung
  "tikSedang",  //8 aerial tikungan jalan raya jauh dari rumah
  "tikLebat",   //9 CU wajah dendam
  "tikSedang",  //10 ECU parang tanah menyusuri
  "tikGot",     //11 flashback golden parit
  "tikLebatB",  //12 ECU tangan menyibak semak
  "tikGot",     //13 ECU roda terperosok
  "tikLebat",   //14 kembaran masuk tikungan jalan raya
  "tikLebatB",  //15 kembaran jatuh golden
  "tikLebat",   //16 CU sapi balik semak
  "tikGot",     //17 wide tabrak sapi golden
  "tikLebat",   //18 low-angle semak menjulang
  "tikSedang",  //19 reveal titik buta terbuka
  "tikSedang",  //20 aerial jalan raya Solea 7km melengkung
  "tikSedang",  //21 crane grup kerja di tikungan jalan raya
  "tikBersih",  //22 CU parang manual
  "tikLebat",   //23 ECU ular/lebah semak tepi jalan raya
  "tikBersih",  //24 papasan aman
  "tikBersih",  //25 wide sore penutup
];
export const SHOTS: ShotDef[] = LINES.map((_, i) => ({
  id: i + 1, a: BEAT_START[i], b: BEAT_START[i] + BEAT_FRAMES[i],
  light: LIGHTS_BEAT[i], set: SETS_BEAT[i], tau: (t: number) => t,
}));
export const FLASH_AT = 99999;
export const shotAt = (f: number) => SHOTS[beatAt(f) - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => [{ id: beatAt(f), alpha: 1 }];

export type Cam = { pos: V3; look: V3; fov: number; roll: number };
type Shot = Partial<Cam> & { pos: V3; look: V3 };
const mix = (a: Cam, b: Cam, k: number): Cam => ({
  pos: a.pos.map((v, i) => v + (b.pos[i] - v) * k) as V3,
  look: a.look.map((v, i) => v + (b.look[i] - v) * k) as V3,
  fov: a.fov + (b.fov - a.fov) * k, roll: a.roll + (b.roll - a.roll) * k,
});
const full = (c: Shot): Cam => ({ fov: 47, roll: 0, ...c });

// Geografi tikungan (kamera +z menatap -z): pusat jalan xc(z) melengkung
// ke kanan di kejauhan; di zona aksi z~3,5 tepi aspal kanan x~1,5, got
// x~1,7, semak x>=2,0. Pak Asan bekerja x 0,6..1,4, parang menjangkau
// semak. Aktor utama selalu utuh di frame (audit still).
// Jenis gerak per beat (audit: tidak ada 2 beruntun sama):
// 1 diam, 2 pan, 3 track, 4 aerial-pan, 5 diam, 6 push-in, 7 track,
// 8 diam, 9 push-in, 10 track, 11 diam, 12 track, 13 pan, 14 push-in,
// 15 diam, 16 tilt-up, 17 diam, 18 track, 19 crane, 20 diam, 21 pan,
// 22 track, 23 diam, 24 pan, 25 aerial-pull.
type CamDef = [Shot, Shot];
const C = (pos: V3, look: V3, fov = 47, roll = 0): Shot => ({ pos, look, fov, roll });
const CAMS: Record<number, CamDef> = {
  // V4 FRAMING (audit v3 "jelek": semua beat wide sama, tokoh mungil).
  // Jarak kamera ke aksi sekarang 4-6,5 m untuk medium/close (tokoh
  // 45-65% tinggi frame), wide hanya beat 19, aerial hanya 8/20/25.
  // Sudut/tinggi berganti tiap beat: kiri/kanan, rendah parit, POV
  // pengendara, close parang/sapi, medium dialog. Gerak tetap sesuai
  // peta: diam saat babat/dialog/jatuh, track perjalanan/kerja,
  // push reveal, pan reveal, tilt roda/lebah. Nol 2 beruntun sama.
  1: [C([-1.35,2.15,9.7],[0.85,0.95,3.6],48), C([-1.35,2.15,9.7],[0.85,0.95,3.6],48)], // DIAM close-medium hook babat, motor sayur kiri
  2: [C([-2.4,2.1,9.6],[0.7,0.95,3.6],48), C([-2.0,1.9,8.9],[0.85,0.95,3.6],48)], // PUSH dari sisi semak, kerja sendiri
  3: [C([-2.3,1.45,8.4],[-1.5,0.95,4.0],48), C([0.7,1.45,8.4],[1.5,0.95,4.0],48)], // TRACK samping dekat motor sayur
  4: [C([-1.5,0.95,8.5],[1.3,1.0,3.65],47), C([-1.5,0.95,8.5],[1.3,1.0,3.65],47)], // DIAM close parang memotong semak
  5: [C([-2.5,2.6,10.6],[-1.3,0.9,3.4],49), C([-0.2,2.3,9.6],[1.1,0.9,3.4],49)], // TRACK medium motor berhenti, turun babat
  6: [C([-2.6,1.55,8.2],[-1.9,0.95,4.4],46), C([-2.6,1.55,8.2],[0.6,0.95,3.6],46)], // PAN POV pengendara -> Asan babat
  7: [C([-0.1,2.0,9.9],[0.0,1.0,3.8],48), C([-0.1,2.0,9.9],[0.0,1.0,3.8],48)], // DIAM medium dialog gang
  8: [C([6.0,10.5,17.5],[-1.6,0.4,3.5],47), C([6.0,10.5,17.5],[1.2,0.5,-3.0],47)], // AERIAL-PAN jauh dari rumah (aerial 1/3)
  9: [C([-0.4,1.75,8.0],[0.55,1.2,3.65],45), C([-0.2,1.7,7.4],[0.7,1.22,3.65],45)], // PUSH close wajah+parang terangkat
  10: [C([-1.9,0.85,8.2],[-0.2,0.55,3.7],47), C([0.3,0.85,8.2],[2.0,0.55,3.7],47)], // TRACK medium babat menyusuri
  11: [C([-1.7,1.25,8.9],[0.35,0.65,3.9],48), C([-1.7,1.25,8.9],[0.35,0.65,3.9],48)], // DIAM low-angle parit flashback
  12: [C([-0.5,1.5,8.0],[1.25,0.8,3.5],45), C([-0.25,1.35,7.5],[1.4,0.65,3.5],45)], // PUSH close semak disibak, parit muncul
  13: [C([-1.0,1.15,8.7],[0.15,0.95,4.0],48), C([-1.0,1.15,8.7],[0.75,0.4,4.1],48)], // TILT-DOWN low roda terperosok
  14: [C([2.1,1.7,9.1],[1.7,0.95,4.05],48), C([-0.3,1.7,9.1],[-0.7,0.95,4.05],48)], // TRACK motor kembaran arah berlawanan
  15: [C([0.5,2.9,10.9],[0.0,0.85,3.7],49), C([0.5,2.9,10.9],[0.0,0.85,3.7],49)], // DIAM medium-wide tinggi kembaran jatuh
  16: [C([-0.6,1.6,8.1],[1.35,0.95,3.55],45), C([-0.35,1.5,7.6],[1.5,0.92,3.55],45)], // PUSH close kepala sapi dari semak
  17: [C([-2.0,2.35,9.7],[0.25,0.9,3.6],48), C([-2.0,2.35,9.7],[0.25,0.9,3.6],48)], // DIAM medium tabrak sapi
  18: [C([-1.4,0.95,8.6],[0.4,1.15,3.6],48), C([0.6,0.95,8.6],[2.2,1.15,3.6],48)], // TRACK babat dari sisi kanan
  19: [C([-1.5,3.3,12.6],[1.7,0.9,1.8],50), C([-1.5,3.3,12.6],[-1.5,0.9,3.7],50)], // PAN wide satu-satunya: titik buta -> terbuka
  20: [C([6.0,10.5,17.5],[-1.4,0.4,2.5],47), C([6.0,10.5,17.5],[1.4,0.5,-3.5],47)], // AERIAL-PAN Solea 7 km (aerial 2/3)
  21: [C([-0.9,2.0,9.2],[0.1,0.9,3.7],48), C([-2.0,5.6,14.2],[0.3,0.5,1.2],48)], // CRANE grup kerja bareng -> progres kampung
  22: [C([-0.7,1.55,8.3],[0.6,0.8,3.65],46), C([-0.7,1.55,8.3],[0.6,0.8,3.65],46)], // DIAM close dua parang manual
  23: [C([-0.8,1.15,8.2],[0.55,0.55,3.7],46), C([-0.8,1.15,8.2],[0.8,1.5,3.5],46)], // TILT-UP ular bawah -> lebah
  24: [C([-0.2,2.25,10.3],[-1.6,0.9,3.8],49), C([-0.2,2.25,10.3],[1.6,0.9,3.4],49)], // PAN medium papasan lawan arah
  25: [C([-0.5,2.4,10.0],[0.0,0.9,3.6],48), C([-4.2,10.0,19.5],[0.4,0.5,-1.5],47)], // AERIAL-PULL penutup (aerial 3/3)
};
export const camAt = (id: number, f: number): Cam => {
  const { u } = beatLocal(f);
  const [a, b] = CAMS[id] ?? CAMS[1];
  // Gerak kamera persis jenisnya: diam = a==b, pan = pos tetap,
  // track = pos+look bergeser sama, push-in = jarak menyusut (reveal).
  return mix(full(a), full(b), glide(u));
};

// DOF kecil: tokoh tajam (koreksi Ep.31/32), aerial hampir nol.
const DOF_BEAT = [2,2,3,1,2,3,2,0,1,2, 2,1,1,2,3,1,2,2,1,0, 2,1,2,2,0]; // V4 tokoh tajam, aerial nol
export const dofAt = (f: number): { cInf: number; focus?: (f: number) => V3 } => {
  const b = beatAt(f);
  return { cInf: DOF_BEAT[b - 1] ?? 4 };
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
