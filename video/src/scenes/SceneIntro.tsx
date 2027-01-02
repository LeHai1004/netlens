import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { NetLensMark } from "../components/NetLensMark";

export const FONT_SANS =
  '"Segoe UI Variable Display", "Segoe UI", -apple-system, BlinkMacSystemFont, sans-serif';
export const FONT_MONO =
  '"Cascadia Mono", "Cascadia Code", Consolas, ui-monospace, monospace';

export const SceneIntro: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const logoScale = spring({
    frame: frame - 6,
    fps,
    config: { damping: 16, stiffness: 120, mass: 0.9 },
  });

  const badgeIn = spring({
    frame: frame - 18,
    fps,
    config: { damping: 18, stiffness: 130 },
  });

  const line1 = spring({
    frame: frame - 26,
    fps,
    config: { damping: 20, stiffness: 115 },
  });

  const line2 = spring({
    frame: frame - 38,
    fps,
    config: { damping: 20, stiffness: 115 },
  });

  const subIn = spring({
    frame: frame - 56,
    fps,
    config: { damping: 20, stiffness: 110 },
  });

  const pillsIn = spring({
    frame: frame - 74,
    fps,
    config: { damping: 18, stiffness: 115 },
  });

  // Smooth exit dissolve + slight forward scale
  const exitProgress = interpolate(frame, [182, 210], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const sceneOpacity = 1 - exitProgress;
  const sceneScale = interpolate(exitProgress, [0, 1], [1, 1.04]);

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: FONT_SANS,
        opacity: sceneOpacity,
        transform: `scale(${sceneScale})`,
      }}
    >
      {/* Top floating status pill */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 12,
          padding: "10px 22px",
          borderRadius: 999,
          background: "rgba(13, 18, 30, 0.78)",
          border: "1px solid rgba(255, 255, 255, 0.14)",
          boxShadow: "0 16px 40px rgba(0, 0, 0, 0.45)",
          marginBottom: 42,
          opacity: badgeIn,
          transform: `translateY(${(1 - badgeIn) * -18}px)`,
        }}
      >
        <span
          style={{
            width: 10,
            height: 10,
            borderRadius: "50%",
            background: "#34D399",
            boxShadow: "0 0 14px rgba(52, 211, 153, 0.85)",
          }}
        />
        <span
          style={{
            fontFamily: FONT_MONO,
            fontSize: 18,
            color: "#D1FAE5",
            letterSpacing: "0.02em",
          }}
        >
          LOCAL-FIRST OBSERVABILITY · 0 BYTES SENT
        </span>
      </div>

      {/* Brand mark + subtle halo */}
      <div
        style={{
          position: "relative",
          marginBottom: 34,
          transform: `scale(${0.75 + logoScale * 0.25})`,
          opacity: logoScale,
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: -38,
            borderRadius: "50%",
            background:
              "radial-gradient(circle, rgba(59,130,246,0.34) 0%, rgba(52,211,153,0.12) 45%, transparent 72%)",
          }}
        />
        <div style={{ position: "relative" }}>
          <NetLensMark size={104} />
        </div>
      </div>

      {/* Headline */}
      <div style={{ textAlign: "center", maxWidth: 1320 }}>
        <div
          style={{
            fontSize: 92,
            fontWeight: 800,
            lineHeight: 1.05,
            letterSpacing: "-0.035em",
            color: "#F8FAFC",
            opacity: line1,
            transform: `translateY(${(1 - line1) * 34}px)`,
          }}
        >
          Debug slow APIs &amp; SQL.
        </div>
        <div
          style={{
            fontSize: 92,
            fontWeight: 800,
            lineHeight: 1.08,
            letterSpacing: "-0.035em",
            background: "linear-gradient(95deg, #93C5FD 0%, #60A5FA 45%, #34D399 100%)",
            WebkitBackgroundClip: "text",
            WebkitTextFillColor: "transparent",
            opacity: line2,
            transform: `translateY(${(1 - line2) * 34}px)`,
          }}
        >
          Keep every secret local.
        </div>
      </div>

      {/* Subtitle */}
      <p
        style={{
          marginTop: 28,
          fontSize: 28,
          lineHeight: 1.48,
          color: "#CBD5E1",
          maxWidth: 920,
          textAlign: "center",
          fontWeight: 400,
          opacity: subIn,
          transform: `translateY(${(1 - subIn) * 20}px)`,
        }}
      >
        Parse Chrome HAR traces and multi-database EXPLAIN plans inside a browser Web Worker.
        Zero login. Zero raw telemetry upload.
      </p>

      {/* Feature chips */}
      <div
        style={{
          marginTop: 42,
          display: "flex",
          gap: 16,
          opacity: pillsIn,
          transform: `translateY(${(1 - pillsIn) * 18}px)`,
        }}
      >
        {["HAR Waterfall", "Privacy Redactor", "4 SQL Engines", "180-Token AI"].map((label) => (
          <div
            key={label}
            style={{
              padding: "11px 22px",
              borderRadius: 12,
              background: "rgba(15, 23, 42, 0.72)",
              border: "1px solid rgba(255, 255, 255, 0.11)",
              color: "#E2E8F0",
              fontSize: 19,
              fontWeight: 600,
              letterSpacing: "-0.01em",
            }}
          >
            {label}
          </div>
        ))}
      </div>
    </div>
  );
};
