import { Composition } from "remotion";
import { Ep39Habib3dShort, EP39HABIB3D_FRAMES } from "./videos/ep39habib3d/Ep39Habib3d";
export const Ep39Habib3dRoot: React.FC = () => (
  <Composition id="Ep39Habib3d" component={Ep39Habib3dShort} durationInFrames={EP39HABIB3D_FRAMES} fps={30} width={1080} height={1920} />
);
