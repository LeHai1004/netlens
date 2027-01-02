import { ImageResponse } from 'next/og';

export const size = {
  width: 180,
  height: 180,
};

export const contentType = 'image/png';

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: 42,
          background: 'linear-gradient(135deg, #13203d 0%, #070b14 100%)',
          border: '4px solid rgba(96, 165, 250, 0.5)',
        }}
      >
        <svg
          width="136"
          height="136"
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
    ),
    {
      ...size,
    }
  );
}
