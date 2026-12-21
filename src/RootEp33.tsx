import { Composition } from "remotion";
import { Ep33RumputShort, EP33_FRAMES } from "./videos/ep33rumput/Ep33Rumput";
export const Ep33Root: React.FC = () => (
  <Composition id="Ep33Rumput" component={Ep33RumputShort} durationInFrames={EP33_FRAMES} fps={30} width={1080} height={1920} />
);
