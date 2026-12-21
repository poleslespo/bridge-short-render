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
  | "jalan" | "kampung" | "gang";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: SetName; tau: (t: number) => number };
// Semua siang: preset golden ep32 terlalu gelap (coklat/biru) utk flashback+penutup.
const LIGHTS_BEAT: Light[] = [
  "day","day","day","day","day","day","day","day","day","day",
  "day","day","day","day","day","day","day","day","day","day",
  "day","day","day","day","day",
];
const SETS_BEAT: SetName[] = [
  "tikLebat","tikLebatB","jalan","tikSedang","tikLebat",
  "tikLebatB","tikLebat","kampung","tikLebat","tikSedang",
  "tikGot","tikLebat","tikGot","tikLebatB","tikLebat",
  "tikLebat","tikLebat","tikSedang","tikSedang","kampung",
  "tikSedang","tikSedang","tikLebatB","tikBersih","tikBersih",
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
  // Jenis: diam,push,track,diam,track,pan,diam,aerial-pan,push,track,
  // diam,push,tilt-down,track,diam,push,diam,track,pan,aerial-pan,
  // crane,diam,tilt-up,pan,aerial-pull. Nol 2 beruntun sama.
  1: [C([0.25,1.5,9.7],[0.82,1.0,3.5],48), C([0.25,1.5,9.7],[0.82,1.0,3.5],48)], // DIAM hook babat
  2: [C([-0.5,1.65,11.2],[0.55,1.0,3.5],48), C([0.15,1.45,8.9],[0.85,0.98,3.5],48)], // PUSH reveal kerja sendiri+motor sayur
  3: [C([-2.2,1.5,10.8],[-1.2,1.0,3.8],48), C([1.0,1.5,10.8],[2.0,1.0,3.8],48)], // TRACK motor sayur Seram
  4: [C([0.2,1.5,10.2],[0.7,0.98,3.5],48), C([0.2,1.5,10.2],[0.7,0.98,3.5],48)], // DIAM parang tak pernah diam
  5: [C([-2.0,1.55,10.8],[-1.0,1.0,3.8],48), C([0.5,1.55,10.8],[1.35,1.0,3.8],48)], // TRACK motor berhenti di tikungan
  6: [C([-0.3,1.6,11.2],[-1.15,1.0,3.9],48), C([-0.3,1.6,11.2],[0.75,1.0,3.6],48)], // PAN pengendara -> Asan babat
  7: [C([-0.2,1.6,11.0],[0.1,1.02,3.7],48), C([-0.2,1.6,11.0],[0.1,1.02,3.7],48)], // DIAM tetangga bertanya
  8: [C([7.5,10.5,17.0],[-1.4,0.5,3.0],46), C([7.5,10.5,17.0],[0.9,0.6,-3.5],46)], // AERIAL-PAN jauh dari rumah
  9: [C([0.2,1.6,10.4],[0.6,1.15,3.5],48), C([0.55,1.45,8.1],[0.75,1.2,3.5],48)], // PUSH reveal jawaban dendam
  10: [C([-1.9,1.5,10.6],[-0.9,0.98,3.6],48), C([0.2,1.5,10.6],[1.2,0.98,3.6],48)], // TRACK babat menyusuri rumput liar
  11: [C([-0.6,1.35,10.2],[0.4,0.85,3.6],48), C([-0.6,1.35,10.2],[0.4,0.85,3.6],48)], // DIAM flashback terperosok parit
  12: [C([-0.2,1.7,11.4],[0.9,0.8,3.4],48), C([0.35,1.3,8.5],[1.15,0.72,3.4],48)], // PUSH reveal parit tertutup semak
  13: [C([0.0,1.75,10.8],[0.55,1.05,3.7],48), C([0.0,1.75,10.8],[0.95,0.42,3.9],48)], // TILT-DOWN ke roda terperosok
  14: [C([1.8,1.5,10.8],[1.2,1.0,3.8],48), C([0.4,1.5,10.8],[-0.2,1.0,3.8],48)], // TRACK motor kembaran
  15: [C([0.0,1.65,11.4],[0.1,0.95,3.7],48), C([0.0,1.65,11.4],[0.1,0.95,3.7],48)], // DIAM kembaran jatuh
  16: [C([-0.7,1.6,11.4],[0.9,0.95,3.3],48), C([0.1,1.35,8.8],[1.35,0.95,3.3],48)], // PUSH reveal sapi di semak
  17: [C([0.0,1.7,11.6],[0.2,0.95,3.6],48), C([0.0,1.7,11.6],[0.2,0.95,3.6],48)], // DIAM tabrak sapi terjatuh
  18: [C([-1.7,1.5,10.6],[-0.7,0.98,3.6],48), C([0.35,1.5,10.6],[1.3,0.98,3.6],48)], // TRACK babat musuh semak
  19: [C([-0.8,1.8,11.8],[1.5,1.0,2.6],48), C([-0.8,1.8,11.8],[-1.0,0.95,4.0],48)], // PAN tikungan tajam tertutup -> terbuka
  20: [C([7.5,10.5,17.0],[-1.2,0.5,2.0],46), C([7.5,10.5,17.0],[0.8,0.6,-4.0],46)], // AERIAL-PAN Solea 7 km
  21: [C([-0.6,1.6,11.0],[0.3,0.95,3.4],48), C([-1.6,5.4,13.8],[0.2,0.65,1.2],47)], // CRANE dua minggu kerja bareng
  22: [C([0.25,1.45,9.8],[0.82,0.95,3.5],48), C([0.25,1.45,9.8],[0.82,0.95,3.5],48)], // DIAM babat manual parang
  23: [C([0.2,1.4,10.6],[0.6,0.85,3.5],48), C([0.2,1.4,10.6],[0.7,1.95,3.2],48)], // TILT-UP ular bawah -> lebah naik
  24: [C([0.0,1.65,11.4],[-1.3,0.95,3.8],48), C([0.0,1.65,11.4],[1.3,0.95,3.8],48)], // PAN lawan arah terlihat papasan
  25: [C([0.6,2.2,12.4],[0.2,0.9,3.0],47), C([-3.5,9.5,19.5],[0.3,0.6,-1.0],46)], // AERIAL-PULL titik buta
};
export const camAt = (id: number, f: number): Cam => {
  const { u } = beatLocal(f);
  const [a, b] = CAMS[id] ?? CAMS[1];
  // Gerak kamera persis jenisnya: diam = a==b, pan = pos tetap,
  // track = pos+look bergeser sama, push-in = jarak menyusut (reveal).
  return mix(full(a), full(b), glide(u));
};

// DOF kecil: tokoh tajam (koreksi Ep.31/32), aerial hampir nol.
const DOF_BEAT = [4,4,4,1,4,4,4,4,4,4, 4,4,4,4,4,4,3,4,2,3, 4,4,4,4,1];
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
