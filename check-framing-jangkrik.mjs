// Pemeriksa framing numerik JangkrikShort — tanpa render.
// Memakai camAt() ASLI dari story.ts: untuk tiap shot, hitung sudut off-axis
// tiap titik subjek vs setengah-FOV horizontal/vertikal (9:16, aspect 0.5625).
// "in"     = titik harus di dalam frame dgn margin >= 1 deg (h) / 1.5 deg (v).
// "center" = subjek utama, harus dekat tengah frame (|x|<=7 deg, |y|<=10 deg).
// Frame cek diskala ulang dari timing v2 Autonoe ke timing "rata" 1 Des 2026
// (frame baru = awal-shot-baru + (frame-lama - awal-shot-lama) * rasio-durasi-shot).
// Jalan:  node check-framing-jangkrik.mjs   (dari root repo gh-actions-render-kedutan)
import { SHOTS, camAt, musangAt } from "./src/videos/jangkrik/story.ts";

const ASPECT = 1080 / 1920;
const D = Math.PI / 180;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

const angles = (pos, tgt, p) => {
  const d = norm(sub(tgt, pos));
  const right = norm(cross(d, [0, 1, 0]));
  const up2 = cross(right, d);
  const v = sub(p, pos);
  const vd = dot(v, d);
  return {
    x: Math.atan2(dot(v, right), vd) / D,
    y: Math.atan2(dot(v, up2), vd) / D,
    dist: Math.hypot(...v),
  };
};
const halfH = (fov) => Math.atan(Math.tan((fov / 2) * D) * ASPECT) / D;
const halfV = (fov) => fov / 2;

// Titik subjek mengikuti posisi tokoh di world.ts + geometri dunia.
const C = (label, p, mode) => ({ label, p, mode });
const CHECKS = [
  { id: 1, f: 32, pts: [C("jangkrik", [-3.2, 1.25, 1.62], "center"), C("bambu tengah", [-3.2, 1.8, 1.5], "in"), C("bambu bawah", [-3.2, 0.5, 1.5], "in")] },
  { id: 1, f: 76, pts: [C("Dani tengah", [-0.9, 0.9, -1.2], "center"), C("Bolang", [0.6, 0.9, -1.2], "in"), C("lumbung", [0, 2.0, -5], "in")] },
  { id: 2, f: 186, pts: [C("lumbung tengah", [0, 2.0, -5], "center"), C("Dani bangku", [-1.8, 0.9, -1.8], "in"), C("Bolang karung", [2.2, 0.9, -2.4], "in")] },
  { id: 2, f: 271, pts: [C("gembok", [-0.8, 1.95, -2.9], "center"), C("dinding depan", [-0.8, 1.4, -2.94], "in")] }, // v2b: titik gembok lama y=1.0 (bawah pintu) SALAH — gembok aslinya y=1,95; target kamera ikut dibetulkan
  { id: 3, f: 344, pts: [C("Nenek mata", [-0.8, 1.4, -1.3], "center"), C("Dani", [-1.4, 0.9, -1.1], "in")] },
  { id: 3, f: 422, pts: [C("Dani mata", [-1.4, 1.3, -1.1], "center")] },
  { id: 4, f: 490, pts: [C("Dani mundur", [0, 0.9, -6.4], "center"), C("gerbang", [0, 1.5, -12], "in")] },
  { id: 4, f: 547, pts: [C("Bolang menarik", [0.3, 0.9, -3.5], "center"), C("Dani jauh", [0, 0.9, -6.5], "in")] },
  { id: 5, f: 609, pts: [C("karung", [2.2, 0.9, -2.4], "center"), C("Dani", [1.6, 0.9, -2.2], "in")] },
  { id: 5, f: 679, pts: [C("gerbang jauh", [0, 1.0, -12], "center"), C("Dani jalan", [0.8, 0.9, -4.6], "in")] },
  { id: 6, f: 720, pts: [C("Karto masuk", [0.7, 0.9, -0.8], "center"), C("senter", [0.2, 1.2, -1.0], "in")] },
  { id: 6, f: 785, pts: [C("Karto", [0.2, 0.9, -1.0], "center"), C("Dani duduk", [-0.8, 0.9, -1.4], "in")] },
  { id: 7, f: 862, pts: [C("jangkrik jantan", [-3.2, 1.25, 1.62], "center"), C("betina diam", [-2.85, 1.05, 1.68], "in")] },
  { id: 7, f: 918, pts: [C("jangkrik ECU", [-3.2, 1.25, 1.62], "center"), C("sayap", [-3.2, 1.3, 1.6], "in")] },
  { id: 8, f: 988, pts: [C("jangkrik sayap", [-3.2, 1.25, 1.62], "center"), C("bambu", [-3.2, 1.7, 1.5], "in")] },
  { id: 8, f: 1074, pts: [C("Karto sisir", [0.8, 0.9, -0.5], "center"), C("sisir", [0.55, 1.05, -0.25], "in"), C("Dani meniru", [0.0, 0.9, -0.1], "in")] },
  { id: 9, f: 1145, pts: [C("semak", [3.6, 0.8, 2.6], "center"), C("jangkrik semak", [3.5, 0.65, 2.5], "in")] },
  { id: 9, f: 1221, pts: [C("Dani lega", [-1.2, 0.9, -1.5], "center"), C("Bolang", [0.3, 0.9, -1.3], "in")] },
  { id: 10, f: 1296, pts: [C("Karto telinga", [0.8, 0.9, -0.5], "center"), C("Dani", [0.0, 0.9, -0.9], "in")] },
  { id: 10, f: 1390, pts: [C("kaki Dani", [0.0, 0.3, -0.9], "center")] },
  { id: 11, f: 1488, pts: [C("Karto hitung", [0.8, 0.9, -0.5], "center"), C("Dani hitung", [0.0, 0.9, -0.7], "in")] },
  { id: 11, f: 1585, pts: [C("termometer", [1.6, 1.9, -2.94], "center"), C("teks hitung", [1.6, 2.75, -2.9], "in")] },
  { id: 12, f: 1697, pts: [C("Dani beku", [-0.9, 0.9, -0.8], "center"), C("Karto", [0.8, 0.9, -0.5], "in"), C("Bolang", [0.3, 0.9, -1.3], "in")] },
  { id: 12, f: 1791, pts: [C("kandang ayam", [4.6, 0.8, -3.5], "in")] },
  { id: 13, f: 1891, pts: [C("musang", [4.2, 0.5, -3.0], "center"), C("kandang", [4.6, 0.8, -3.5], "in")] },
  { id: 13, f: 1965, pts: [C("ayam gelisah", [4.6, 0.5, -3.5], "center"), C("mata musang", [4.2, 0.5, -3.0], "in")] },
  { id: 14, f: 2027, pts: [C("Dani ayun", [1.4, 0.9, -2.2], "center")] },
  { id: 14, f: 2111, pts: [C("semak", [3.6, 0.8, 2.6], "center"), C("jangkrik semak", [3.5, 0.65, 2.5], "in")] },
  { id: 15, f: 2182, pts: [C("Dani senyum", [-0.5, 0.9, -0.9], "center"), C("Nenek", [-1.5, 0.9, -2.0], "in")] },
  { id: 15, f: 2258, pts: [C("teks DIAM=ALARM", [0, 2.2, -2.0], "center"), C("lumbung", [0, 2.0, -5], "in")] },
  { id: 16, f: 2355, pts: [C("Dani kamera", [0, 0.9, -1.0], "center"), C("Dani mata", [0, 1.3, -1.0], "in")] },
  { id: 16, f: 2442, pts: [C("jangkrik penutup", [-3.2, 1.25, 1.62], "center"), C("bambu", [-3.2, 2.0, 1.5], "in")] },
];

let fails = 0, total = 0;
for (const chk of CHECKS) {
  const shot = SHOTS[chk.id - 1];
  let pts = chk.pts;
  if (pts === "musang") {
    const mp = musangAt(chk.f);
    pts = [C(`musang x=${mp.x.toFixed(1)} z=${mp.z.toFixed(1)}`, [mp.x, 0.5, mp.z], "center")];
  }
  const cam = camAt(chk.id, chk.f);
  const hh = halfH(cam.fov), hv = halfV(cam.fov);
  console.log(`\nshot ${chk.id} f${chk.f} (a=${shot.a} b=${shot.b}) cam=[${cam.position.map((v) => v.toFixed(2)).join(",")}] tgt=[${cam.target.map((v) => v.toFixed(2)).join(",")}] fov=${cam.fov} halfH=${hh.toFixed(1)} halfV=${hv.toFixed(1)}`);
  for (const pt of pts) {
    total++;
    const a = angles(cam.position, cam.target, pt.p);
    let ok, why;
    if (pt.mode === "in") { ok = Math.abs(a.x) <= hh - 1.0 && Math.abs(a.y) <= hv - 1.5; why = `|x|<=${(hh - 1).toFixed(1)} |y|<=${(hv - 1.5).toFixed(1)}`; }
    else { ok = Math.abs(a.x) <= 7 && Math.abs(a.y) <= 10; why = `|x|<=7 |y|<=10`; }
    if (!ok) fails++;
    console.log(`  ${ok ? "PASS" : "FAIL"} ${pt.label.padEnd(22)} x=${a.x.toFixed(1).padStart(6)} y=${a.y.toFixed(1).padStart(6)} dist=${a.dist.toFixed(1)} (${why})`);
  }
}
console.log(`\n${total - fails}/${total} titik lolos. ${fails === 0 ? "SEMUA LOLOS." : `${fails} GAGAL — perbaiki pose dulu.`}`);
process.exit(fails === 0 ? 0 : 1);
