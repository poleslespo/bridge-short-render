import { Composition } from "remotion";
import { Ep35TopatShort, EP35_FRAMES } from "./videos/ep35topat/Ep35Topat";
export const Ep35Root: React.FC = () => (
  <Composition id="Ep35Topat" component={Ep35TopatShort} durationInFrames={EP35_FRAMES} fps={30} width={1080} height={1920} />
);
