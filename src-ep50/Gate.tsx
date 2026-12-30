import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { Ep50Akar } from "./Ep50";
import { BEAT_START, TOTAL } from "./timing";
// Gate: 66 frame = 33 beat x 2 momen (0.35 & 0.75) dipetakan dari frame gate
export const Ep50Gate: React.FC = () => {
  const f = useCurrentFrame();
  const beat = Math.floor(f / 2);
  const frac = f % 2 === 0 ? 0.35 : 0.75;
  const starts = [...BEAT_START, TOTAL];
  const frame = starts[beat] + Math.floor((starts[beat + 1] - starts[beat]) * frac);
  return (
    <AbsoluteFill>
      <GateInner frame={frame} />
    </AbsoluteFill>
  );
};
import { useMemo } from "react";
import * as THREE from "three";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { Scene3d } from "./beats";
const GateInner: React.FC<{ frame: number }> = ({ frame }) => {
  const { camera, gl, scene } = useThree();
  const sc = useMemo(() => new Scene3d(), []);
  useMemo(() => {
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.toneMappingExposure = 1.02;
    gl.outputColorSpace = THREE.SRGBColorSpace;
    gl.shadowMap.enabled = true;
    gl.shadowMap.type = THREE.PCFSoftShadowMap;
    scene.fog = new THREE.Fog(0xdcecf5, 16, 58);
    scene.background = new THREE.Color(0x9ec9ec);
  }, [gl, scene]);
  const cam = camera as THREE.PerspectiveCamera;
  cam.fov = 46; cam.near = 0.1; cam.far = 240;
  sc.update(frame, cam);
  cam.updateProjectionMatrix();
  return (
    <ThreeCanvas width={1080} height={1920} shadows
      gl={{ antialias: false, stencil: false, powerPreference: "high-performance" }}
      camera={{ fov: 46, near: 0.1, far: 240, position: [0, 1.8, 5] }}>
      <primitive object={sc.root} dispose={null} />
    </ThreeCanvas>
  );
};
