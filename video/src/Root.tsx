import React from "react";
import { Composition } from "remotion";
import { NetLensLaunch } from "./NetLensLaunch";

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="NetLensLaunch"
      component={NetLensLaunch}
      durationInFrames={1500}
      fps={60}
      width={1920}
      height={1080}
    />
  );
};
