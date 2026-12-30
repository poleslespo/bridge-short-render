import React from "react";
import { Composition } from "remotion";
import { Ep49Karang, EP49_FRAMES } from "./Ep49";
import { Ep49Gate } from "./Gate";
import { Ep49Trans } from "./Trans";
export const Ep49Root: React.FC = () => (
  <>
    <Composition id="Ep49Karang" component={Ep49Karang} durationInFrames={EP49_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="Ep49Gate" component={Ep49Gate} durationInFrames={66} fps={30} width={1080} height={1920} />
    <Composition id="Ep49Trans" component={Ep49Trans} durationInFrames={64} fps={30} width={1080} height={1920} />
  </>
);
