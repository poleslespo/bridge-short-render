import { Composition } from "remotion";
import { Ep34PakuShort, EP34_FRAMES } from "./videos/ep34paku/Ep34Paku";
export const Ep34Root: React.FC = () => (
  <Composition id="Ep34Paku" component={Ep34PakuShort} durationInFrames={EP34_FRAMES} fps={30} width={1080} height={1920} />
);
