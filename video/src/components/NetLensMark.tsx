import React from "react";

interface NetLensMarkProps {
  size?: number;
}

export const NetLensMark: React.FC<NetLensMarkProps> = ({ size = 72 }) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id="nlBg" x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#16223B" />
          <stop offset="100%" stopColor="#090E1A" />
        </linearGradient>
        <linearGradient id="nlRing" x1="12" y1="10" x2="52" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#60A5FA" />
          <stop offset="52%" stopColor="#3B82F6" />
          <stop offset="100%" stopColor="#34D399" />
        </linearGradient>
        <linearGradient id="nlBar1" x1="20" y1="24" x2="42" y2="24" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#93C5FD" />
          <stop offset="100%" stopColor="#3B82F6" />
        </linearGradient>
        <linearGradient id="nlBar2" x1="25" y1="32" x2="46" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#60A5FA" />
          <stop offset="100%" stopColor="#34D399" />
        </linearGradient>
      </defs>

      <rect
        x="2"
        y="2"
        width="60"
        height="60"
        rx="16"
        fill="url(#nlBg)"
        stroke="rgba(148,163,184,0.22)"
        strokeWidth="1.5"
      />
      <circle
        cx="32"
        cy="32"
        r="21"
        stroke="url(#nlRing)"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeDasharray="104 28"
        transform="rotate(-38 32 32)"
      />
      <circle cx="32" cy="32" r="15.5" stroke="rgba(148,163,184,0.16)" strokeWidth="1" />
      <rect x="20" y="22.5" width="18" height="4" rx="2" fill="url(#nlBar1)" />
      <rect x="25" y="30" width="20" height="4" rx="2" fill="url(#nlBar2)" />
      <rect x="22" y="37.5" width="14" height="4" rx="2" fill="#34D399" />
      <circle cx="45.5" cy="20.5" r="2.6" fill="#34D399" />
    </svg>
  );
};
