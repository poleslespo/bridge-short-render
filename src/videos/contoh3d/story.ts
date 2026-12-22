// Ep.35 Perang Topat Lingsar — 25 beat 1:1 naskah.
// Set persis kompleks Pura Lingsar: Pura Gaduh (meru bertingkat, candi
// bentar, sesaji) + Kemaliq (bale beratap ijuk, kolam mata air) satu
// kompleks, dapur anyam, gerbang arak kerbau, taman lempar, sawah.
// Kamera+aksi sesuai cerita: diam saat anyam/lempar/pungut/doa, track
// hanya arak kerbau + tebar sawah, pan/push hanya reveal.
// Gate: hero wide kompleks maks 3 (3,4,24), CU/ECU 1,7,11,12,18,20,21,23
// (8), lokasi 11 set, cahaya pagi golden/day/flashback golden/sore golden.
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
export type SetName = "taman" | "tamanB" | "kompleks" | "pura" | "kemaliq" | "mataair"
  | "flashback" | "dapur" | "gerbang" | "sawah" | "kebun";
export type ShotDef = { id: number; a: number; b: number; light: Light; set: SetName; tau: (t: number) => number };
const LIGHTS_BEAT: Light[] = [
  "day","day","day","day","day","day","day","golden","golden","golden",
  "day","day","golden","day","day","day","day","day","day","day",
  "day","day","day","golden","golden",
];
const SETS_BEAT: SetName[] = [
  "taman",    //1 CU hook lempar ketupat dua kubu tertawa
  "tamanB",   //2 medium salaman/tertawa, tanpa dendam
  "kompleks", //3 pan reveal dua bangunan suci satu kompleks
  "kompleks", //4 crane dua tempat ibadah sekaligus
  "pura",     //5 Pura Gaduh umat Hindu sesaji
  "kemaliq",  //6 Kemaliq Muslim Sasak
  "mataair",  //7 CU kolam mata air sama, tangan menciduk
  "flashback",//8 golden pembangunan pura ditentang (tuturan sesepuh)
  "flashback",//9 dua kubu berhadapan nyaris perang
  "flashback",//10 sesepuh angkat ketupat, kubu melunak
  "dapur",    //11 pagi CU ibu menganyam daun kelapa
  "dapur",    //12 ECU ketupat sekepalan + panci rebus
  "gerbang",  //13 track arak kerbau + gamelan
  "pura",     //14 doa Pura Gaduh sesaji gamelan
  "kemaliq",  //15 pan doa Kemaliq
  "taman",    //16 wide dua kubu berhadapan siap
  "tamanB",   //17 diam ketupat beterbangan
  "taman",    //18 CU kena lemparan tertawa
  "tamanB",   //19 track anak + orang tua membalas
  "taman",    //20 rendah sisa diperebutkan dipungut
  "taman",    //21 tilt CU tangan pungut ke keranjang di taman (v4: bukan mata air)
  "sawah",    //22 track tebar sisa di sawah
  "kebun",    //23 crane gantung ketupat di pohon
  "kompleks", //24 aerial-pan golden Warisan Budaya Takbenda
  "sawah",    //25 diam golden tebar + salaman penutup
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
// Gerak (nol 2 beruntun sama): 1 diam-CU, 2 push, 3 pan-reveal, 4 crane,
// 5 diam, 6 push, 7 tilt-down CU, 8 pan, 9 diam, 10 push, 11 diam-CU,
// 12 push-ECU, 13 track-arak, 14 diam, 15 pan, 16 diam-wide, 17 diam
// (aksi lempar; beda skala/set dari 16), 18 push-CU, 19 track, 20 diam-
// rendah, 21 tilt-CU, 22 track-sawah, 23 crane, 24 aerial-pan, 25 diam.
const CAMS: Record<number, CamDef> = {
  1: [C([-0.6,1.65,9.3],[0.1,1.05,3.9],47), C([-0.6,1.65,9.3],[0.1,1.05,3.9],47)],
  2: [C([-1.8,1.9,9.8],[-0.2,1.0,3.6],48), C([-1.2,1.75,8.9],[0.15,0.98,3.6],48)],
  3: [C([0.0,2.6,12.6],[-1.6,1.6,0.6],52), C([0.0,2.6,12.6],[1.6,1.6,0.6],52)],
  4: [C([-0.4,2.2,11.0],[0.0,1.35,2.2],51), C([-0.7,4.1,13.0],[0.0,1.15,0.8],51)],
  5: [C([-1.5,1.9,9.4],[-0.3,1.05,3.4],47), C([-1.5,1.9,9.4],[-0.3,1.05,3.4],47)],
  6: [C([1.6,1.9,9.6],[0.3,1.05,3.4],47), C([1.0,1.75,8.7],[0.1,1.0,3.5],47)],
  7: [C([-0.6,1.95,9.2],[0.05,1.0,3.9],47), C([-0.6,1.5,8.9],[0.15,0.55,4.1],47)],
  8: [C([0.0,2.0,9.9],[-1.7,1.0,3.8],48), C([0.0,2.0,9.9],[1.2,0.98,3.9],48)],
  9: [C([-0.25,1.9,9.6],[0.0,1.02,4.0],48), C([-0.25,1.9,9.6],[0.0,1.02,4.0],48)],
  10: [C([-1.7,1.9,9.8],[-0.3,1.05,3.6],48), C([-1.0,1.75,8.8],[0.1,1.05,3.6],48)],
  11: [C([-1.15,1.45,8.3],[0.25,0.95,3.7],46), C([-1.15,1.45,8.3],[0.25,0.95,3.7],46)],
  12: [C([-0.85,1.4,8.6],[0.3,0.85,3.8],46), C([-0.45,1.25,7.8],[0.55,0.72,3.9],45)],
  13: [C([-2.8,1.8,9.6],[-1.9,1.0,3.6],48), C([1.3,1.8,9.6],[2.2,1.0,3.6],48)],
  14: [C([1.4,1.9,9.5],[0.2,1.05,3.5],47), C([1.4,1.9,9.5],[0.2,1.05,3.5],47)],
  15: [C([-0.2,1.95,9.4],[-1.2,1.0,3.5],48), C([-0.2,1.95,9.4],[0.9,1.0,3.5],48)],
  16: [C([-0.4,2.5,11.4],[0.0,1.0,3.3],50), C([-0.4,2.5,11.4],[0.0,1.0,3.3],50)],
  17: [C([0.9,1.85,9.3],[0.0,1.1,3.6],47), C([0.9,1.85,9.3],[0.0,1.1,3.6],47)],
  18: [C([-1.5,1.7,8.9],[-0.3,1.1,3.65],46), C([-0.95,1.6,8.1],[0.05,1.08,3.65],46)],
  19: [C([-2.7,1.7,9.2],[-1.8,0.95,3.7],48), C([1.1,1.7,9.2],[2.0,0.95,3.7],48)],
  20: [C([-0.2,1.25,9.0],[0.1,0.7,3.8],47), C([-0.2,1.25,9.0],[0.1,0.7,3.8],47)],
  21: [C([-0.65,1.8,9.1],[0.0,0.95,4.0],47), C([-0.65,1.4,8.8],[0.2,0.5,4.3],47)],
  22: [C([-2.9,1.85,9.7],[-2.0,0.9,3.7],48), C([1.2,1.85,9.7],[2.1,0.9,3.7],48)],
  23: [C([-1.3,1.6,9.0],[0.2,1.1,3.6],47), C([-1.9,3.2,10.8],[0.3,1.5,3.2],47)],
  24: [C([-1.6,4.0,12.8],[-0.8,1.1,1.2],52), C([1.4,4.0,12.8],[0.8,1.1,1.2],52)],
  25: [C([-1.2,2.1,10.2],[0.1,0.95,3.6],48), C([-1.2,2.1,10.2],[0.1,0.95,3.6],48)],
};
export const camAt = (id: number, f: number): Cam => {
  const { u } = beatLocal(f);
  const [a, b] = CAMS[id] ?? CAMS[1];
  const c = mix(full(a), full(b), glide(u));
  // v2: kamera lebih dekat & rendah, look naik — tokoh besar, paving
  // foreground tidak lagi mendominasi separuh frame. Wide/aerial
  // (3,4,16,24) hanya sedikit agar kompleks tetap terbaca.
  const wide = [3,4,16,24].includes(id);
  // v3 anti-kepotong (Rangga 22 Des: "Banyak gambar juga kepotong"):
  // v2 kamera terlalu dekat — lebar frame di bidang tokoh cuma +-1,2m
  // tapi tokoh ditaruh sampai +-1,85m. Sekarang kamera mundur +1,05m,
  // FOV +3, sumbu kamera ditarik ke tengah (pan/track tidak membuang
  // tokoh keluar frame), tokoh dikompres ke zona aman di cast.ts.
  const cl = (v: number, m: number) => Math.max(-m, Math.min(m, v));
  c.pos = [cl(c.pos[0]*0.55, 1.0), c.pos[1]+0.10, c.pos[2]+(wide?0.65:1.05)];
  c.look = [cl(c.look[0]*0.55, 0.62), c.look[1]+0.04, c.look[2]];
  c.fov += 3;
  return c;
};
const DOF_BEAT = [1,2,0,0,2,2,1,2,2,2, 1,1,2,2,2,0,2,1,2,1, 1,2,2,0,2];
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
