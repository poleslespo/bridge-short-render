import { Composition } from "remotion";
import { Ep32SampahShort, EP32_FRAMES } from "./videos/ep32sampah/Ep32Sampah";
export const Ep32Root: React.FC = () => (
  <Composition id="Ep32Sampah" component={Ep32SampahShort} durationInFrames={EP32_FRAMES} fps={30} width={1080} height={1920} />
);
