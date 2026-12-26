import { Composition } from "remotion";
import { Ep40Cukur3dShort, EP40_3D_FRAMES } from "./videos/ep40cukur3d/Ep40Cukur3d";
export const Ep40Cukur3dRoot: React.FC = () => (
  <Composition id="Ep40Cukur3d" component={Ep40Cukur3dShort} durationInFrames={EP40_3D_FRAMES} fps={30} width={1080} height={1920} />
);
