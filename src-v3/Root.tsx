import React from "react";
import { Composition } from "remotion";
import { Ep48BecakV3, EP48V3_FRAMES } from "./Ep48V3";
import { Ep48GateV3 } from "./Gate";
import { Ep48TransV3 } from "./Trans";
export const Ep48V3Root: React.FC = () => (
  <>
    <Composition id="Ep48BecakV3" component={Ep48BecakV3} durationInFrames={EP48V3_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="Ep48GateV3" component={Ep48GateV3} durationInFrames={66} fps={30} width={1080} height={1920} />
    <Composition id="Ep48TransV3" component={Ep48TransV3} durationInFrames={64} fps={30} width={1080} height={1920} />
  </>
);
