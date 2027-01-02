import React from "react";
import { Composition } from "remotion";
import { Ep51Songket, EP51_FRAMES } from "./Ep51";
import { Ep51Gate } from "./Gate";
export const Ep51Root: React.FC = () => (
  <>
    <Composition id="Ep51Songket" component={Ep51Songket} durationInFrames={EP51_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="Ep51Gate" component={Ep51Gate} durationInFrames={66} fps={30} width={1080} height={1920} />
  </>
);
