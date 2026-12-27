import { Composition } from "remotion";
import { Ep44KakiPalsuShort, EP44_FRAMES } from "./videos/ep44kakipalsu/Ep44KakiPalsu";
export const Ep44KakiPalsuRoot: React.FC = () => (
  <Composition id="Ep44KakiPalsu" component={Ep44KakiPalsuShort} durationInFrames={EP44_FRAMES} fps={30} width={1080} height={1920} />
);
