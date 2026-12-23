"use client";

export default function MountainBackground() {
  return (
    <div className="mountain-scene" aria-hidden="true">
      <svg
        className="mountain-art"
        viewBox="0 0 1600 520"
        preserveAspectRatio="xMidYMid slice"
      >
        <defs>
          <linearGradient id="ds-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#102F26" />
            <stop offset="48%" stopColor="#496B53" />
            <stop offset="100%" stopColor="#B69B75" />
          </linearGradient>

          <linearGradient id="ds-far" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#B5B69A" />
            <stop offset="100%" stopColor="#75866D" />
          </linearGradient>

          <linearGradient id="ds-mid" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#71866A" />
            <stop offset="100%" stopColor="#345846" />
          </linearGradient>

          <linearGradient id="ds-front" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#315440" />
            <stop offset="100%" stopColor="#102F26" />
          </linearGradient>

          <radialGradient id="ds-sun-glow">
            <stop offset="0%" stopColor="#F0DDB6" stopOpacity=".55" />
            <stop offset="100%" stopColor="#F0DDB6" stopOpacity="0" />
          </radialGradient>
        </defs>

        <rect width="1600" height="520" fill="url(#ds-sky)" />

        <circle cx="1190" cy="150" r="190" fill="url(#ds-sun-glow)" />
        <circle cx="1190" cy="150" r="48" fill="#E9D7B2" opacity=".58" />

        <g className="mountain-far">
          <path
            d="M0 300 L180 170 L310 260 L470 120 L650 280 L820 155 L1010 275 L1190 130 L1390 270 L1510 180 L1600 250 L1600 520 L0 520Z"
            fill="url(#ds-far)"
            opacity=".78"
          />
        </g>

        <g className="mountain-middle">
          <path
            d="M0 350 L170 250 L330 330 L510 205 L690 350 L900 220 L1080 340 L1260 215 L1440 330 L1600 235 L1600 520 L0 520Z"
            fill="url(#ds-mid)"
          />
        </g>

        <path
          d="M0 390 Q180 310 350 380 T700 360 T1050 375 T1400 340 T1600 365 L1600 520 L0 520Z"
          fill="url(#ds-front)"
        />

        <g fill="none" stroke="#E8D6B2" opacity=".22">
          <path
            d="M0 425 Q250 340 500 420 T1000 410 T1600 390"
            strokeWidth="2"
          />
          <path
            d="M0 455 Q250 380 500 450 T1000 440 T1600 420"
            strokeWidth="1.5"
          />
        </g>
      </svg>

      <div className="mountain-overlay" />
    </div>
  );
}