import { Composition } from "remotion";
import { Ep26ApiShort, EP26_FRAMES } from "./videos/ep26api/Ep26Api";
export const Ep26Root: React.FC = () => (
  <Composition id="Ep26Api" component={Ep26ApiShort} durationInFrames={EP26_FRAMES} fps={30} width={1080} height={1920} />
);
