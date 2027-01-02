import React from "react";
import {
  AbsoluteFill,
  Audio,
  Img,
  Sequence,
  interpolate,
  staticFile,
  useCurrentFrame,
} from "remotion";
import { SceneIntro } from "./scenes/SceneIntro";
import { SceneOutro } from "./scenes/SceneOutro";
import { ScenePrivacy } from "./scenes/ScenePrivacy";
import { SceneSqlTree } from "./scenes/SceneSqlTree";
import { SceneWaterfall } from "./scenes/SceneWaterfall";

export const NetLensLaunch: React.FC = () => {
  const frame = useCurrentFrame();

  // Gentle cinematic Ken Burns motion on the moody nocturnal fjord backdrop
  const bgScale = interpolate(frame, [0, 1500], [1.0, 1.09], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const bgY = interpolate(frame, [0, 1500], [0, -22], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Subtle chapter progress bar at very bottom edge
  const progressPct = interpolate(frame, [0, 1500], [0, 100], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill style={{ backgroundColor: "#05080F", overflow: "hidden" }}>
      {/* Chill lo-fi ambient stereo audio track */}
      <Audio src={staticFile("chill-ambient.wav")} volume={0.88} />

      {/* Nocturnal atmospheric backdrop */}
      <AbsoluteFill
        style={{
          transform: `scale(${bgScale}) translateY(${bgY}px)`,
          opacity: 0.34,
        }}
      >
        <Img
          src={staticFile("landing-backdrop.jpg")}
          style={{ width: "100%", height: "100%", objectFit: "cover" }}
        />
      </AbsoluteFill>

      {/* Deep cinematic radial vignette + ambient azure/emerald top sheen */}
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(ellipse 80% 65% at 50% 42%, rgba(30, 58, 138, 0.16) 0%, rgba(5, 8, 15, 0.86) 70%, rgba(4, 6, 12, 0.96) 100%)",
        }}
      />

      {/* Subtle architectural dot grid */}
      <AbsoluteFill
        style={{
          backgroundImage:
            "radial-gradient(rgba(148, 163, 184, 0.12) 1px, transparent 1px)",
          backgroundSize: "38px 38px",
          opacity: 0.35,
        }}
      />

      {/* 5 choreographed scenes (25.0s total @ 60fps = 1,500 frames) */}
      <Sequence from={0} durationInFrames={210}>
        <SceneIntro />
      </Sequence>

      <Sequence from={210} durationInFrames={300}>
        <ScenePrivacy />
      </Sequence>

      <Sequence from={510} durationInFrames={330}>
        <SceneWaterfall />
      </Sequence>

      <Sequence from={840} durationInFrames={330}>
        <SceneSqlTree />
      </Sequence>

      <Sequence from={1170} durationInFrames={330}>
        <SceneOutro />
      </Sequence>

      {/* Hairline bottom timeline bar */}
      <div
        style={{
          position: "absolute",
          bottom: 0,
          left: 0,
          right: 0,
          height: 3,
          background: "rgba(255, 255, 255, 0.06)",
        }}
      >
        <div
          style={{
            height: "100%",
            width: `${progressPct}%`,
            background: "linear-gradient(90deg, #3B82F6 0%, #34D399 100%)",
          }}
        />
      </div>
    </AbsoluteFill>
  );
};
