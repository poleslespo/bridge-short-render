import { Composition } from "remotion";
import { Ep46CimunturShort, EP46_FRAMES } from "./videos/ep46cimuntur/Ep46Cimuntur";
export const Ep46CimunturRoot: React.FC = () => (
  <Composition id="Ep46Cimuntur" component={Ep46CimunturShort} durationInFrames={EP46_FRAMES} fps={30} width={1080} height={1920} />
);
