import { Composition } from "remotion";
import { Ep41MakamShort, EP41_FRAMES } from "./videos/ep41makam/Ep41Makam";
export const Ep41MakamRoot: React.FC = () => (
  <Composition id="Ep41Makam" component={Ep41MakamShort} durationInFrames={EP41_FRAMES} fps={30} width={1080} height={1920} />
);
