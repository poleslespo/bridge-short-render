import { Composition } from "remotion";
import { Ep40CukurShort, EP40_FRAMES } from "./videos/ep40cukur/Ep40Cukur";
export const Ep40Root: React.FC = () => (
  <Composition id="Ep40Cukur" component={Ep40CukurShort} durationInFrames={EP40_FRAMES} fps={30} width={1080} height={1920} />
);
