import React, { useEffect, useState } from 'react';

interface DataPoint {
  label: string;
  score: number;
}

const sampleData: DataPoint[] = [
  { label: 'Scan 1', score: 62 },
  { label: 'Scan 2', score: 71 },
  { label: 'Scan 3', score: 68 },
  { label: 'Scan 4', score: 82 },
  { label: 'Scan 5', score: 91 },
];

export const SmoothAtSGraph: React.FC<{ data?: DataPoint[] }> = ({
  data = sampleData,
}) => {
  const [mounted, setMounted] = useState(false);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  useEffect(() => {
    const timer = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(timer);
  }, []);

  const width = 520;
  const height = 220;
  const padX = 46;
  const padY = 28;
  const chartW = width - padX * 2;
  const chartH = height - padY * 2;

  const coords = data.map((d, i) => {
    const x =
      data.length === 1
        ? padX + chartW / 2
        : padX + (i / (data.length - 1)) * chartW;
    const clamped = Math.max(0, Math.min(100, d.score));
    const y = padY + chartH - (clamped / 100) * chartH;
    return { x, y, ...d };
  });

  const linePath = coords
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');

  const areaPath =
    coords.length > 0
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(padY + chartH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padY + chartH).toFixed(1)} Z`
      : '';

  return (
    <div className="w-full max-w-xl rounded-2xl border border-indigo-100 bg-white/90 p-5 shadow-sm backdrop-blur">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <h3 className="text-base font-semibold text-slate-800">
            ATS Match Trend
          </h3>
          <p className="text-xs text-slate-500">
            Smooth score progression across recent scans
          </p>
        </div>
        <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-600">
          Live Trend
        </span>
      </div>

      <div className="relative">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-auto w-full overflow-visible"
        >
          <defs>
            <linearGradient id="atsLineGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#6366f1" />
              <stop offset="50%" stopColor="#8b5cf6" />
              <stop offset="100%" stopColor="#ec4899" />
            </linearGradient>

            <linearGradient id="atsAreaGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#8b5cf6" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#8b5cf6" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Horizontal grid lines */}
          {[0, 25, 50, 75, 100].map((tick) => {
            const y = padY + chartH - (tick / 100) * chartH;
            return (
              <g key={tick}>
                <line
                  x1={padX}
                  y1={y}
                  x2={padX + chartW}
                  y2={y}
                  stroke="#e2e8f0"
                  strokeDasharray="4 4"
                  strokeWidth="1"
                />
                <text
                  x={padX - 10}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-400 text-[11px]"
                >
                  {tick}%
                </text>
              </g>
            );
          })}

          {/* Shaded area under curve */}
          <path
            d={areaPath}
            fill="url(#atsAreaGrad)"
            style={{
              opacity: mounted ? 1 : 0,
              transition: 'opacity 900ms ease-out 250ms',
            }}
          />

          {/* Animated stroke line */}
          <path
            d={linePath}
            fill="none"
            stroke="url(#atsLineGrad)"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            pathLength={100}
            style={{
              strokeDasharray: 100,
              strokeDashoffset: mounted ? 0 : 100,
              transition: 'stroke-dashoffset 1100ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          />

          {/* Data points & X labels */}
          {coords.map((pt, idx) => {
            const isHovered = hoveredIdx === idx;
            return (
              <g
                key={pt.label + idx}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
              >
                {/* Soft halo ring */}
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={isHovered ? 10 : 6}
                  fill="#8b5cf6"
                  style={{
                    opacity: mounted ? (isHovered ? 0.25 : 0.12) : 0,
                    transition: 'all 250ms ease',
                  }}
                />

                {/* Main dot */}
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={isHovered ? 6 : 4.5}
                  fill="#ffffff"
                  stroke="#7c3aed"
                  strokeWidth="2.5"
                  style={{
                    opacity: mounted ? 1 : 0,
                    transform: mounted ? 'scale(1)' : 'scale(0)',
                    transformOrigin: `${pt.x}px ${pt.y}px`,
                    transition: `all 400ms cubic-bezier(0.34, 1.56, 0.64, 1) ${idx * 110 + 200}ms`,
                  }}
                />

                {/* X-axis label */}
                <text
                  x={pt.x}
                  y={height - 6}
                  textAnchor="middle"
                  className="fill-slate-500 text-[11px] font-medium"
                >
                  {pt.label}
                </text>

                {/* Tooltip on hover */}
                {isHovered && (
                  <g
                    transform={`translate(${Math.min(
                      Math.max(pt.x, padX + 28),
                      padX + chartW - 28
                    )}, ${Math.max(pt.y - 34, 14)})`}
                  >
                    <rect
                      x="-28"
                      y="-13"
                      width="56"
                      height="22"
                      rx="6"
                      fill="#0f172a"
                    />
                    <text
                      x="0"
                      y="2"
                      textAnchor="middle"
                      className="fill-white text-[11px] font-semibold"
                    >
                      {pt.score}%
                    </text>
                  </g>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};