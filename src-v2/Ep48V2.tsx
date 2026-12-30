import React, { useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { Scene3d } from "./beats";
import { TOTAL } from "../src/timing";
export const EP48V2_FRAMES = TOTAL;
const Inner: React.FC = () => {
  const f = useCurrentFrame();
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
  sc.update(f, cam);
  cam.updateProjectionMatrix();
  return <primitive object={sc.root} dispose={null} />;
};
export const Ep48BecakV2: React.FC = () => (
  <AbsoluteFill style={{ background: "#9ec9ec" }}>
    <ThreeCanvas width={1080} height={1920} shadows
      gl={{ antialias: false, stencil: false, powerPreference: "high-performance" }}
      camera={{ fov: 46, near: 0.1, far: 240, position: [0, 1.8, 5] }}>
      <Inner />
    </ThreeCanvas>
  </AbsoluteFill>
);
