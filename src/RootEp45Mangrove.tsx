import { Composition } from "remotion";
import { Ep45MangroveShort, EP45_FRAMES } from "./videos/ep45mangrove/Ep45Mangrove";
export const Ep45MangroveRoot: React.FC = () => (
  <Composition id="Ep45Mangrove" component={Ep45MangroveShort} durationInFrames={EP45_FRAMES} fps={30} width={1080} height={1920} />
);
