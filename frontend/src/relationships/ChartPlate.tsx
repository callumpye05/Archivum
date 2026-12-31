import { memo } from "react";

// The scale and engraving stay still while the reader moves the graph.
export const ChartPlate = memo(function ChartPlate({
  width,
  height,
  compact,
}: {
  width: number;
  height: number;
  compact: boolean;
}) {
  const radius = Math.min(height * 0.46, width * 0.41);
  const x = width / 2,
    y = height / 2;
  return (
    <g aria-hidden="true" className="plate">
      <defs>
        <radialGradient id="halo">
          <stop stopColor="#f8d486" stopOpacity=".36" />
          <stop offset=".52" stopColor="#ddbd72" stopOpacity=".13" />
          <stop offset="1" stopColor="#ddbd72" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="enamel" cx=".35" cy=".2" r=".8">
          <stop stopColor="#407362" />
          <stop offset="1" stopColor="#113932" />
        </radialGradient>
        <marker
          id="tip"
          viewBox="0 0 12 12"
          markerWidth={compact ? 8 : 12}
          markerHeight={compact ? 8 : 12}
          refX="11"
          refY="6"
          orient="auto"
          markerUnits="userSpaceOnUse"
        >
          <path d="M0 1L11 6 0 11 3 6Z" fill="#ffe2a6" stroke="none" />
        </marker>
        <path id="corner" d="M0 31V0H31M0 16L16 0M5 5h3V8H5Z" />
        <g id="dial">
          <circle r="23" strokeDasharray="1 3.014" strokeWidth="2.5" />
          <circle r="26" strokeDasharray="29 11.84" strokeWidth="1.2" />
          <path d="M0-29l2 3-2 3-2-3Z M0 29l2-3-2-3-2 3Z M-29 0h6M29 0h-6" />
        </g>
      </defs>
      <g transform={`translate(${x} ${y})`}>
        <g className="meridians">
          <path d={`M-${x} 0H${x} M0 -${y}V${y}`} strokeDasharray="1 6" />
          {[0.35, 0.67, 1, 1.38, 1.9].map((k) => (
            <circle key={k} r={radius * k} />
          ))}
          <ellipse rx={x * 1.08} ry={y * 0.74} transform="rotate(-13)" />
          <ellipse
            rx={x * 1.08}
            ry={y * 0.74}
            transform="rotate(13)"
            strokeDasharray="3 5"
          />
          <circle r={radius * 1.39} strokeDasharray="1 5" strokeWidth="5" />
        </g>
        <g className="azimuth">
          <circle r={radius + 5} strokeDasharray="1 4" strokeWidth="3" />
          {Array.from({ length: 72 }, (_, i) => (
            <path
              key={i}
              transform={`rotate(${i * 5})`}
              d={`M0 ${-radius + 2}v-${i % 6 ? 8 : 16}`}
            />
          ))}
          <path d="M-15 0H15M0-15V15M0-6L6 0 0 6-6 0Z" />
        </g>
      </g>
      <g className="frame">
        <rect
          x="10"
          y="10"
          width={width - 20}
          height={height - 20}
          opacity=".35"
        />
        <use href="#corner" x="10" y="10" />
        <use
          href="#corner"
          transform={`translate(${width - 10} 10) scale(-1 1)`}
        />
        <use
          href="#corner"
          transform={`translate(10 ${height - 10}) scale(1 -1)`}
        />
        <use
          href="#corner"
          transform={`translate(${width - 10} ${height - 10}) scale(-1)`}
        />
        {width > 650 && (
          <>
            <path
              d={`M24 ${y - 32}v64M${width - 24} ${y - 32}v64`}
              strokeWidth="5"
              strokeDasharray="1 6"
            />
            <path d={`M19 ${y}h12m${width - 50} 0h12`} />
          </>
        )}
      </g>
    </g>
  );
});
