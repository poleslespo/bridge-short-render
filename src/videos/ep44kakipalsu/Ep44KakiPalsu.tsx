// Ep.42 Kaki Palsu Paralon Serabut Kelapa — 3D sungguhan (geometri three.js, bukan kartu billboard).
import React, { useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { Scene3d } from "./beats";
import { TOTAL } from "./timing";

export const EP44_FRAMES = TOTAL;

const Inner: React.FC = () => {
  const f = useCurrentFrame();
  const { camera, gl, scene } = useThree();
  const sc = useMemo(() => new Scene3d(), []);
  useMemo(() => {
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.toneMappingExposure = 1.22;
    gl.outputColorSpace = THREE.SRGBColorSpace;
    gl.shadowMap.enabled = true;
    gl.shadowMap.type = THREE.PCFSoftShadowMap;
    scene.fog = new THREE.Fog(0xcfe4f2, 26, 85);
  }, [gl, scene]);
  const cam = camera as THREE.PerspectiveCamera;
  cam.fov = 46; cam.near = 0.1; cam.far = 220;
  sc.update(f, cam);
  cam.updateProjectionMatrix();
  return <primitive object={sc.root} dispose={null} />;
};

export const Ep44KakiPalsuShort: React.FC = () => (
  <AbsoluteFill style={{ background: "#9ec9ec" }}>
    <ThreeCanvas width={1080} height={1920} shadows
      gl={{ antialias: false, stencil: false, powerPreference: "high-performance" }}
      camera={{ fov: 46, near: 0.1, far: 220, position: [0, 1.8, 5] }}>
      <Inner />
    </ThreeCanvas>
    {/* caption karaoke bawah dibakar dari audio/caption-ep44.ass saat mux */}
  </AbsoluteFill>
);
