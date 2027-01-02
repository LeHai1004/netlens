import { useId } from 'react';

interface NetLensLogoProps {
  className?: string;
}

export function NetLensLogo({ className = 'size-8' }: NetLensLogoProps) {
  const uid = useId().replace(/:/g, '');
  const bgId = `nl-bg-${uid}`;
  const borderId = `nl-bd-${uid}`;
  const topArcId = `nl-at-${uid}`;
  const botArcId = `nl-ab-${uid}`;
  const midBarId = `nl-bm-${uid}`;

  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient
          id={bgId}
          x1="2"
          y1="2"
          x2="30"
          y2="30"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#13203d" />
          <stop offset="100%" stopColor="#070b14" />
        </linearGradient>
        <linearGradient
          id={borderId}
          x1="1"
          y1="1"
          x2="31"
          y2="31"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#60a5fa" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#34d399" stopOpacity="0.45" />
        </linearGradient>
        <linearGradient
          id={topArcId}
          x1="6"
          y1="18"
          x2="24"
          y2="8"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#3b82f6" />
          <stop offset="100%" stopColor="#93c5fd" />
        </linearGradient>
        <linearGradient
          id={botArcId}
          x1="26"
          y1="13"
          x2="9"
          y2="24"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#38bdf8" />
          <stop offset="100%" stopColor="#34d399" />
        </linearGradient>
        <linearGradient
          id={midBarId}
          x1="11.6"
          y1="16"
          x2="22.4"
          y2="16"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#60a5fa" />
          <stop offset="100%" stopColor="#38bdf8" />
        </linearGradient>
      </defs>
      <rect
        x="1"
        y="1"
        width="30"
        height="30"
        rx="8"
        fill={`url(#${bgId})`}
        stroke={`url(#${borderId})`}
        strokeWidth="1.25"
      />
      <path
        d="M 6.1 18.47 A 10.2 10.2 0 0 1 23.34 8.91"
        stroke={`url(#${topArcId})`}
        strokeWidth="2.15"
        strokeLinecap="round"
      />
      <path
        d="M 25.9 13.53 A 10.2 10.2 0 0 1 8.66 23.09"
        stroke={`url(#${botArcId})`}
        strokeWidth="2.15"
        strokeLinecap="round"
      />
      <rect x="9.6" y="10.7" width="7.2" height="2.4" rx="1.2" fill="#93c5fd" />
      <rect
        x="11.6"
        y="14.8"
        width="10.8"
        height="2.4"
        rx="1.2"
        fill={`url(#${midBarId})`}
      />
      <rect x="15.0" y="18.9" width="7.4" height="2.4" rx="1.2" fill="#34d399" />
    </svg>
  );
}
