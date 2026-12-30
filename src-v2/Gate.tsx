import React, { useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { Scene3d } from "./beats";
import { BEAT_START, TOTAL } from "../src/timing";
// 66 frame gate: frame 2*(beat-1)=u0.35, +1=u0.75
export const GATE_FRAMES: number[] = BEAT_START.flatMap((st, i) => {
  const dur = (i + 1 < BEAT_START.length ? BEAT_START[i + 1] : TOTAL) - st;
  return [st + Math.floor(dur * 0.35), st + Math.floor(dur * 0.75)];
});
const Inner: React.FC = () => {
  const gf = useCurrentFrame();
  const { camera, gl, scene } = useThree();
  const sc = useMemo(() => new Scene3d(), []);
  useMemo(() => {
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.toneMappingExposure = 1.12;
    gl.outputColorSpace = THREE.SRGBColorSpace;
    gl.shadowMap.enabled = true;
    gl.shadowMap.type = THREE.PCFSoftShadowMap;
    scene.fog = new THREE.Fog(0xdcecf5, 16, 58);
    scene.background = new THREE.Color(0x9ec9ec);
  }, [gl, scene]);
  const cam = camera as THREE.PerspectiveCamera;
  cam.fov = 46; cam.near = 0.1; cam.far = 240;
  sc.update(GATE_FRAMES[Math.min(gf, 65)], cam);
  cam.updateProjectionMatrix();
  return <primitive object={sc.root} dispose={null} />;
};
export const Ep48GateV2: React.FC = () => (
  <AbsoluteFill style={{ background: "#9ec9ec" }}>
    <ThreeCanvas width={1080} height={1920} shadows
      gl={{ antialias: false, stencil: false, powerPreference: "high-performance" }}
      camera={{ fov: 46, near: 0.1, far: 240, position: [0, 1.8, 5] }}>
      <Inner />
    </ThreeCanvas>
  </AbsoluteFill>
);
