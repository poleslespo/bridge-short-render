import { Composition } from "remotion";
import { Contoh3dShort, CONTOH3D_FRAMES } from "./videos/contoh3d/Contoh3d";
export const Contoh3dRoot: React.FC = () => (
  <Composition id="Contoh3d" component={Contoh3dShort} durationInFrames={CONTOH3D_FRAMES} fps={30} width={1080} height={1920} />
);
