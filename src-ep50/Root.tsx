import React from "react";
import { Composition } from "remotion";
import { Ep50Akar, EP50_FRAMES } from "./Ep50";
import { Ep50Gate } from "./Gate";
export const Ep50Root: React.FC = () => (
  <>
    <Composition id="Ep50Akar" component={Ep50Akar} durationInFrames={EP50_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="Ep50Gate" component={Ep50Gate} durationInFrames={66} fps={30} width={1080} height={1920} />
  </>
);
