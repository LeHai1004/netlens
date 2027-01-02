import { ImageResponse } from 'next/og';

export const alt =
  'NetLens — Local-First HAR & Multi-DB SQL Observability';

export const size = {
  width: 1200,
  height: 630,
};

export const contentType = 'image/png';

const PILLARS = [
  { label: 'Privacy Redaction Proof', detail: '5 local secret rules · 0 bytes sent' },
  { label: 'HTTP Waterfall & Rules', detail: 'N+1 SQL · Duplicates · Slow TTFB' },
  { label: '4 SQL Engines', detail: 'PostgreSQL · SQL Server · MySQL · SQLite' },
  { label: 'Local Live Stream', detail: 'Dev Collector + 6 backend stacks' },
] as const;

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '54px 60px',
          background:
            'radial-gradient(circle at 12% 14%, rgba(37, 99, 235, 0.28) 0%, rgba(9, 11, 16, 0) 48%), radial-gradient(circle at 88% 88%, rgba(16, 185, 129, 0.2) 0%, rgba(9, 11, 16, 0) 45%), #090b10',
          color: '#f4f4f5',
          fontFamily: 'system-ui, -apple-system, Segoe UI, sans-serif',
          border: '1px solid #1e293b',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
            <div
              style={{
                width: 60,
                height: 60,
                borderRadius: 15,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: 'linear-gradient(135deg, #172b56 0%, #0b1020 100%)',
                border: '2px solid rgba(59, 130, 246, 0.5)',
              }}
            >
              <svg
                width="44"
                height="44"
                viewBox="0 0 32 32"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  d="M 6.1 18.47 A 10.2 10.2 0 0 1 23.34 8.91"
                  stroke="#60a5fa"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
                <path
                  d="M 25.9 13.53 A 10.2 10.2 0 0 1 8.66 23.09"
                  stroke="#34d399"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
                <rect x="9.6" y="10.7" width="7.2" height="2.4" rx="1.2" fill="#93c5fd" />
                <rect x="11.6" y="14.8" width="10.8" height="2.4" rx="1.2" fill="#38bdf8" />
                <rect x="15.0" y="18.9" width="7.4" height="2.4" rx="1.2" fill="#34d399" />
              </svg>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <span
                style={{
                  fontSize: 34,
                  fontWeight: 800,
                  letterSpacing: '-0.03em',
                  color: '#ffffff',
                }}
              >
                NetLens
              </span>
              <span style={{ fontSize: 16, color: '#94a3b8' }}>
                70% Deterministic Engine · 30% Compact AI Diagnosis
              </span>
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              padding: '10px 18px',
              borderRadius: 999,
              background: 'rgba(16, 185, 129, 0.12)',
              border: '1px solid rgba(52, 211, 153, 0.35)',
              color: '#6ee7b7',
              fontSize: 18,
              fontWeight: 600,
            }}
          >
            <div
              style={{
                width: 10,
                height: 10,
                borderRadius: 999,
                background: '#34d399',
              }}
            />
            Local-First · 0 Bytes Uploaded
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 18,
            marginTop: 10,
          }}
        >
          <div
            style={{
              fontSize: 56,
              fontWeight: 800,
              lineHeight: 1.1,
              letterSpacing: '-0.035em',
              color: '#f8fafc',
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <span>Local-First HAR &amp; Multi-DB</span>
            <span style={{ color: '#60a5fa' }}>SQL Performance Observability</span>
          </div>
          <div
            style={{
              fontSize: 23,
              lineHeight: 1.4,
              color: '#94a3b8',
              maxWidth: 960,
            }}
          >
            Analyze Chrome DevTools .har traces and SQL execution plans in your
            browser Web Worker with deterministic secret redaction and instant
            bottleneck detection.
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div style={{ display: 'flex', gap: 14 }}>
            {PILLARS.map((item) => (
              <div
                key={item.label}
                style={{
                  flex: 1,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                  padding: '14px 16px',
                  borderRadius: 12,
                  background: 'rgba(20, 27, 43, 0.9)',
                  border: '1px solid rgba(59, 130, 246, 0.24)',
                }}
              >
                <span
                  style={{
                    fontSize: 16,
                    fontWeight: 700,
                    color: '#e2e8f0',
                  }}
                >
                  {item.label}
                </span>
                <span style={{ fontSize: 13, color: '#94a3b8' }}>
                  {item.detail}
                </span>
              </div>
            ))}
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              fontSize: 16,
              color: '#64748b',
            }}
          >
            <span>github.com/LeHai1004/netlens</span>
            <span>MIT Open Source · Next.js · TypeScript · Web Worker</span>
          </div>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
