import { Composition } from "remotion";
import { Ep39HabibShort, EP39_FRAMES } from "./videos/ep39habib/Ep39Habib";
export const Ep39HabibRoot: React.FC = () => (
  <Composition id="Ep39Habib" component={Ep39HabibShort} durationInFrames={EP39_FRAMES} fps={30} width={1080} height={1920} />
);
