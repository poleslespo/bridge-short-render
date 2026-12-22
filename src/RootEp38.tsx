import { Composition } from "remotion";
import { Ep38OdongShort, EP38_FRAMES } from "./videos/ep38odong/Ep38Odong";
export const Ep38Root: React.FC = () => (
  <Composition id="Ep38Odong" component={Ep38OdongShort} durationInFrames={EP38_FRAMES} fps={30} width={1080} height={1920} />
);
