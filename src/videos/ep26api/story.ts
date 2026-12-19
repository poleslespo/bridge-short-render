// Ep.26 sampel 15 dtk — timeline, kamera, DOF, caption karaoke.
// Bahasa kamera skill cartoon-3d-short: glide smootherstep 18-40f, hold selalu
// creep push-in 0.15-0.35%/f (tidak ada hold statis >=4f), cut hanya pada
// lompatan besar (antar baris naskah), roll kecil di beat penekanan.
export const FPS = 30;
export const TOTAL = 450; // 15 detik sampel
export const D0 = 0; // lantai rumah / tanah halaman (build.ts memakai D0)
export type V3 = [number, number, number];
export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 4;

export type Light = "day" | "golden";
export type ShotDef = { id: number; a: number; b: number; light: Light; tau: (t: number) => number };
// Baris 1 (0-150) close kasur terbakar, suami senter + istri ember.
// Baris 2 (150-300) medium sofa menyala + gorden hangus, api berpindah titik.
// Baris 3 (300-450) wide rumah warga Seyegan -> glide ke peneliti kaca pembesar.
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 150, light: "day", tau: (t) => t },
  { id: 2, a: 150, b: 300, light: "day", tau: (t) => t },
  { id: 3, a: 300, b: TOTAL, light: "day", tau: (t) => t },
];
export const FLASH_AT = 9999; // sampel: tanpa flash (hook = api kasur itu sendiri)
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => [{ id: shotAt(f).id, alpha: 1 }];

export type Cam = { pos: V3; look: V3; fov: number; roll: number };
type Shot = Partial<Cam> & { pos: V3; look: V3 };
type Key = { f: number; dur?: number; cut?: boolean; s: (f: number) => Shot };
const mix = (a: Cam, b: Cam, k: number): Cam => ({
  pos: a.pos.map((v, i) => v + (b.pos[i] - v) * k) as V3,
  look: a.look.map((v, i) => v + (b.look[i] - v) * k) as V3,
  fov: a.fov + (b.fov - a.fov) * k, roll: a.roll + (b.roll - a.roll) * k,
});
const full = (c: Shot): Cam => ({ fov: 40, roll: 0, ...c });
const run = (keys: Key[], f: number) => {
  let cur = full(keys[0].s(f));
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i];
    if (f < k.f) break;
    cur = k.cut ? full(k.s(f)) : mix(cur, full(k.s(f)), glide((f - k.f) / (k.dur ?? 24)));
  }
  return cur;
};
/** creep push-in: subjek membesar ~rate/frame sejak f0 (dolly ke titik look) */
const pushK = (f: number, f0: number, rate: number) => Math.exp(-rate * Math.max(0, f - f0));
const dolly = (pos: V3, look: V3, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos: [look[0] + (pos[0] - look[0]) * k, look[1] + (pos[1] - look[1]) * k, look[2] + (pos[2] - look[2]) * k], look, ...rest });

// Set interior: kamar x[-3.4,3.4] z[-2.6 dinding belakang, kamera z+], kasur kiri, sofa kanan.
// Shot 1 CLOSE: api kasur foreground kiri, suami tengah, istri masuk dari kanan bawa ember.
const S1a = (f: number) => dolly([0.35, 1.5, 4.0], [-0.55, 0.95, -0.7], pushK(f, 0, 0.0022), { fov: 44, roll: -0.03 });
const S1b = (f: number) => dolly([1.25, 1.65, 5.1], [-0.35, 0.95, -0.6], pushK(f, 62, 0.002), { fov: 45, roll: 0.025 });
// Shot 2 MEDIUM: sofa kanan menyala, gorden jendela belakang ikut hangus; kamera glide kiri->kanan.
const S2a = (f: number) => dolly([-0.5, 1.7, 5.2], [0.3, 1.0, -0.9], pushK(f, 150, 0.0018), { fov: 46, roll: 0.03 });
const S2b = (f: number) => dolly([0.1, 1.65, 5.8], [0.25, 1.05, -1.0], pushK(f, 228, 0.0022), { fov: 45, roll: -0.035 });
// Shot 3 WIDE eksterior rumah -> glide turun ke medium peneliti di halaman.
const S3a = (f: number) => dolly([4.6, 3.4, 13.5], [0, 1.7, 0], pushK(f, 300, 0.0016), { fov: 44 });
const S3b = (f: number) => dolly([2.2, 1.7, 6.4], [0.7, 1.0, 2.2], pushK(f, 368, 0.002), { fov: 42, roll: 0.02 });

const KEYS: Record<number, Key[]> = {
  1: [{ f: 0, s: S1a }, { f: 62, dur: 34, s: S1b }],
  2: [{ f: 150, s: S2a }, { f: 228, dur: 36, s: S2b }],
  3: [{ f: 300, s: S3a }, { f: 368, dur: 40, s: S3b }],
};
export const camAt = (id: number, f: number): Cam => run(KEYS[id] ?? KEYS[1], f);

/** DOF cInf px @1080 (look-values): close 12-14, medium 10-12, wide 0 -> medium 8. Fokus = titik look. */
export const dofAt = (f: number): { cInf: number; focus?: (f: number) => V3 } => {
  if (f < 62) return { cInf: 14 };
  if (f < 150) return { cInf: 11 };
  if (f < 300) return { cInf: 10 };
  if (f < 368) return { cInf: 0 };
  return { cInf: 8 };
};

/** Caption karaoke: 3 baris pertama naskah, timing kata proporsional panjang kata (sampel senyap). */
export const CAPTIONS: { a: number; b: number; words: string[] }[] = [
  { a: 0, b: 150, words: "Puluhan titik api muncul sendiri di rumah ini, peneliti UGM sampai turun tangan.".split(" ") },
  { a: 150, b: 300, words: "Kasur terbakar, sofa menyala, gorden ikut hangus, padahal tidak ada yang menyalakan.".split(" ") },
  { a: 300, b: 450, words: "Kejadiannya di sebuah rumah warga di Seyegan, Sleman, Yogyakarta.".split(" ") },
];
export const captionAt = (f: number) => {
  const c = CAPTIONS.find((x) => f >= x.a && f < x.b) ?? CAPTIONS[CAPTIONS.length - 1];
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
