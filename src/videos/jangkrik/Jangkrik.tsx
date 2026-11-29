import React, { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { AbsoluteFill, continueRender, delayRender, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { EffectComposer } from "@react-three/postprocessing";
import { BlendFunction, BloomEffect, ToneMappingEffect, ToneMappingMode } from "postprocessing";
import { World, loadKit, Kit } from "./world";
import { RigCast } from "./characters3d";
import { InkPass, noInkFallback } from "../bridge/ink";
import { LensBlur, GrainEffect } from "../bridge/lensblur";
import { GradeEffect, GRADES, GRADE_STRENGTH, gradeFor } from "../bridge/grade";
import { TOTAL, SHOTS, layersAt, dofAt, captionAt, LINES } from "./story";

export const JANGKRIK_FRAMES = TOTAL;
const makeBloom = () => {
  const b = new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: .5, luminanceThreshold: 1, luminanceSmoothing: .2, mipmapBlur: true, levels: 6, radius: .6 });
  const mip = b.mipmapBlurPass; const setSize = mip.setSize.bind(mip);
  mip.setSize = (w: number, h: number) => setSize(Math.round(1920 * w / Math.max(h, 1)), 1920);
  return b;
};
const useKit = () => {
  const [kit, setKit] = useState<Kit | null>(null);
  const [rig, setRig] = useState<RigCast | null>(null);
  const [handle] = useState(() => delayRender("jangkrik procedural world + rigged GLB"));
  useEffect(() => {
    Promise.all([loadKit(), RigCast.load()]).then(([k, r]) => { setKit(k); setRig(r); continueRender(handle); });
  }, [handle]);
  return { kit, rig };
};
const Inner: React.FC<{ id: number; kit: Kit; rig: RigCast }> = ({ id, kit, rig }) => {
  const f = useCurrentFrame(); const { camera, scene } = useThree();
  const world = useMemo(() => new World(kit, rig), [kit, rig]);
  const fx = useMemo(() => ({
    ink: new InkPass(scene, camera as THREE.PerspectiveCamera),
    lens: new LensBlur({ maxCoC: 24, nearScale: 1.2 }),
    bloom: makeBloom(),
    tone: new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }),
    // Malam hari: grade "golden" (hangat lampu gantung) — GRADES bridge
    // hanya punya day/golden; night dipetakan ke golden di sini.
    grade: new GradeEffect(GRADES.golden, GRADE_STRENGTH.golden),
    grain: new GrainEffect({ amount: .025, cellPx: 1.5 }),
  }), [camera, scene]);
  useEffect(() => () => fx.ink.dispose(), [fx]);
  const post = useMemo(() => <EffectComposer multisampling={4}>
    <primitive object={fx.ink} dispose={null} />
    <primitive object={fx.lens.pre} dispose={null} />
    <primitive object={fx.lens.main} dispose={null} />
    <primitive object={fx.bloom} dispose={null} />
    <primitive object={fx.tone} dispose={null} />
    <primitive object={fx.grade} dispose={null} />
  </EffectComposer>, [fx]);
  const cam = camera as THREE.PerspectiveCamera;
  const target = world.update(id, f, cam, scene);
  noInkFallback(world.root);
  const d = dofAt(f);
  fx.lens.focus = Math.max(.3, target.distanceTo(cam.position));
  fx.lens.cInf = d.cInf; gradeFor(fx.grade, "golden");
  return <><primitive object={world.root} dispose={null} />{post}</>;
};
const ShotView: React.FC<{ id: number; kit: Kit; rig: RigCast; alpha: number }> = ({ id, kit, rig, alpha }) =>
  <AbsoluteFill style={{ opacity: alpha }}>
    <ThreeCanvas width={1080} height={1920} shadows gl={{ antialias: false, stencil: false, powerPreference: "high-performance", toneMappingExposure: 1 }}
      camera={{ fov: 40, near: .2, far: 1500 }}>
      <Inner id={id} kit={kit} rig={rig} />
    </ThreeCanvas>
  </AbsoluteFill>;
/** Caption bawah frame: teks narasi persis, maks 6 kata/baris, maks 2 baris,
 *  kata aktif warna aksen (#ffd166). Data dari story.captionAt (segmen
 *  maks 12 kata; baris panjang dipecah jadi 2 segmen bergantian). */
const Caption: React.FC<{ f: number }> = ({ f }) => {
  const cap = captionAt(f);
  if (!cap) return null;
  let wordIdx = 0;
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "flex-end", pointerEvents: "none" }}>
      <div style={{
        marginBottom: "7%", maxWidth: "92%", textAlign: "center",
        fontSize: 44, fontWeight: 700, lineHeight: 1.35, color: "#fff4c9",
        textShadow: "0 2px 0 #20170f, 0 0 12px rgba(0,0,0,.6)",
        background: "rgba(10,14,24,.45)", padding: "10px 18px", borderRadius: 12,
      }}>
        {cap.lines.map((line, li) => (
          <div key={li}>
            {line.map((w) => {
              const gi = wordIdx++;
              const active = gi === cap.active;
              return (
                <span key={gi} style={{ color: active ? "#ffd166" : "#fff4c9" }}>
                  {w}{" "}
                </span>
              );
            })}
          </div>
        ))}
      </div>
    </AbsoluteFill>
  );
};
export const JangkrikShort: React.FC = () => {
  const f = useCurrentFrame(); const { kit, rig } = useKit(); if (!kit || !rig) return null;
  // Teks besar "DIAM" sebagai overlay (pola "KEDUTAN" di Kedutan.tsx:
  // ECU shot 1 terlalu sempit untuk teks in-world). Muncul di 75 frame
  // pertama hook — jangkrik + bambu tetap kebaca di bawahnya.
  const showDiam = f < 75;
  return <AbsoluteFill style={{ background: "#0a1424" }}>
    {layersAt(f).map((l, i) => <ShotView key={i} id={l.id} kit={kit} rig={rig} alpha={l.alpha} />)}
    {showDiam && <AbsoluteFill style={{ alignItems: "flex-start", justifyContent: "flex-start" }}>
      <div style={{ width: "100%", textAlign: "center", marginTop: "6%", fontSize: 150, fontWeight: 900, color: "#fff4c9", textShadow: "0 6px 0 #20170f, 0 0 24px rgba(0,0,0,.45)", letterSpacing: 2 }}>DIAM</div>
    </AbsoluteFill>}
    <Caption f={f} />
  </AbsoluteFill>;
};
// Referensi agar LINES/SHOTS tidak dianggap unused oleh linter tertentu.
void LINES; void SHOTS;
