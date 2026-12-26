// QC stills Ep36 lokal: 32 beat x 2 momen (u~0.35 & u~0.75), timing
// placeholder 3900 frame merata. Still tunggal kosong (cold-start
// WebGL) -> render klip 5 frame skala 0.5, ambil frame terakhir.
import { bundle } from "@remotion/bundler";
import { selectComposition, renderMedia, ensureBrowser } from "@remotion/renderer";
import { execFileSync } from "child_process";
import fs from "fs";
import path from "path";

const root = process.env.PROJECT_ROOT || (process.env.HOME + "/workspace/remotion-test/gh-actions-render");
const outDir = process.env.OUTDIR || (process.env.HOME + "/workspace/katanya-warga/ep39-habib/qc-stills-3d");
fs.mkdirSync(outDir, { recursive: true });
const TOTAL = 3738, N = 33;
const STARTS = [0,188,317,438,572,703,832,993,1093,1219,1307,1405,1538,1658,1767,1898,2018,2131,2220,2317,2438,2549,2663,2757,2843,2965,3051,3153,3247,3338,3436,3530,3614];
const only = process.argv[2] ? process.argv[2].split(",").map(Number) : null;
const force = process.argv.includes("--force");

await ensureBrowser();
const serveUrl = await bundle({ entryPoint: path.join(root, "src/ep39habib3d-index.ts") });
const composition = await selectComposition({ serveUrl, id: "Ep39Habib3d", chromiumOptions: { gl: "swangle" } });
console.log("comp", composition.width, composition.height, composition.durationInFrames);

for (let i = 0; i < N; i++) {
  const beat = i + 1;
  if (only && !only.includes(beat)) continue;
  const start = STARTS[i], end = i + 1 < N ? STARTS[i + 1] : TOTAL, dur = end - start;
  for (const [moment, frac] of (process.env.MOMENTS === "a" ? [["a", 0.35]] : process.env.MOMENTS === "b" ? [["b", 0.75]] : [["a", 0.35], ["b", 0.75]])) {
    const target = start + Math.floor(dur * frac);
    const png = path.join(outDir, `beat${String(beat).padStart(2, "0")}${moment}.png`);
    if (!force && fs.existsSync(png) && fs.statSync(png).size > 30000) { console.log("skip", png); continue; }
    const mp4 = path.join(outDir, `tmp-${beat}${moment}.mp4`);
    const t0 = Date.now();
    await renderMedia({
      composition, serveUrl, codec: "h264", crf: 18, scale: 0.4,
      frameRange: [Math.max(0, target - 2), target],
      outputLocation: mp4, concurrency: 1,
      chromiumOptions: { gl: "swangle" }, timeoutInMilliseconds: 240000,
    });
    execFileSync("ffmpeg", ["-y", "-v", "error", "-i", mp4, "-vf", "select='eq(n\\,2)'", "-vframes", "1", png]);
    fs.unlinkSync(mp4);
    console.log(`beat${beat}${moment} frame=${target} ${Math.round((Date.now() - t0) / 1000)}s size=${fs.statSync(png).size}`);
  }
}
console.log("DONE");
