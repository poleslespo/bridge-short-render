import React from "react";
import { Composition } from "remotion";
import { Ep48BecakShort, EP48_FRAMES } from "./Ep48Becak";
export const Ep48Root: React.FC = () => (
  <Composition id="Ep48Becak" component={Ep48BecakShort} durationInFrames={EP48_FRAMES} fps={30} width={1080} height={1920} />
);
