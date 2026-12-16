import { useId } from "react";
import type { OrbState } from "../types/sara";

interface SaraOrbProps {
  state: OrbState;
  size?: "sm" | "md" | "lg";
  label?: string;
}

const STATE_LABELS: Record<OrbState, string> = {
  idle: "Idle",
  listening: "Listening",
  processing: "Processing",
  responding: "Responding",
  disconnected: "Disconnected",
  error: "Error",
};

const SIZE_PX: Record<NonNullable<SaraOrbProps["size"]>, number> = {
  sm: 34,
  md: 84,
  lg: 132,
};

export function SaraOrb({ state, size = "lg", label }: SaraOrbProps) {
  const uid = useId().replace(/:/g, "");
  const px = SIZE_PX[size];
  const ariaLabel = label ?? `SARA Orb: ${STATE_LABELS[state]}`;

  return (
    <div
      className={`sara-orb sara-orb--${size} sara-orb--${state}`}
      role="img"
      aria-label={ariaLabel}
      title={ariaLabel}
    >
      <svg
        width={px}
        height={px}
        viewBox="0 0 160 156"
        fill="none"
        className="sara-orb-svg"
      >
        <defs>
          <linearGradient id={`${uid}-shell`} x1="80" y1="6" x2="80" y2="142" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F5F7FC" />
            <stop offset="45%" stopColor="#D3DAE7" />
            <stop offset="100%" stopColor="#8E97AA" />
          </linearGradient>
          <linearGradient id={`${uid}-shell-rim`} x1="80" y1="10" x2="80" y2="136" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#5C6475" stopOpacity="0.45" />
          </linearGradient>
          <radialGradient id={`${uid}-visor`} cx="50%" cy="38%" r="65%">
            <stop offset="0%" stopColor="#3B4250" />
            <stop offset="55%" stopColor="#1D222B" />
            <stop offset="100%" stopColor="#0D1016" />
          </radialGradient>
          <filter id={`${uid}-glow`} x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="4.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Ground shadow */}
        <ellipse
          cx="80"
          cy="147"
          rx="52"
          ry="6"
          className="sara-orb-shadow"
        />

        {/* Outer sculpted shell */}
        <path
          d="M80 10C41 10 14 35 14 78C14 106 27 125 49 128C63 130 70 125 80 125C90 125 97 130 111 128C133 125 146 106 146 78C146 35 119 10 80 10Z"
          fill={`url(#${uid}-shell)`}
          stroke={`url(#${uid}-shell-rim)`}
          strokeWidth="1.5"
        />

        {/* Inner smoked-glass visor */}
        <path
          d="M80 20C47 20 25 41 25 77C25 101 36 116 54 118C65 119 71 115 80 115C89 115 95 119 106 118C124 116 135 101 135 77C135 41 113 20 80 20Z"
          fill={`url(#${uid}-visor)`}
          stroke="rgba(255,255,255,0.16)"
          strokeWidth="1.2"
        />

        {/* Curved specular visor highlight */}
        <path
          d="M99 28C110 31 118 39 122 48"
          stroke="rgba(255,255,255,0.68)"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        <path
          d="M84 25C88 25 91 25.5 94 26.3"
          stroke="rgba(255,255,255,0.52)"
          strokeWidth="2.6"
          strokeLinecap="round"
        />

        {/* Luminous rectangular eyes */}
        <g filter={state === "disconnected" ? undefined : `url(#${uid}-glow)`}>
          <rect
            x="55"
            y="53"
            width="18"
            height="24"
            rx="2.5"
            className="sara-orb-eye sara-orb-eye--left"
          />
          <rect
            x="87"
            y="53"
            width="18"
            height="24"
            rx="2.5"
            className="sara-orb-eye sara-orb-eye--right"
          />
        </g>
      </svg>
    </div>
  );
}
