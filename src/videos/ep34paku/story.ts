// Ep.34 Penyapu Ranjau Paku Jakarta (Pak Rohman) — 25 beat 1:1 naskah.
// Jalan raya kota LEBAR LURUS (Daan Mogot) melintang frame (sumbu X):
// aspal multi-lajur z -4,5..5,5, median+jalur lawan di belakang, ruko/
// gedung Jakarta z~-8, trotoar depan. BUKAN jalan kampung/tikungan.
// Motor jalan lurus searah jalan = TEGAK lean 0 (skill Ep.33).
// Kamera+aksi sesuai cerita: diam saat menyisir/dialog, track perjalanan,
// push reveal magnet/wajah, pan reveal tambal/pengendara, aerial hanya
// 18/25, wide hero jalan hanya 18/25. Variasi Ep.33 v4: CU/ECU >=8,
// POV >=3 (5,12,20), lokasi >=8, cahaya pagi/siang/sore/malam.
// Caption karaoke BAWAH saja, nol label atas.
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
export type SetName = "daan" | "daanB" | "trotoar" | "parkir" | "sepeda" | "perempatan"
  | "halte" | "tambal" | "basecamp" | "flyover" | "terasMalam" | "gudang" | "gudangB";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: SetName; tau: (t: number) => number };
// pagi golden (4,6,11) / siang day / sore golden (19,25) / malam night (21)
const LIGHTS_BEAT: Light[] = [
  "day","day","day","golden","day","golden","day","day","day","day",
  "golden","day","day","day","day","day","day","day","golden","day",
  "night","day","day","day","golden",
];
const SETS_BEAT: SetName[] = [
  "daan",       //1 CU hook magnet kulkas di aspal jalan raya
  "trotoar",    //2 medium trotoar, kerja sendiri
  "parkir",     //3 parkiran kantor + mobil sopir
  "sepeda",     //4 golden sepeda pulang menyusuri jalan raya
  "daanB",      //5 POV rendah ratusan paku di aspal
  "perempatan", //6 pagi perempatan, paku muncul lagi
  "daan",       //7 CU pungut tangan satu-satu
  "trotoar",    //8 ECU magnet kulkas diikat kawat
  "daanB",      //9 ECU paku nempel berurutan
  "halte",      //10 halte Kopaja, serah magnet besar
  "daan",       //11 golden rutinitas sepulang kerja
  "daanB",      //12 POV pengendara bertanya
  "perempatan", //13 CU paku ditebar bukan sampah
  "tambal",     //14 ban bocor depan deretan tambal
  "tambal",     //15 pan deretan tambal, oknum bayangan jauh
  "basecamp",   //16 grup berkumpul mendirikan komunitas
  "basecamp",   //17 CU spanduk simbol magnet + grup
  "daan",       //18 aerial jalan raya lurus, grup menyisir
  "flyover",    //19 sore kolong flyover, relawan dimusuhi
  "daanB",      //20 CU wajah diteriaki, motor ancaman lewat
  "terasMalam", //21 malam teras, SMS teror + lampu motor
  "daan",       //22 track rendah magnet besar menyusuri
  "gudang",     //23 timbangan ember paku
  "gudangB",    //24 crane tumpukan karung/ember tonase
  "daan",       //25 wide golden penutup jalan bersih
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
type CamDef = [Shot, Shot];
const C = (pos: V3, look: V3, fov = 47, roll = 0): Shot => ({ pos, look, fov, roll });
// Gerak per beat (nol 2 beruntun sama): 1 diam-CU, 2 push, 3 track,
// 4 track-sepeda, 5 tilt-down POV, 6 pan, 7 diam-CU, 8 push-ECU,
// 9 diam-ECU, 10 diam-medium, 11 track, 12 pan-POV, 13 push-CU,
// 14 diam, 15 pan, 16 crane, 17 push, 18 aerial-track, 19 diam,
// 20 diam-CU POV, 21 push-CU malam, 22 track-rendah, 23 diam,
// 24 crane, 25 aerial-pull.
const CAMS: Record<number, CamDef> = {
  1: [C([-1.1,1.35,8.3],[0.45,0.72,3.4],46), C([-1.1,1.35,8.3],[0.45,0.72,3.4],46)],
  2: [C([-2.3,2.0,9.7],[0.2,0.95,3.6],48), C([-1.7,1.85,8.8],[0.45,0.92,3.55],48)],
  3: [C([-2.5,1.7,9.0],[-1.4,1.0,3.8],48), C([0.9,1.7,9.0],[1.7,1.0,3.8],48)],
  4: [C([-2.6,1.6,9.2],[-1.5,0.95,3.9],48), C([1.2,1.6,9.2],[2.2,0.95,3.9],48)],
  5: [C([-0.5,1.9,8.6],[-0.35,0.95,3.8],48), C([-0.5,1.55,8.4],[-0.2,0.25,4.15],48)],
  6: [C([-0.3,2.25,10.2],[-1.9,0.8,3.4],49), C([-0.3,2.25,10.2],[0.75,0.7,3.6],49)],
  7: [C([-1.25,1.25,8.2],[0.35,0.62,3.6],46), C([-1.25,1.25,8.2],[0.35,0.62,3.6],46)],
  8: [C([-0.9,1.5,8.6],[0.3,0.85,3.55],46), C([-0.55,1.35,7.9],[0.55,0.7,3.55],46)],
  9: [C([-1.0,1.15,8.0],[0.4,0.55,3.6],45), C([-1.0,1.15,8.0],[0.4,0.55,3.6],45)],
  10: [C([-0.2,2.0,9.8],[0.1,1.0,3.7],48), C([-0.2,2.0,9.8],[0.1,1.0,3.7],48)],
  11: [C([-2.4,1.8,9.4],[-1.2,0.9,3.6],48), C([0.8,1.8,9.4],[1.9,0.9,3.6],48)],
  12: [C([-2.7,1.65,8.6],[-1.9,0.95,4.2],47), C([-2.7,1.65,8.6],[0.7,0.9,3.55],47)],
  13: [C([-0.25,1.45,9.3],[0.35,0.7,3.8],49), C([-0.1,1.3,8.7],[0.5,0.5,3.9],49)],
  14: [C([-0.3,2.1,10.0],[0.1,0.85,3.7],48), C([-0.3,2.1,10.0],[0.1,0.85,3.7],48)],
  15: [C([0.0,2.2,10.2],[-1.55,0.95,3.3],49), C([0.0,2.2,10.2],[1.35,0.95,3.3],49)],
  16: [C([-0.6,1.9,9.4],[0.0,0.95,3.7],48), C([-1.2,3.5,11.6],[0.15,0.7,2.9],48)],
  17: [C([-1.4,1.8,9.2],[0.0,1.05,3.6],47), C([-0.9,1.7,8.4],[0.35,1.0,3.6],47)],
  18: [C([-3.9,6.7,13.2],[-1.5,0.3,2.3],48), C([1.5,6.7,13.2],[2.3,0.3,2.3],48)],
  19: [C([-0.4,2.15,10.1],[0.1,0.9,3.65],48), C([-0.4,2.15,10.1],[0.1,0.9,3.65],48)],
  20: [C([-0.7,1.7,8.2],[0.35,1.05,3.6],46), C([-0.7,1.7,8.2],[0.35,1.05,3.6],46)],
  21: [C([-0.9,1.65,8.6],[0.25,1.0,3.7],46), C([-0.55,1.55,8.0],[0.5,0.95,3.7],46)],
  22: [C([-2.2,1.05,8.8],[-0.9,0.55,3.7],47), C([0.9,1.05,8.8],[2.1,0.55,3.7],47)],
  23: [C([0.15,1.9,9.8],[0.35,0.9,3.7],48), C([0.15,1.9,9.8],[0.35,0.9,3.7],48)],
  24: [C([-0.6,1.9,9.4],[0.0,0.9,3.6],48), C([-1.3,3.9,11.9],[0.15,0.6,2.7],48)],
  25: [C([-0.5,2.4,10.4],[0.0,0.9,3.5],48), C([-3.4,7.0,15.6],[0.25,0.4,1.9],47)],
};
export const camAt = (id: number, f: number): Cam => {
  const { u } = beatLocal(f);
  const [a, b] = CAMS[id] ?? CAMS[1];
  return mix(full(a), full(b), glide(u));
};

// DOF kecil: tokoh tajam, aerial nol.
const DOF_BEAT = [1,2,2,2,1,2,1,1,1,2, 2,2,1,2,2,2,1,0,2,1, 1,1,2,2,0];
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
