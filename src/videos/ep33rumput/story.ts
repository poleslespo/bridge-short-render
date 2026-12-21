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
  "tikLebatB","tikLebat","tikLebat","tikLebat","tikSedang",
  "tikGot","tikLebat","tikGot","tikLebatB","tikLebat",
  "tikLebat","tikLebat","tikSedang","tikSedang","tikSedang",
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
  1: [C([-0.4,2.7,12.2],[0.55,0.85,2.4],50), C([-0.4,2.7,12.2],[0.55,0.85,2.4],50)], // DIAM hook babat
  2: [C([-1.1,2.8,13.0],[0.2,0.85,2.6],50), C([-0.2,2.5,11.2],[0.7,0.85,2.8],50)], // PUSH reveal kerja sendiri+motor sayur
  3: [C([-2.2,1.5,10.8],[-1.2,1.0,3.8],48), C([1.0,1.5,10.8],[2.0,1.0,3.8],48)], // TRACK motor sayur Seram
  4: [C([-0.4,2.7,12.4],[0.5,0.85,2.5],50), C([-0.4,2.7,12.4],[0.5,0.85,2.5],50)], // DIAM parang tak pernah diam
  5: [C([-2.6,2.8,12.6],[-1.4,0.9,3.2],50), C([-0.1,2.8,12.6],[0.9,0.9,3.0],50)], // TRACK motor berhenti di tikungan
  6: [C([-0.6,2.9,13.0],[-1.5,0.9,3.4],50), C([-0.6,2.9,13.0],[0.8,0.9,2.8],50)], // PAN pengendara -> Asan babat
  7: [C([-0.7,2.7,12.6],[-0.1,0.9,3.0],50), C([-0.7,2.7,12.6],[-0.1,0.9,3.0],50)], // DIAM tetangga bertanya
  8: [C([6.5,11.5,18.5],[-1.6,0.4,3.5],47), C([6.5,11.5,18.5],[1.2,0.5,-3.0],47)], // AERIAL-PAN jauh dari rumah
  9: [C([-0.5,2.7,12.2],[0.3,1.0,3.0],50), C([0.0,2.4,10.6],[0.65,1.05,3.1],50)], // PUSH reveal jawaban dendam
  10: [C([-2.4,2.8,12.6],[-1.2,0.9,3.0],50), C([-0.2,2.8,12.6],[0.9,0.9,2.8],50)], // TRACK babat menyusuri rumput liar
  11: [C([-1.0,2.5,12.2],[0.2,0.8,3.0],50), C([-1.0,2.5,12.2],[0.2,0.8,3.0],50)], // DIAM flashback terperosok parit
  12: [C([-0.7,2.9,13.0],[0.6,0.75,2.9],50), C([-0.1,2.5,11.0],[1.0,0.7,3.0],50)], // PUSH reveal parit tertutup semak
  13: [C([-0.6,3.0,12.6],[0.2,0.95,3.2],50), C([-0.6,3.0,12.6],[0.75,0.4,3.4],50)], // TILT-DOWN ke roda terperosok
  14: [C([1.4,2.8,12.6],[0.9,0.9,3.2],50), C([-0.6,2.8,12.6],[-0.6,0.9,3.2],50)], // TRACK motor kembaran
  15: [C([-0.6,2.9,13.0],[-0.1,0.85,3.0],50), C([-0.6,2.9,13.0],[-0.1,0.85,3.0],50)], // DIAM kembaran jatuh
  16: [C([-1.2,2.8,13.0],[0.6,0.85,2.8],50), C([-0.4,2.5,11.2],[1.15,0.85,2.9],50)], // PUSH reveal sapi di semak
  17: [C([-0.6,3.0,13.2],[-0.1,0.85,3.0],50), C([-0.6,3.0,13.2],[-0.1,0.85,3.0],50)], // DIAM tabrak sapi terjatuh
  18: [C([-2.3,2.8,12.6],[-1.1,0.9,3.0],50), C([-0.1,2.8,12.6],[0.95,0.9,2.8],50)], // TRACK babat musuh semak
  19: [C([-1.2,3.4,14.0],[1.6,0.9,1.6],50), C([-1.2,3.4,14.0],[-1.4,0.9,3.6],50)], // PAN tikungan tajam tertutup -> terbuka
  20: [C([6.5,11.5,18.5],[-1.4,0.4,2.5],47), C([6.5,11.5,18.5],[1.4,0.5,-3.5],47)], // AERIAL-PAN Solea 7 km
  21: [C([-1.0,2.8,12.6],[0.1,0.85,3.0],50), C([-2.2,6.5,15.5],[0.3,0.5,0.8],48)], // CRANE dua minggu kerja bareng
  22: [C([-0.4,2.6,12.0],[0.55,0.85,2.6],50), C([-0.4,2.6,12.0],[0.55,0.85,2.6],50)], // DIAM babat manual parang
  23: [C([-0.4,2.6,12.4],[0.35,0.8,3.0],50), C([-0.4,2.6,12.4],[0.6,1.9,2.8],50)], // TILT-UP ular bawah -> lebah naik
  24: [C([-0.4,3.6,14.2],[-1.7,0.85,3.2],50), C([-0.4,3.6,14.2],[1.7,0.85,2.2],50)], // PAN lawan arah terlihat papasan
  25: [C([-0.6,3.2,13.4],[0.0,0.85,2.6],49), C([-4.5,11.0,20.5],[0.4,0.5,-1.5],47)], // AERIAL-PULL titik buta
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
