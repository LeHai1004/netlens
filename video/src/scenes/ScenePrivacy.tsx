import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { FONT_MONO, FONT_SANS } from "./SceneIntro";

const ROWS = [
  {
    field: "headers.authorization",
    raw: "Bearer eyJhbGciOiJIUzI1NiJ9.eyJ1c2VyIjoxfQ.sig",
    clean: "<REDACTED_JWT>",
    rule: "JWT / Bearer",
  },
  {
    field: "headers.cookie",
    raw: "session_id=live_987654; csrf_token=c41f02a",
    clean: "<REDACTED_COOKIE>",
    rule: "Session Cookie",
  },
  {
    field: "request.url",
    raw: "/api/orders?page=1&token=tok_live_98a7bc",
    clean: "/api/orders?page=1&token=<REDACTED_QUERY>",
    rule: "Query Token",
  },
  {
    field: "headers.x-api-key",
    raw: "sk_test_demo_0000000000",
    clean: "<REDACTED_API_KEY>",
    rule: "API Secret",
  },
];

export const ScenePrivacy: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const enter = spring({
    frame,
    fps,
    config: { damping: 18, stiffness: 110 },
  });

  const exit = interpolate(frame, [270, 300], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Laser scan sweeps across the 4 rows between frame 85 and frame 185
  const scanProgress = interpolate(frame, [85, 185], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const scanActive = frame >= 82 && frame <= 192;
  const scrubbedCount = Math.round(
    interpolate(frame, [88, 188], [0, 11], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    })
  );

  const badgePop = spring({
    frame: frame - 178,
    fps,
    config: { damping: 15, stiffness: 140 },
  });

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "0 110px",
        gap: 72,
        fontFamily: FONT_SANS,
        opacity: enter * (1 - exit),
        transform: `translateY(${(1 - enter) * 26 - exit * 20}px) scale(${1 - exit * 0.02})`,
      }}
    >
      {/* Left narrative column */}
      <div style={{ width: 620 }}>
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 10,
            padding: "8px 18px",
            borderRadius: 999,
            background: "rgba(16, 185, 129, 0.14)",
            border: "1px solid rgba(52, 211, 153, 0.35)",
            color: "#6EE7B7",
            fontFamily: FONT_MONO,
            fontSize: 17,
            marginBottom: 24,
          }}
        >
          01 / PRIVACY SHIELD
        </div>
        <h2
          style={{
            margin: 0,
            fontSize: 72,
            fontWeight: 800,
            lineHeight: 1.06,
            letterSpacing: "-0.03em",
            color: "#F8FAFC",
          }}
        >
          0 bytes leave your browser.
        </h2>
        <p
          style={{
            marginTop: 24,
            fontSize: 25,
            lineHeight: 1.5,
            color: "#94A3B8",
          }}
        >
          Every JWT, session cookie, query secret, and API key is scrubbed inside your
          browser&apos;s Web Worker in 1 ms—before you inspect or share.
        </p>

        {/* Live telemetry counter */}
        <div
          style={{
            marginTop: 38,
            display: "flex",
            gap: 20,
          }}
        >
          <div
            style={{
              padding: "18px 26px",
              borderRadius: 18,
              background: "rgba(11, 16, 28, 0.85)",
              border: "1px solid rgba(52, 211, 153, 0.25)",
              minWidth: 210,
            }}
          >
            <div style={{ fontSize: 15, color: "#94A3B8", fontFamily: FONT_MONO }}>
              SCRUBBED LOCALLY
            </div>
            <div
              style={{
                marginTop: 6,
                fontSize: 40,
                fontWeight: 800,
                color: "#34D399",
                fontFamily: FONT_MONO,
              }}
            >
              {scrubbedCount} fields
            </div>
          </div>

          <div
            style={{
              padding: "18px 26px",
              borderRadius: 18,
              background: "rgba(11, 16, 28, 0.85)",
              border: "1px solid rgba(255, 255, 255, 0.12)",
              minWidth: 210,
            }}
          >
            <div style={{ fontSize: 15, color: "#94A3B8", fontFamily: FONT_MONO }}>
              OUTBOUND NETWORK
            </div>
            <div
              style={{
                marginTop: 6,
                fontSize: 40,
                fontWeight: 800,
                color: "#F8FAFC",
                fontFamily: FONT_MONO,
              }}
            >
              0 B
            </div>
          </div>
        </div>
      </div>

      {/* Right floating specular Redaction Card */}
      <div style={{ position: "relative", flex: 1 }}>
        {/* Floating accent pill top-right */}
        <div
          style={{
            position: "absolute",
            top: -26,
            right: 28,
            zIndex: 10,
            padding: "10px 20px",
            borderRadius: 999,
            background: "rgba(6, 78, 59, 0.92)",
            border: "1px solid rgba(52, 211, 153, 0.48)",
            boxShadow: "0 14px 34px rgba(0, 0, 0, 0.55)",
            color: "#A7F3D0",
            fontFamily: FONT_MONO,
            fontSize: 16,
            fontWeight: 600,
            opacity: badgePop,
            transform: `translateY(${(1 - badgePop) * 14}px) scale(${0.9 + badgePop * 0.1})`,
          }}
        >
          ✓ Verified in DevTools Network: 0 requests
        </div>

        <div
          style={{
            position: "relative",
            overflow: "hidden",
            borderRadius: 24,
            background: "linear-gradient(180deg, rgba(16, 23, 39, 0.94) 0%, rgba(10, 14, 24, 0.96) 100%)",
            border: "1px solid rgba(255, 255, 255, 0.13)",
            boxShadow:
              "0 36px 90px -16px rgba(0, 0, 0, 0.8), inset 0 1px 0 rgba(255, 255, 255, 0.14)",
            padding: 32,
          }}
        >
          {/* Card Header */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              paddingBottom: 22,
              borderBottom: "1px solid rgba(255, 255, 255, 0.09)",
              marginBottom: 20,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <span style={{ width: 12, height: 12, borderRadius: "50%", background: "#FB7185" }} />
              <span style={{ width: 12, height: 12, borderRadius: "50%", background: "#FBBF24" }} />
              <span style={{ width: 12, height: 12, borderRadius: "50%", background: "#34D399" }} />
              <span
                style={{
                  marginLeft: 12,
                  fontFamily: FONT_MONO,
                  fontSize: 18,
                  color: "#CBD5E1",
                  fontWeight: 600,
                }}
              >
                Redaction Diff · slow-ecommerce.har
              </span>
            </div>

            <div
              style={{
                padding: "7px 16px",
                borderRadius: 999,
                fontFamily: FONT_MONO,
                fontSize: 15,
                fontWeight: 700,
                background:
                  scanProgress > 0.85
                    ? "rgba(16, 185, 129, 0.2)"
                    : "rgba(244, 63, 94, 0.18)",
                border:
                  scanProgress > 0.85
                    ? "1px solid rgba(52, 211, 153, 0.45)"
                    : "1px solid rgba(251, 113, 133, 0.42)",
                color: scanProgress > 0.85 ? "#6EE7B7" : "#FDA4AF",
              }}
            >
              {scanProgress > 0.85 ? "AFTER · SCRUBBED" : "BEFORE · RAW HAR"}
            </div>
          </div>

          {/* Rows container with animated emerald scan line */}
          <div style={{ position: "relative", display: "flex", flexDirection: "column", gap: 14 }}>
            {scanActive && (
              <div
                style={{
                  position: "absolute",
                  left: -16,
                  right: -16,
                  top: `${scanProgress * 100}%`,
                  height: 3,
                  background: "linear-gradient(90deg, transparent, #34D399, #6EE7B7, #34D399, transparent)",
                  boxShadow: "0 0 26px 6px rgba(52, 211, 153, 0.55)",
                  zIndex: 5,
                }}
              />
            )}

            {ROWS.map((row, idx) => {
              const rowThreshold = (idx + 0.5) / ROWS.length;
              const isScrubbed = scanProgress >= rowThreshold;
              const rowPop = spring({
                frame: frame - (95 + idx * 24),
                fps,
                config: { damping: 16, stiffness: 180 },
              });

              return (
                <div
                  key={row.field}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 18,
                    padding: "18px 22px",
                    borderRadius: 14,
                    background: isScrubbed
                      ? "rgba(16, 185, 129, 0.09)"
                      : "rgba(244, 63, 94, 0.08)",
                    border: isScrubbed
                      ? "1px solid rgba(52, 211, 153, 0.3)"
                      : "1px solid rgba(251, 113, 133, 0.25)",
                    transform: isScrubbed ? `scale(${0.985 + rowPop * 0.015})` : "scale(1)",
                  }}
                >
                  <div style={{ minWidth: 230 }}>
                    <div
                      style={{
                        fontFamily: FONT_MONO,
                        fontSize: 17,
                        color: "#94A3B8",
                      }}
                    >
                      {row.field}
                    </div>
                  </div>
                  <div
                    style={{
                      flex: 1,
                      fontFamily: FONT_MONO,
                      fontSize: 17,
                      fontWeight: 600,
                      color: isScrubbed ? "#6EE7B7" : "#FDA4AF",
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                    }}
                  >
                    {isScrubbed ? row.clean : row.raw}
                  </div>
                  <div
                    style={{
                      padding: "5px 12px",
                      borderRadius: 8,
                      background: "rgba(15, 23, 42, 0.85)",
                      border: "1px solid rgba(255, 255, 255, 0.1)",
                      color: "#CBD5E1",
                      fontSize: 14,
                      fontFamily: FONT_MONO,
                      whiteSpace: "nowrap",
                    }}
                  >
                    {row.rule}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
