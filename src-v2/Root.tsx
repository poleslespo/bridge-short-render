import React from "react";
import { Composition } from "remotion";
import { Ep48BecakV2, EP48V2_FRAMES } from "./Ep48V2";
import { Ep48GateV2 } from "./Gate";
import { Ep48TransV2 } from "./Trans";
export const Ep48V2Root: React.FC = () => (
  <>
    <Composition id="Ep48BecakV2" component={Ep48BecakV2} durationInFrames={EP48V2_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="Ep48GateV2" component={Ep48GateV2} durationInFrames={66} fps={30} width={1080} height={1920} />
    <Composition id="Ep48TransV2" component={Ep48TransV2} durationInFrames={64} fps={30} width={1080} height={1920} />
  </>
);
