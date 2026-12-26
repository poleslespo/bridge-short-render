// Ep.40 Tukang Cukur Perlintasan Banyuwangi — 33 beat = 33 baris 1:1.
// Peta kamera+aksi: track hanya saat tokoh berpindah (1,9,22,23,27),
// push-in reveal (3,14,29), pan membuka rel (4,18), diam saat aksi
// sendiri bergerak (cukur, tahan, serah). Tidak ada gerak sama berurutan.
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
export type SetName = "cukurIn" | "rel" | "relSirene" | "relPalang" | "toko" | "panti" | "graha" | "rumah" | "dinas";
const LIGHTS_BEAT: Light[] = ["day","day","day","day","golden","golden","golden","day","day","day","day","day","day","day","day","day","day","day","golden","day","day","day","day","day","golden","day","golden","day","day","day","golden","day","day"];
const SETS_BEAT: SetName[] = ["cukurIn","cukurIn","rel","rel","cukurIn","rel","rel","cukurIn","rel","rel","rel","relSirene","cukurIn","toko","relSirene","relSirene","relSirene","relPalang","relPalang","cukurIn","panti","panti","graha","cukurIn","rumah","panti","rumah","panti","dinas","dinas","relSirene","panti","rel"];
export type ShotDef = { id: number; a: number; b: number; light: Light; set: SetName; tau: (t: number) => number };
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
// diam = pos sama persis; track = pos+look geser sejajar; push = z mengecil
const CAMS: Record<number, CamDef> = {
  1: [C([-1.4,1.3,9.4],[-0.65,1.05,3.9],50), C([0.9,1.3,9.4],[0.5,1.05,3.9],50)],
  2: [C([-0.55,1.3,8.2],[-0.05,1.05,3.9],49), C([-0.55,1.3,8.2],[-0.05,1.05,3.9],49)],
  3: [C([0.6,1.42,11.2],[0,1.08,3.6],51), C([0.45,1.32,11.2],[0,1.05,3.7],50)],
  4: [C([0,1.5,10.6],[-0.7,1.0,3.7],51), C([0,1.5,10.6],[-0.7,1.0,3.7],51), ],
  5: [C([0.65,1.3,8.2],[0.05,1.05,3.9],49), C([0.65,1.3,8.2],[0.05,1.05,3.9],49)],
  6: [C([-0.6,1.32,9.5],[-0.05,1.08,3.9],49), C([-0.38,1.25,8.6],[0,1.04,3.9],49)],
  7: [C([0.2,1.4,10.4],[0,1.05,3.6],51), C([0.2,1.4,10.4],[0,1.05,3.6],51)],
  8: [C([-1.45,1.3,9.4],[-0.65,1.05,3.9],50), C([0.9,1.3,9.4],[0.5,1.05,3.9],50)],
  9: [C([0.95,1.32,9.5],[0.55,1.06,3.85],50), C([-1.45,1.32,9.5],[-0.65,1.06,3.85],50)],
  10: [C([-0.55,1.32,9.6],[0,1.05,3.85],50), C([-0.55,1.32,9.6],[0,1.05,3.85],50)],
  11: [C([0.6,1.3,9.3],[0,1.08,3.9],49), C([0.4,1.23,8.5],[0,1.04,3.9],49)],
  12: [C([0,1.42,10.2],[-0.65,1.02,3.75],51), C([0,1.42,10.2],[-0.65,1.02,3.75],51), ],
  13: [C([-0.55,1.32,8.3],[0,0.98,3.9],49), C([-0.55,1.32,8.3],[0,0.98,3.9],49)],
  14: [C([0.65,1.35,8.6],[0.05,1.1,3.8],50), C([0.45,1.27,7.8999999999999995],[0,1.05,3.9],49)],
  15: [C([-0.6,1.3,8.4],[0,1.05,3.9],49), C([-0.42,1.24,8.4],[0,1.03,3.9],48)],
  16: [C([0.55,1.35,9.8],[0,1.08,3.85],50), C([0.55,1.35,9.8],[0,1.08,3.85],50)],
  17: [C([-0.5,1.4,11.2],[0,1.12,3.5],51), C([-0.65,1.9,11.2],[0,1.2,3.3],52)],
  18: [C([0,1.42,10.4],[-0.7,1.05,3.7],51), C([0,1.42,10.4],[0.7,1.05,3.7],51)],
  19: [C([-1.4,1.3,9.5],[-0.6,1.06,3.85],50), C([0.9,1.3,9.5],[0.5,1.06,3.85],50)],
  20: [C([0.6,1.3,8.2],[0,1.06,3.9],49), C([0.6,1.3,8.2],[0,1.06,3.9],49)],
  21: [C([0,1.42,10.0],[-0.65,1.0,3.8],51), C([0,1.42,10.0],[-0.65,1.0,3.8],51), ],
  22: [C([-1.45,1.32,9.6],[-0.65,1.06,3.85],50), C([0.9,1.32,9.6],[0.5,1.06,3.85],50)],
  23: [C([0.95,1.32,9.6],[0.55,1.06,3.85],50), C([-1.45,1.32,9.6],[-0.65,1.06,3.85],50)],
  24: [C([-0.55,1.3,8.5],[0,1.0,3.9],49), C([-0.55,1.3,8.5],[0,1.0,3.9],49)],
  25: [C([0.6,1.32,8.2],[0,1.08,3.9],49), C([0.42,1.25,8.2],[0,1.04,3.9],49)],
  26: [C([-0.6,1.3,8.6],[-0.05,1.05,3.9],49), C([-0.6,1.3,8.6],[-0.05,1.05,3.9],49)],
  27: [C([0.95,1.3,9.5],[0.55,1.05,3.85],50), C([0.95,1.3,9.5],[0.55,1.05,3.85],50), ],
  28: [C([0,1.4,10.0],[-0.65,1.02,3.8],51), C([0,1.4,10.0],[-0.65,1.02,3.8],51), ],
  29: [C([-0.55,1.35,9.1],[0,1.12,3.7],50), C([-0.4,1.27,8.6],[0,1.06,3.9],49)],
  30: [C([0.6,1.3,9.3],[0,1.06,3.9],49), C([0.6,1.3,9.3],[0,1.06,3.9],49)],
  31: [C([-0.55,1.35,9.8],[0,1.08,3.85],50), C([-0.55,1.35,9.8],[0,1.08,3.85],50)],
  32: [C([0.6,1.3,8.2],[0,1.05,3.9],49), C([0.6,1.3,8.2],[0,1.05,3.9],49)],
  33: [C([-0.4,1.45,11.0],[0,1.15,3.5],51), C([-0.6,1.95,11.0],[0,1.22,3.3],52)],
};
export const camAt = (id: number, f: number): Cam => {
  const { u } = beatLocal(f);
  const [a, b] = CAMS[id] ?? CAMS[1];
  const c = mix(full(a), full(b), glide(Math.max(0, Math.min(1, (u - 0.1) / 0.72))));
  const cl = (v: number, m: number) => Math.max(-m, Math.min(m, v));
  const side = id % 2 === 1 ? -1 : 1;
  const distZ = Math.max(3.5, c.pos[2] - c.look[2]);
  let off = cl(distZ * 0.36, 2.45);
  if (off < 1.6) off = 1.6;
  if (id === 17 || id === 33 || id === 3) off = Math.min(off, 2.3);
  const posX = c.look[0] * 0.85 + side * off + (c.pos[0] - c.look[0]) * 0.45;
  const closer = (id === 17 || id === 33 || id === 3) ? 0.94 : 0.84;
  c.pos = [cl(posX, 3.6), c.pos[1] + 0.1, c.look[2] + (c.pos[2] - c.look[2]) * closer];
  c.look = [cl(c.look[0], 0.45), c.look[1] - 0.04, c.look[2]];
  return c;
};
const DOF_BEAT = [1,1,0,0,1,1,0,1,0,1,1,0,1,1,1,1,0,0,0,1,0,0,0,1,1,1,0,0,1,1,0,1,0];
export const dofAt = (f: number): { cInf: number; focus?: (f: number) => V3 } => ({ cInf: DOF_BEAT[visualAt(f) - 1] ?? 1 });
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
