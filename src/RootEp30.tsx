import { Composition } from "remotion";
import { Ep30WarungShort, EP30_FRAMES } from "./videos/ep30warung/Ep30Warung";
export const Ep30Root: React.FC = () => (
  <Composition id="Ep30Warung" component={Ep30WarungShort} durationInFrames={EP30_FRAMES} fps={30} width={1080} height={1920} />
);
