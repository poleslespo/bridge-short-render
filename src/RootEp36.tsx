import { Composition } from "remotion";
import { Ep36LubukShort, EP36_FRAMES } from "./videos/ep36lubuk/Ep36Lubuk";
export const Ep36Root: React.FC = () => (
  <Composition id="Ep36Lubuk" component={Ep36LubukShort} durationInFrames={EP36_FRAMES} fps={30} width={1080} height={1920} />
);
