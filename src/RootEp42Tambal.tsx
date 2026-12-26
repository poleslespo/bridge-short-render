import { Composition } from "remotion";
import { Ep42TambalShort, EP42_FRAMES } from "./videos/ep42tambal/Ep42Tambal";
export const Ep42TambalRoot: React.FC = () => (
  <Composition id="Ep42Tambal" component={Ep42TambalShort} durationInFrames={EP42_FRAMES} fps={30} width={1080} height={1920} />
);
