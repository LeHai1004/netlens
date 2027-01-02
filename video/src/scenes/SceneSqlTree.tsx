import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { FONT_MONO, FONT_SANS } from "./SceneIntro";

const ENGINES = ["PostgreSQL", "SQL Server", "MySQL / MariaDB", "SQLite"];

export const SceneSqlTree: React.FC = () => {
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

  const nodeRoot = spring({ frame: frame - 18, fps, config: { damping: 18, stiffness: 130 } });
  const edgeDraw = interpolate(frame, [36, 76], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const nodeLeft = spring({ frame: frame - 54, fps, config: { damping: 16, stiffness: 125 } });
  const nodeRight = spring({ frame: frame - 68, fps, config: { damping: 16, stiffness: 125 } });
  const aiPill = spring({ frame: frame - 135, fps, config: { damping: 16, stiffness: 135 } });

  // Subtle breathing pulse on the critical Seq Scan node
  const pulse = 0.5 + 0.5 * Math.sin((frame / fps) * Math.PI * 2.4);

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "0 110px",
        gap: 68,
        fontFamily: FONT_SANS,
        opacity: enter * (1 - exit),
        transform: `translateY(${(1 - enter) * 26 - exit * 20}px) scale(${1 - exit * 0.02})`,
      }}
    >
      {/* Left column */}
      <div style={{ width: 610 }}>
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 10,
            padding: "8px 18px",
            borderRadius: 999,
            background: "rgba(59, 130, 246, 0.16)",
            border: "1px solid rgba(96, 165, 250, 0.36)",
            color: "#93C5FD",
            fontFamily: FONT_MONO,
            fontSize: 17,
            marginBottom: 22,
          }}
        >
          03 / MULTI-DB SQL TREE + AI
        </div>

        <h2
          style={{
            margin: 0,
            fontSize: 66,
            fontWeight: 800,
            lineHeight: 1.06,
            letterSpacing: "-0.03em",
            color: "#F8FAFC",
          }}
        >
          4 SQL engines. One visual tree.
        </h2>

        <p
          style={{
            marginTop: 22,
            fontSize: 24,
            lineHeight: 1.5,
            color: "#94A3B8",
          }}
        >
          Drop JSON, .sqlplan XML, or CLI query plans. NetLens maps every scan, join, and row
          mismatch—then optionally compresses findings by 99.6% for AI root-cause diagnosis.
        </p>

        {/* 4 DB engine chips lighting up sequentially */}
        <div style={{ marginTop: 32, display: "flex", flexWrap: "wrap", gap: 12 }}>
          {ENGINES.map((db, idx) => {
            const chipOn = spring({
              frame: frame - (20 + idx * 14),
              fps,
              config: { damping: 16, stiffness: 150 },
            });
            return (
              <div
                key={db}
                style={{
                  padding: "10px 18px",
                  borderRadius: 12,
                  background: "rgba(15, 23, 42, 0.85)",
                  border: "1px solid rgba(96, 165, 250, 0.34)",
                  color: "#E2E8F0",
                  fontFamily: FONT_MONO,
                  fontSize: 16,
                  fontWeight: 600,
                  opacity: chipOn,
                  transform: `translateY(${(1 - chipOn) * 14}px)`,
                }}
              >
                {db}
              </div>
            );
          })}
        </div>

        {/* AI Compression callout */}
        <div
          style={{
            marginTop: 32,
            padding: "20px 24px",
            borderRadius: 18,
            background: "rgba(16, 185, 129, 0.1)",
            border: "1px solid rgba(52, 211, 153, 0.32)",
            opacity: aiPill,
            transform: `translateY(${(1 - aiPill) * 20}px)`,
          }}
        >
          <div style={{ fontFamily: FONT_MONO, fontSize: 14, color: "#6EE7B7", fontWeight: 700 }}>
            OPTIONAL AI COMPRESSION PIPELINE
          </div>
          <div
            style={{
              marginTop: 8,
              display: "flex",
              alignItems: "center",
              gap: 14,
              fontFamily: FONT_MONO,
              fontSize: 22,
              fontWeight: 700,
              color: "#F8FAFC",
            }}
          >
            <span style={{ color: "#94A3B8" }}>50 KB Trace</span>
            <span style={{ color: "#34D399" }}>→</span>
            <span style={{ color: "#34D399" }}>~180 tokens</span>
            <span
              style={{
                padding: "4px 10px",
                borderRadius: 8,
                background: "rgba(16, 185, 129, 0.22)",
                color: "#6EE7B7",
                fontSize: 15,
              }}
            >
              -99.6%
            </span>
          </div>
        </div>
      </div>

      {/* Right visual SQL Execution Plan Graph Card */}
      <div
        style={{
          flex: 1,
          borderRadius: 24,
          background:
            "linear-gradient(180deg, rgba(16, 23, 39, 0.94) 0%, rgba(10, 14, 24, 0.96) 100%)",
          border: "1px solid rgba(255, 255, 255, 0.13)",
          boxShadow:
            "0 36px 90px -16px rgba(0, 0, 0, 0.82), inset 0 1px 0 rgba(255, 255, 255, 0.14)",
          padding: 36,
          position: "relative",
          height: 610,
        }}
      >
        {/* Top bar inside canvas */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 14,
          }}
        >
          <span style={{ fontFamily: FONT_MONO, fontSize: 17, color: "#CBD5E1", fontWeight: 600 }}>
            EXPLAIN ANALYZE Tree · React Flow
          </span>
          <span
            style={{
              padding: "6px 14px",
              borderRadius: 999,
              background: "rgba(59, 130, 246, 0.18)",
              border: "1px solid rgba(96, 165, 250, 0.4)",
              color: "#93C5FD",
              fontFamily: FONT_MONO,
              fontSize: 14,
              fontWeight: 700,
            }}
          >
            AUTO-DETECTED: POSTGRESQL
          </span>
        </div>

        {/* SVG Edges layer — aligned to card center */}
        <svg
          width="100%"
          height="500"
          viewBox="0 0 1000 500"
          preserveAspectRatio="none"
          style={{ position: "absolute", top: 76, left: 0, right: 0, pointerEvents: "none" }}
        >
          <path
            d="M 500 128 C 500 205, 255 190, 255 270"
            fill="none"
            stroke="#FB7185"
            strokeWidth="3.2"
            strokeDasharray="380"
            strokeDashoffset={380 * (1 - edgeDraw)}
          />
          <path
            d="M 500 128 C 500 205, 745 190, 745 270"
            fill="none"
            stroke="#34D399"
            strokeWidth="2.8"
            strokeDasharray="380"
            strokeDashoffset={380 * (1 - edgeDraw)}
          />
        </svg>

        {/* Root Node: Hash Join */}
        <div
          style={{
            position: "absolute",
            top: 94,
            left: "50%",
            width: 390,
            padding: "20px 24px",
            borderRadius: 18,
            background: "rgba(15, 23, 42, 0.96)",
            border: "1.5px solid rgba(96, 165, 250, 0.55)",
            boxShadow: "0 18px 40px rgba(0, 0, 0, 0.5)",
            opacity: nodeRoot,
            transform: `translateX(-50%) scale(${0.92 + nodeRoot * 0.08})`,
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: 22, fontWeight: 700, color: "#F8FAFC" }}>Hash Join</span>
            <span style={{ fontFamily: FONT_MONO, fontSize: 18, fontWeight: 700, color: "#93C5FD" }}>
              184.6 ms
            </span>
          </div>
          <div style={{ marginTop: 8, fontFamily: FONT_MONO, fontSize: 15, color: "#94A3B8" }}>
            Hash Cond: (orders.user_id = users.id)
          </div>
        </div>

        {/* Left Child: Critical Seq Scan */}
        <div
          style={{
            position: "absolute",
            top: 344,
            left: 52,
            width: 410,
            padding: "22px 24px",
            borderRadius: 18,
            background: "rgba(31, 13, 22, 0.96)",
            border: `2px solid rgba(251, 113, 133, ${0.55 + pulse * 0.35})`,
            boxShadow: `0 22px 50px rgba(244, 63, 94, ${0.18 + pulse * 0.14})`,
            opacity: nodeLeft,
            transform: `translateY(${(1 - nodeLeft) * 24}px)`,
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: 22, fontWeight: 700, color: "#FFF1F2" }}>
              Seq Scan on orders
            </span>
            <span style={{ fontFamily: FONT_MONO, fontSize: 18, fontWeight: 800, color: "#FB7185" }}>
              171.2 ms
            </span>
          </div>
          <div style={{ marginTop: 10, fontFamily: FONT_MONO, fontSize: 15, color: "#FDA4AF" }}>
            Est 120 rows vs Actual 48,200 (401× mismatch)
          </div>
          <div style={{ marginTop: 12, display: "flex", gap: 8 }}>
            <span
              style={{
                padding: "4px 10px",
                borderRadius: 6,
                background: "rgba(244, 63, 94, 0.25)",
                color: "#FDA4AF",
                fontFamily: FONT_MONO,
                fontSize: 13,
                fontWeight: 700,
                whiteSpace: "nowrap",
              }}
            >
              SEQ_SCAN_HEAVY
            </span>
            <span
              style={{
                padding: "4px 10px",
                borderRadius: 6,
                background: "rgba(245, 158, 11, 0.22)",
                color: "#FDE68A",
                fontFamily: FONT_MONO,
                fontSize: 13,
                fontWeight: 700,
                whiteSpace: "nowrap",
              }}
            >
              ADD INDEX (status)
            </span>
          </div>
        </div>

        {/* Right Child: Healthy Index Scan */}
        <div
          style={{
            position: "absolute",
            top: 344,
            right: 52,
            width: 390,
            padding: "22px 24px",
            borderRadius: 18,
            background: "rgba(10, 26, 24, 0.94)",
            border: "1.5px solid rgba(52, 211, 153, 0.45)",
            boxShadow: "0 18px 40px rgba(0, 0, 0, 0.48)",
            opacity: nodeRight,
            transform: `translateY(${(1 - nodeRight) * 24}px)`,
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: 22, fontWeight: 700, color: "#ECFDF5" }}>
              Index Scan on users
            </span>
            <span style={{ fontFamily: FONT_MONO, fontSize: 18, fontWeight: 700, color: "#34D399" }}>
              1.2 ms
            </span>
          </div>
          <div style={{ marginTop: 10, fontFamily: FONT_MONO, fontSize: 15, color: "#A7F3D0" }}>
            Index Cond: (id = orders.user_id) · 320 rows
          </div>
          <div style={{ marginTop: 12 }}>
            <span
              style={{
                padding: "4px 10px",
                borderRadius: 6,
                background: "rgba(16, 185, 129, 0.2)",
                color: "#6EE7B7",
                fontFamily: FONT_MONO,
                fontSize: 13,
                fontWeight: 700,
              }}
            >
              INDEXED ACCESS · HEALTHY
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
