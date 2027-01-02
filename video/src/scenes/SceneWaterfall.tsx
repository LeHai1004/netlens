import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { FONT_MONO, FONT_SANS } from "./SceneIntro";

const SPANS = [
  {
    method: "GET",
    route: "/api/auth/me",
    status: 200,
    duration: "42 ms",
    offsetPct: 2,
    widthPct: 8,
    color: "#34D399",
    badge: "GOOD",
    badgeColor: "#6EE7B7",
    badgeBg: "rgba(16, 185, 129, 0.16)",
  },
  {
    method: "GET",
    route: "/api/orders?page=1&token=<REDACTED_QUERY>",
    status: 200,
    duration: "1,240 ms",
    offsetPct: 11,
    widthPct: 78,
    color: "#FB7185",
    badge: "N+1 SQL · 12×",
    badgeColor: "#FDA4AF",
    badgeBg: "rgba(244, 63, 94, 0.22)",
    highlight: true,
  },
  {
    method: "GET",
    route: "/api/recommendations",
    status: 200,
    duration: "480 ms",
    offsetPct: 36,
    widthPct: 34,
    color: "#FBBF24",
    badge: "DUPLICATE · 3×",
    badgeColor: "#FDE68A",
    badgeBg: "rgba(245, 158, 11, 0.18)",
  },
  {
    method: "POST",
    route: "/api/cart/checkout",
    status: 200,
    duration: "610 ms",
    offsetPct: 68,
    widthPct: 28,
    color: "#60A5FA",
    badge: "PAYLOAD 1.4 MB",
    badgeColor: "#93C5FD",
    badgeBg: "rgba(59, 130, 246, 0.18)",
  },
];

export const SceneWaterfall: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const enter = spring({
    frame,
    fps,
    config: { damping: 18, stiffness: 110 },
  });

  const exit = interpolate(frame, [300, 330], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const calloutIn = spring({
    frame: frame - 118,
    fps,
    config: { damping: 16, stiffness: 130 },
  });

  const totalMs = Math.round(
    interpolate(frame, [16, 75], [0, 1240], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    })
  );

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        padding: "0 110px",
        fontFamily: FONT_SANS,
        opacity: enter * (1 - exit),
        transform: `translateY(${(1 - enter) * 26 - exit * 20}px) scale(${1 - exit * 0.02})`,
      }}
    >
      {/* Top header row */}
      <div
        style={{
          display: "flex",
          alignItems: "flex-end",
          justifyContent: "space-between",
          marginBottom: 34,
        }}
      >
        <div>
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 10,
              padding: "8px 18px",
              borderRadius: 999,
              background: "rgba(244, 63, 94, 0.15)",
              border: "1px solid rgba(251, 113, 133, 0.36)",
              color: "#FDA4AF",
              fontFamily: FONT_MONO,
              fontSize: 17,
              marginBottom: 18,
            }}
          >
            02 / DETERMINISTIC RULE ENGINE
          </div>
          <h2
            style={{
              margin: 0,
              fontSize: 64,
              fontWeight: 800,
              lineHeight: 1.06,
              letterSpacing: "-0.03em",
              color: "#F8FAFC",
            }}
          >
            Spot N+1 loops &amp; heavy payloads.
          </h2>
        </div>

        {/* 3 crisp KPI pills */}
        <div style={{ display: "flex", gap: 16 }}>
          {[
            { label: "REQUESTS", val: "7", color: "#F8FAFC" },
            { label: "CRITICAL SPAN", val: `${totalMs} ms`, color: "#FB7185" },
            { label: "FINDINGS", val: "3 issues", color: "#FBBF24" },
          ].map((kpi) => (
            <div
              key={kpi.label}
              style={{
                padding: "14px 24px",
                borderRadius: 16,
                background: "rgba(13, 18, 30, 0.86)",
                border: "1px solid rgba(255, 255, 255, 0.12)",
                minWidth: 196,
                whiteSpace: "nowrap",
              }}
            >
              <div style={{ fontFamily: FONT_MONO, fontSize: 13, color: "#94A3B8" }}>
                {kpi.label}
              </div>
              <div
                style={{
                  marginTop: 4,
                  fontFamily: FONT_MONO,
                  fontSize: 28,
                  fontWeight: 800,
                  color: kpi.color,
                }}
              >
                {kpi.val}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Main floating Waterfall Card */}
      <div
        style={{
          position: "relative",
          borderRadius: 24,
          background:
            "linear-gradient(180deg, rgba(16, 23, 39, 0.94) 0%, rgba(10, 14, 24, 0.96) 100%)",
          border: "1px solid rgba(255, 255, 255, 0.13)",
          boxShadow:
            "0 36px 90px -16px rgba(0, 0, 0, 0.82), inset 0 1px 0 rgba(255, 255, 255, 0.14)",
          padding: 34,
        }}
      >
        {/* Timeline scale ruler */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            paddingLeft: 530,
            paddingBottom: 16,
            marginBottom: 18,
            borderBottom: "1px solid rgba(255, 255, 255, 0.08)",
            fontFamily: FONT_MONO,
            fontSize: 15,
            color: "#64748B",
          }}
        >
          <span>0 ms</span>
          <span>400 ms</span>
          <span>800 ms</span>
          <span>1,200 ms</span>
          <span>1,600 ms</span>
        </div>

        {/* Waterfall rows */}
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {SPANS.map((span, idx) => {
            const barProgress = spring({
              frame: frame - (24 + idx * 14),
              fps,
              config: { damping: 20, stiffness: 95 },
            });

            return (
              <div
                key={span.route}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 24,
                  padding: "16px 20px",
                  borderRadius: 14,
                  background: span.highlight
                    ? "rgba(244, 63, 94, 0.1)"
                    : "rgba(15, 23, 42, 0.55)",
                  border: span.highlight
                    ? "1px solid rgba(251, 113, 133, 0.36)"
                    : "1px solid rgba(255, 255, 255, 0.07)",
                }}
              >
                {/* Method + Route */}
                <div style={{ width: 500, display: "flex", alignItems: "center", gap: 12 }}>
                  <span
                    style={{
                      padding: "4px 10px",
                      borderRadius: 6,
                      background: "rgba(59, 130, 246, 0.18)",
                      color: "#93C5FD",
                      fontFamily: FONT_MONO,
                      fontSize: 14,
                      fontWeight: 700,
                    }}
                  >
                    {span.method}
                  </span>
                  <span
                    style={{
                      fontFamily: FONT_MONO,
                      fontSize: 17,
                      color: "#E2E8F0",
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                    }}
                  >
                    {span.route}
                  </span>
                </div>

                {/* Waterfall Bar Track */}
                <div
                  style={{
                    flex: 1,
                    height: 22,
                    borderRadius: 999,
                    background: "rgba(2, 6, 23, 0.65)",
                    position: "relative",
                    overflow: "hidden",
                  }}
                >
                  <div
                    style={{
                      position: "absolute",
                      top: 3,
                      bottom: 3,
                      left: `${span.offsetPct}%`,
                      width: `${span.widthPct * barProgress}%`,
                      borderRadius: 999,
                      background: span.color,
                      boxShadow: span.highlight
                        ? "0 0 20px rgba(251, 113, 133, 0.55)"
                        : "none",
                    }}
                  />
                </div>

                {/* Duration & Finding Badge */}
                <div
                  style={{
                    width: 270,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "flex-end",
                    gap: 14,
                  }}
                >
                  <span
                    style={{
                      fontFamily: FONT_MONO,
                      fontSize: 17,
                      fontWeight: 700,
                      color: span.highlight ? "#FDA4AF" : "#CBD5E1",
                    }}
                  >
                    {span.duration}
                  </span>
                  <span
                    style={{
                      padding: "5px 12px",
                      borderRadius: 8,
                      background: span.badgeBg,
                      color: span.badgeColor,
                      fontFamily: FONT_MONO,
                      fontSize: 14,
                      fontWeight: 700,
                      whiteSpace: "nowrap",
                    }}
                  >
                    {span.badge}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Floating Inspector Callout popping out bottom-right */}
        <div
          style={{
            marginTop: 24,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "20px 26px",
            borderRadius: 16,
            background: "rgba(244, 63, 94, 0.12)",
            border: "1px solid rgba(251, 113, 133, 0.35)",
            opacity: calloutIn,
            transform: `translateY(${(1 - calloutIn) * 20}px)`,
          }}
        >
          <div>
            <div
              style={{
                fontFamily: FONT_MONO,
                fontSize: 15,
                fontWeight: 700,
                color: "#FDA4AF",
                marginBottom: 6,
              }}
            >
              CRITICAL · N_PLUS_ONE_SQL DETECTED (12 REPEATED QUERIES)
            </div>
            <div
              style={{
                fontFamily: FONT_MONO,
                fontSize: 19,
                color: "#F8FAFC",
              }}
            >
              SELECT * FROM order_items WHERE order_id = ?{" "}
              <span style={{ color: "#94A3B8" }}>→ batch with WHERE order_id IN (...)</span>
            </div>
          </div>
          <div
            style={{
              padding: "10px 18px",
              borderRadius: 12,
              background: "rgba(15, 23, 42, 0.85)",
              border: "1px solid rgba(255, 255, 255, 0.12)",
              fontFamily: FONT_MONO,
              fontSize: 16,
              color: "#6EE7B7",
              whiteSpace: "nowrap",
            }}
          >
            100% Local · Rule Engine
          </div>
        </div>
      </div>
    </div>
  );
};
