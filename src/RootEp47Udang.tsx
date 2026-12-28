import React from "react";
import { Composition } from "remotion";
import { Ep47UdangShort, EP47_FRAMES } from "./videos/ep47udang/Ep47Udang";
export const Ep47UdangRoot: React.FC = () => (
  <Composition id="Ep47Udang" component={Ep47UdangShort} durationInFrames={EP47_FRAMES} fps={30} width={1080} height={1920} />
);
