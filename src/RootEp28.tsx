import { Composition } from "remotion";
import { Ep28BuniShort, EP28_FRAMES } from "./videos/ep28buni/Ep28Buni";
export const Ep28Root: React.FC = () => (
  <Composition id="Ep28Buni" component={Ep28BuniShort} durationInFrames={EP28_FRAMES} fps={30} width={1080} height={1920} />
);
