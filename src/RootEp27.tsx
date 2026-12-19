import { Composition } from "remotion";
import { Ep27KudusShort, EP27_FRAMES } from "./videos/ep27kudus/Ep27Kudus";
export const Ep27Root: React.FC = () => (
  <Composition id="Ep27Kudus" component={Ep27KudusShort} durationInFrames={EP27_FRAMES} fps={30} width={1080} height={1920} />
);
