import { Composition } from "remotion";
import { Ep29CibulaoShort, EP29_FRAMES } from "./videos/ep29cibulao/Ep29Cibulao";
export const Ep29Root: React.FC = () => (
  <Composition id="Ep29Cibulao" component={Ep29CibulaoShort} durationInFrames={EP29_FRAMES} fps={30} width={1080} height={1920} />
);
