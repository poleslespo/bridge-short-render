import { Composition } from "remotion";
import { Ep37HelaShort, EP37_FRAMES } from "./videos/ep37hela/Ep37Hela";

export const Ep37Root: React.FC = () => (
  <Composition
    id="Ep37Hela"
    component={Ep37HelaShort}
    durationInFrames={EP37_FRAMES}
    fps={30}
    width={1080}
    height={1920}
  />
);
