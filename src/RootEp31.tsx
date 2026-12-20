import { Composition } from "remotion";
import { Ep31NakuShort, EP31_FRAMES } from "./videos/ep31naku/Ep31Naku";
export const Ep31Root: React.FC = () => (
  <Composition id="Ep31Naku" component={Ep31NakuShort} durationInFrames={EP31_FRAMES} fps={30} width={1080} height={1920} />
);
