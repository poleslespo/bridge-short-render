import { Composition } from "remotion";
import { Ep39MangroveShort, EP39_FRAMES } from "./videos/ep39mangrove/Ep39Mangrove";
export const Ep39Root: React.FC = () => (
  <Composition id="Ep39Mangrove" component={Ep39MangroveShort} durationInFrames={EP39_FRAMES} fps={30} width={1080} height={1920} />
);
