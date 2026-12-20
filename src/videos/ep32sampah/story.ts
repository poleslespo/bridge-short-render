// Ep.31 Cuci Negeri Naku, Ambon — 25 beat 1:1 baris naskah.
// TANPA label atas/tulisan in-scene (aturan Ep.26): caption karaoke bawah saja.
// View variatif tiap beat: aerial kampung pesisir / close tifa-sirih-batu /
// low jalan / medium rumah soa / wide baileo / gereja & pelabuhan malam.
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
export type SetName = "kampung"|"baileo"|"rumahsoa"|"parigi"|"jalan"|"gereja"|"pelabuhan"|"dapur"|"gang"|"pos"|"teras"|"arisan"|"halaman"|"gudang"|"admin"|"pengepul"|"simpan"|"loket"|"kantor"|"taman"|"gudang2"|"teras2"|"loket2";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: SetName; tau: (t: number) => number };
// v3 anti-monoton: cahaya berganti (flashback/pagi/interior hangat/senja),
// set tidak beruntun sama.
const LIGHTS_BEAT: Light[] = [
  "day","day","day","day","day","day","day","day","day","day",
  "day","day","day","day","day","day","day","day","day","day",
  "day","day","day","golden","day",
];
const SETS_BEAT: SetName[] = [
  "dapur","gang","pos","kampung","teras",
  "arisan","halaman","gudang","jalan","pos",
  "admin","pengepul","simpan","baileo","loket",
  "kantor","admin","kampung","taman","gudang2",
  "loket","teras2","loket2","jalan","kampung",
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
const full = (c: Shot): Cam => ({ fov: 44, roll: 0, ...c });

// Geografi set (kamera di +z menatap -z):
// jalan: aspal tengah x -2,2..2,2 z 14..-18, selokan x=2,55, rumah x=+-6,8,
//   baileo jauh z=-16, bukit+laut latar. Aktor kerja di x -2..2, z 1..5.
// kampung: jalan tengah, rumah dua sisi naik lereng, baileo tengah-belakang
//   z=-9, gereja kanan-belakang, bukit hijau + teluk latar.
// baileo: panggung y0,55 z -7..-2, tiang+atap sirap curam, halaman z -1..8,
//   deret batu teung z=0,6 x -2,6..2,6 (beat 15 close di batu tengah).
// rumahsoa: lantai panggung y0,35, dinding belakang z=-3,2, tikar tengah
//   z=0,4, atap overhang y3,4, tiang teras x=+-3,2 z=2,4.
// parigi: sumur batu pusat (0,0,0) r1,15 tinggi 0,95, tiang+palang y2,5,
//   timba tali di tengah; pohon kelapa + rumah latar.
// gereja: badan z=-6, menara lonceng kiri x=-3,4 (lonceng y4,6), pohon
//   Natal kanan x=3,6, halaman depan.
// pelabuhan: dermaga z 2..8, laut z<-2, kapal besar z=-17, lampu dermaga.
type CamDef = [Shot, Shot, "reframe" | "pan"];
const C = (pos: V3, look: V3, fov = 47, roll = 0): Shot => ({ pos, look, fov, roll });
const CAMS: Record<number, CamDef> = {
  // v3 ROMBAK anti-monoton (user: shot kurang variatif). Tiap beat beda
  // skala/sudut/gerak: close rendah, tracking samping, top-down, aerial
  // berlawanan, over-shoulder, wide rendah. Aktor utuh: look di centroid
  // aktor, jarak aman, gerak besar tapi kedua ujung framing aman.
  1: [C([-2.6,1.35,8.6],[-0.1,1.1,3.2],50,0.02), C([2.2,1.55,8.8],[0.1,1.08,3.2],50,-0.01), "pan"], // dapur: geser menyamping counter
  2: [C([-4.2,1.5,12.3],[-0.1,1.02,3.85],48,-0.02), C([3.4,1.8,12.5],[0.3,1.0,3.8],48,0.02), "pan"], // tracking samping ikut jalan
  3: [C([-2.55,1.12,10.5],[0.08,0.98,3.3],50,-0.02), C([-1.8,1.62,9.9],[0.18,0.95,3.3],50,0.01), "pan"], // close timbangan miring naik
  4: [C([8.6,12.2,19.5],[0.0,0.55,-1.2],46,0.025), C([6.8,10.6,18.0],[0.0,0.65,-0.8],46,-0.01), "pan"], // aerial diagonal kanan
  5: [C([-3.4,1.5,7.6],[0.1,1.15,0.8],50,0.02), C([2.8,1.7,7.9],[0.15,1.12,0.8],50,-0.01), "pan"], // teras rumah 2019
  6: [C([-3.2,2.6,8.2],[0.0,0.75,0.8],50,-0.02), C([3.0,2.9,8.5],[0.05,0.78,0.8],50,0.02), "pan"], // ruang arisan sofa/TV
  7: [C([-3.15,0.74,11.3],[-0.05,1.08,3.7],49,-0.025), C([-2.3,1.08,10.6],[0.05,1.05,3.7],49,0.01), "pan"], // low angle jalan
  8: [C([3.4,2.7,8.4],[0.0,0.8,0.7],50,0.02), C([-3.2,2.4,8.7],[0.0,0.82,0.7],50,-0.015), "pan"], // gudang pilah rak besi
  9: [C([-5.6,2.7,14.6],[-0.1,1.02,3.5],47,-0.02), C([4.6,2.15,14.1],[0.15,1.0,3.45],47,0.02), "pan"], // wide pagi tracking rombongan
  10: [C([4.3,1.35,9.1],[0.05,1.02,3.65],49,0.02), C([3.35,1.72,8.6],[0.0,1.0,3.65],49,-0.01), "pan"], // antrian dari samping kanan
  11: [C([-1.85,2.25,7.7],[0.35,0.92,3.35],52,-0.02), C([-1.35,2.0,7.25],[0.4,0.92,3.35],52,0.01), "pan"], // over-shoulder buku close
  12: [C([-3.7,1.6,12.5],[-0.3,1.02,3.5],48,-0.02), C([-2.9,2.1,11.9],[-0.2,1.0,3.5],48,0.015), "pan"], // pikap samping kiri
  13: [C([-3.0,1.6,7.4],[0.1,1.1,0.7],50,0.02), C([2.9,1.85,7.7],[0.1,1.08,0.7],50,-0.01), "pan"], // ruang simpan brankas
  14: [C([-0.5,3.95,11.1],[0.05,0.88,0.85],49,-0.02), C([0.8,3.45,10.5],[0.05,0.9,0.85],49,0.02), "pan"], // high pilihan tunai/emas
  15: [C([2.25,0.82,9.5],[0.0,1.12,3.62],50,0.025), C([1.55,1.15,8.9],[0.05,1.1,3.62],50,-0.01), "pan"], // close rendah serah emas
  16: [C([-3.5,1.5,8.9],[-0.05,1.06,3.58],50,-0.02), C([-2.75,1.85,8.4],[0.0,1.05,3.58],50,0.01), "pan"], // jabat tangan samping
  17: [C([3.5,1.9,9.2],[0.0,1.15,3.4],50,0.02), C([-3.3,2.15,9.5],[0.0,1.12,3.4],50,-0.015), "pan"], // admin papan grafik
  18: [C([-9.2,11.2,20.2],[0.0,0.6,1.4],46,-0.025), C([-7.4,9.8,18.8],[0.05,0.7,1.6],46,0.01), "pan"], // aerial kiri berlawanan B4
  19: [C([-0.75,0.68,15.1],[0.0,1.18,3.85],48,-0.015), C([1.15,0.98,14.4],[0.05,1.15,3.85],48,0.02), "pan"], // wide rendah kelompok
  20: [C([5.6,6.6,15.2],[-0.45,0.72,2.9],47,0.02), C([4.5,5.7,14.4],[-0.35,0.78,3.0],47,-0.01), "pan"], // high tumpukan karung+pikap
  21: [C([-2.75,1.04,10.1],[0.3,1.08,3.65],50,-0.025), C([-2.05,1.4,9.6],[0.32,1.05,3.65],50,0.01), "pan"], // close emas kiri rendah
  22: [C([-3.1,1.45,7.5],[0.15,1.15,0.85],50,0.02), C([3.0,1.7,7.8],[0.15,1.12,0.85],50,-0.01), "pan"], // teras rumah warga
  23: [C([3.2,1.7,7.6],[0.25,1.1,0.9],50,-0.02), C([-3.0,1.95,7.9],[0.25,1.08,0.9],50,0.01), "pan"], // loket gadai poster sekolah
  24: [C([3.9,0.82,10.7],[0.35,1.08,3.88],49,0.02), C([3.0,1.15,10.1],[0.4,1.06,3.88],49,-0.015), "pan"], // golden rendah keluarga
  25: [C([1.7,2.2,13.2],[0.0,0.95,3.6],47,-0.01), C([-2.6,8.6,20.6],[-0.05,0.75,2.2],47,0.02), "pan"], // pull-back naik aerial
};
export const camAt = (id: number, f: number): Cam => {
  const { u } = beatLocal(f);
  const [a, b] = CAMS[id] ?? CAMS[1];
  const base = mix(full(a), full(b), glide(u));
  // v4: jarak kamera ke titik lihat KONSTAN sepanjang beat (cut antar set,
  // gerak menyamping/melengkung saja) — nol zoom in/out.
  const d0 = Math.hypot(a.pos[0]-a.look[0], a.pos[1]-a.look[1], a.pos[2]-a.look[2]);
  const dx = base.pos[0]-base.look[0], dy = base.pos[1]-base.look[1], dz = base.pos[2]-base.look[2];
  const d = Math.hypot(dx, dy, dz) || 1;
  return { ...base, pos: [base.look[0]+dx/d*d0, base.look[1]+dy/d*d0, base.look[2]+dz/d*d0] as V3 };
};

const DOF_BEAT = [5,4,5,2,4,5,4,5,4,5, 5,4,5,5,5,5,5,2,4,2, 5,5,5,4,2];
export const dofAt = (f: number): { cInf: number; focus?: (f: number) => V3 } => {
  const b = beatAt(f);
  // beat 23 kapal: fokus TEPAT di tokoh dermaga, DOF kecil — tokoh tajam
  if (b === 1) return { cInf: DOF_BEAT[0], focus: () => [-0.6, 1.15, 3.4] };
  return { cInf: DOF_BEAT[b - 1] ?? 10 };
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
