import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { NetLensMark } from "../components/NetLensMark";
import { FONT_MONO, FONT_SANS } from "./SceneIntro";

const STATS = [
  { value: "0 Bytes", label: "Sent during analysis" },
  { value: "4 Engines", label: "PG · MSSQL · MySQL · SQLite" },
  { value: "6 Stacks", label: "Local Live Stream Middleware" },
  { value: "117 Tests", label: "Pure TS Core & Security" },
];

export const SceneOutro: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const enter = spring({
    frame,
    fps,
    config: { damping: 18, stiffness: 105 },
  });

  const statsIn = spring({
    frame: frame - 34,
    fps,
    config: { damping: 18, stiffness: 115 },
  });

  const ctaIn = spring({
    frame: frame - 64,
    fps,
    config: { damping: 16, stiffness: 120 },
  });

  // Gentle fade-out on the very last 20 frames for a graceful loop/end
  const endFade = interpolate(frame, [306, 330], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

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
        opacity: enter * endFade,
        transform: `scale(${0.96 + enter * 0.04})`,
      }}
    >
      {/* Logo lockup */}
      <div style={{ display: "flex", alignItems: "center", gap: 26, marginBottom: 26 }}>
        <div style={{ position: "relative" }}>
          <div
            style={{
              position: "absolute",
              inset: -28,
              borderRadius: "50%",
              background:
                "radial-gradient(circle, rgba(59,130,246,0.34) 0%, rgba(52,211,153,0.14) 48%, transparent 72%)",
            }}
          />
          <div style={{ position: "relative" }}>
            <NetLensMark size={92} />
          </div>
        </div>
        <span
          style={{
            fontSize: 88,
            fontWeight: 800,
            letterSpacing: "-0.04em",
            color: "#F8FAFC",
          }}
        >
          NetLens
        </span>
      </div>

      <p
        style={{
          margin: 0,
          fontSize: 30,
          color: "#CBD5E1",
          textAlign: "center",
          maxWidth: 1180,
        }}
      >
        Local-First HAR &amp; Multi-DB SQL Observability. Free, Zero-Auth, MIT Open Source.
      </p>

      {/* 4 verified proof cards */}
      <div
        style={{
          marginTop: 48,
          display: "grid",
          gridTemplateColumns: "repeat(4, 1fr)",
          gap: 20,
          width: 1360,
          opacity: statsIn,
          transform: `translateY(${(1 - statsIn) * 24}px)`,
        }}
      >
        {STATS.map((item) => (
          <div
            key={item.value}
            style={{
              padding: "24px 26px",
              borderRadius: 20,
              background: "rgba(13, 18, 30, 0.84)",
              border: "1px solid rgba(255, 255, 255, 0.12)",
              boxShadow: "0 20px 50px rgba(0, 0, 0, 0.5)",
              textAlign: "center",
            }}
          >
            <div
              style={{
                fontFamily: FONT_MONO,
                fontSize: 32,
                fontWeight: 800,
                background: "linear-gradient(95deg, #93C5FD 0%, #34D399 100%)",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
              }}
            >
              {item.value}
            </div>
            <div style={{ marginTop: 8, fontSize: 17, color: "#94A3B8" }}>{item.label}</div>
          </div>
        ))}
      </div>

      {/* CTA & URLs */}
      <div
        style={{
          marginTop: 48,
          display: "flex",
          alignItems: "center",
          gap: 22,
          opacity: ctaIn,
          transform: `translateY(${(1 - ctaIn) * 20}px)`,
        }}
      >
        <div
          style={{
            padding: "18px 34px",
            borderRadius: 999,
            background: "#F8FAFC",
            color: "#090E1A",
            fontSize: 22,
            fontWeight: 800,
            letterSpacing: "-0.01em",
            boxShadow: "0 18px 46px rgba(248, 250, 252, 0.18)",
          }}
        >
          netlens-three.vercel.app →
        </div>
        <div
          style={{
            padding: "18px 30px",
            borderRadius: 999,
            background: "rgba(15, 23, 42, 0.86)",
            border: "1px solid rgba(255, 255, 255, 0.16)",
            color: "#E2E8F0",
            fontFamily: FONT_MONO,
            fontSize: 20,
            fontWeight: 600,
          }}
        >
          github.com/LeHai1004/netlens
        </div>
      </div>
    </div>
  );
};
