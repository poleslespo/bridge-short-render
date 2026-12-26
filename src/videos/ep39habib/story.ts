// Ep.39 Pak Habib Bantul — 33 beat = 33 baris narasi 1:1.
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
export type SetName = "gang" | "malioboro" | "makam" | "emperan" | "shalat" | "rumah" | "masjid" | "ruang" | "kali" | "panti" | "ruangPanti";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: SetName; tau: (t: number) => number };
const LIGHTS_BEAT: Light[] = ["night","day","golden","day","day","night","day","day","night","day","night","day","day","day","golden","day","day","day","day","day","day","day","day","day","day","golden","night","golden","golden","day","day","night","golden"];
const SETS_BEAT: SetName[] = ["ruang","gang","makam","malioboro","malioboro","emperan","rumah","rumah","emperan","kali","emperan","shalat","shalat","masjid","makam","makam","gang","gang","panti","ruangPanti","ruangPanti","panti","panti","panti","gang","malioboro","gang","makam","emperan","panti","ruangPanti","ruang","makam"];
export const SHOTS: ShotDef[] = SETS_BEAT.map((set, i) => ({ id: i + 1, a: 0, b: TOTAL, light: LIGHTS_BEAT[i], set, tau: (t: number) => t }));
export const visualAt = (f: number): number => VISUAL_ID[beatAt(f) - 1];
export const FLASH_AT = 99999;
export const shotAt = (f: number) => SHOTS[visualAt(f) - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => [{ id: visualAt(f), alpha: 1 }];
export type Cam = { pos: V3; look: V3; fov: number; roll: number };
type Shot = Partial<Cam> & { pos: V3; look: V3 };
const mix = (a: Cam, b: Cam, k: number): Cam => ({ pos: a.pos.map((v, i) => v + (b.pos[i] - v) * k) as V3, look: a.look.map((v, i) => v + (b.look[i] - v) * k) as V3, fov: a.fov + (b.fov - a.fov) * k, roll: a.roll + (b.roll - a.roll) * k });
const full = (c: Shot): Cam => ({ fov: 47, roll: 0, ...c });
type CamDef = [Shot, Shot];
const C = (pos: V3, look: V3, fov = 47, roll = 0): Shot => ({ pos, look, fov, roll });
// v2: kamera mayoritas DIAM (aksi yang bergerak), skala bervariasi;
// push-in kecil hanya reveal beat 1/12/22/28. CU 9, hero wide 3.
const CAMS: Record<number, CamDef> = {
  1: [C([0,1.3,8.6],[0,1.05,4.0],50), C([0,1.26,8.0],[0,1.03,4.0],50)],
  2: [C([0,1.42,10.10],[0,1.05,3.9],50), C([0,1.42,10.10],[0,1.05,3.9],50)],
  3: [C([0,1.7,11.4],[0,1.15,3.8],52), C([0,1.7,11.4],[0,1.15,3.8],52)],
  4: [C([0,1.28,9.75],[0,1.05,3.9],50), C([0,1.28,9.75],[0,1.05,3.9],50)],
  5: [C([0,1.35,10.10],[0,1.05,3.9],50), C([0,1.35,10.10],[0,1.05,3.9],50)],
  6: [C([0,1.3,8.6],[0,1.05,4.0],50), C([0,1.3,8.6],[0,1.05,4.0],50)],
  7: [C([0,1.49,9.75],[0,1.05,3.9],50), C([0,1.49,9.75],[0,1.05,3.9],50)],
  8: [C([0,1.28,10.10],[0,1.05,3.9],50), C([0,1.28,10.10],[0,1.05,3.9],50)],
  9: [C([0,1.35,9.40],[0,1.05,3.9],50), C([0,1.35,9.40],[0,1.05,3.9],50)],
  10: [C([0,1.42,9.75],[0,1.05,3.9],50), C([0,1.42,9.75],[0,1.05,3.9],50)],
  11: [C([0,1.49,10.10],[0,1.05,3.9],50), C([0,1.49,10.10],[0,1.05,3.9],50)],
  12: [C([0,1.3,8.6],[0,1.05,4.0],50), C([0,1.26,8.0],[0,1.03,4.0],50)],
  13: [C([0,1.3,8.6],[0,1.05,4.0],50), C([0,1.3,8.6],[0,1.05,4.0],50)],
  14: [C([0,1.42,10.10],[0,1.05,3.9],50), C([0,1.42,10.10],[0,1.05,3.9],50)],
  15: [C([0,1.49,9.40],[0,1.05,3.9],50), C([0,1.49,9.40],[0,1.05,3.9],50)],
  16: [C([0,1.3,8.6],[0,1.05,4.0],50), C([0,1.3,8.6],[0,1.05,4.0],50)],
  17: [C([0,1.35,10.10],[0,1.05,3.9],50), C([0,1.35,10.10],[0,1.05,3.9],50)],
  18: [C([0,1.42,9.40],[0,1.05,3.9],50), C([0,1.42,9.40],[0,1.05,3.9],50)],
  19: [C([0,1.49,9.75],[0,1.05,3.9],50), C([0,1.49,9.75],[0,1.05,3.9],50)],
  20: [C([0,1.28,10.10],[0,1.05,3.9],50), C([0,1.28,10.10],[0,1.05,3.9],50)],
  21: [C([0,1.3,8.6],[0,1.05,4.0],50), C([0,1.3,8.6],[0,1.05,4.0],50)],
  22: [C([0,1.3,8.6],[0,1.05,4.0],50), C([0,1.26,8.0],[0,1.03,4.0],50)],
  23: [C([0,1.49,10.10],[0,1.05,3.9],50), C([0,1.49,10.10],[0,1.05,3.9],50)],
  24: [C([0,1.7,11.4],[0,1.15,3.8],52), C([0,1.7,11.4],[0,1.15,3.8],52)],
  25: [C([0,1.35,9.75],[0,1.05,3.9],50), C([0,1.35,9.75],[0,1.05,3.9],50)],
  26: [C([0,1.42,10.10],[0,1.05,3.9],50), C([0,1.42,10.10],[0,1.05,3.9],50)],
  27: [C([0,1.49,9.40],[0,1.05,3.9],50), C([0,1.49,9.40],[0,1.05,3.9],50)],
  28: [C([0,1.3,8.6],[0,1.05,4.0],50), C([0,1.26,8.0],[0,1.03,4.0],50)],
  29: [C([0,1.3,8.6],[0,1.05,4.0],50), C([0,1.3,8.6],[0,1.05,4.0],50)],
  30: [C([0,1.42,9.40],[0,1.05,3.9],50), C([0,1.42,9.40],[0,1.05,3.9],50)],
  31: [C([0,1.49,9.75],[0,1.05,3.9],50), C([0,1.49,9.75],[0,1.05,3.9],50)],
  32: [C([0,1.28,10.10],[0,1.05,3.9],50), C([0,1.28,10.10],[0,1.05,3.9],50)],
  33: [C([0,1.45,10.0],[0,1.1,3.9],51), C([0,1.45,10.0],[0,1.1,3.9],51)],
};
export const camAt = (id: number, f: number): Cam => {
  const { u } = beatLocal(f);
  const [a, b] = CAMS[id] ?? CAMS[1];
  const c = mix(full(a), full(b), glide(u));
  const cl = (v: number, m: number) => Math.max(-m, Math.min(m, v));
  const side = id % 2 === 1 ? -1 : 1;
  const distZ = Math.max(3.5, c.pos[2] - c.look[2]);
  let off = cl(distZ * 0.36, 2.45);
  if (off < 1.6) off = 1.6;
  if (id === 27 || id === 33 || id === 26) off = Math.min(off, 2.3);
  const posX = c.look[0] * 0.85 + side * off + (c.pos[0] - c.look[0]) * 0.45;
  const closer = (id === 26 || id === 27 || id === 33) ? 0.94 : 0.84;
  c.pos = [cl(posX, 3.6), c.pos[1] + 0.1, c.look[2] + (c.pos[2] - c.look[2]) * closer];
  c.look = [cl(c.look[0], 0.45), c.look[1] - 0.04, c.look[2]];
  return c;
};
const DOF_BEAT = [2,2,1,2,1,2,1,2,1,1,2,2,2,1,2,2,1,2,1,2,1,2,1,2,1,0,0,2,0,1,1,2,0];
export const dofAt = (f: number): { cInf: number; focus?: (f: number) => V3 } => ({ cInf: DOF_BEAT[visualAt(f) - 1] ?? 2 });
export const CAPTIONS = LINES.map((line, i) => ({ a: BEAT_START[i], b: BEAT_START[i] + BEAT_FRAMES[i], words: line.split(" ") }));
export const captionAt = (f: number) => {
  const c = CAPTIONS[beatAt(f) - 1];
  const weights = c.words.map((w) => w.length + 2);
  const total = weights.reduce((s, w) => s + w, 0);
  let acc = c.a;
  const spans = c.words.map((w, i) => { const dur = ((c.b - c.a) * weights[i]) / total; const s = { w, a: acc, b: acc + dur }; acc += dur; return s; });
  const idx = spans.findIndex((s) => f >= s.a && f < s.b);
  return { spans, active: idx < 0 ? spans.length - 1 : idx };
};
