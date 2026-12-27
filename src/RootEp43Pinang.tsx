import { Composition } from "remotion";
import { Ep43PinangShort, EP43_FRAMES } from "./videos/ep43pinang/Ep43Pinang";
export const Ep43PinangRoot: React.FC = () => (
  <Composition id="Ep43Pinang" component={Ep43PinangShort} durationInFrames={EP43_FRAMES} fps={30} width={1080} height={1920} />
);
