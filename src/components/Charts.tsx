import { useState } from 'react';
import type { AnalyticsTrendPoint, SkillGapCategoryStat } from '../types';

export function ScoreGauge({
  score,
  label = 'ATS Compatibility',
  surface = 'navy',
}: {
  score: number;
  label?: string;
  surface?: 'linen' | 'navy' | 'hologram';
}) {
  const clamped = Math.max(0, Math.min(100, score));
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;
  const isNavy = surface === 'navy' || surface === 'hologram';

  const trackStroke = isNavy ? '#234170' : '#D5C9B2';
  const strokeColor =
    clamped >= 80
      ? isNavy
        ? '#FBBF24'
        : '#0F2342'
      : clamped >= 60
        ? '#D97706'
        : isNavy
          ? '#FDA4AF'
          : '#BE123C';
  const statusText =
    clamped >= 80 ? 'Orbital Alignment' : clamped >= 60 ? 'Moderate Resonance' : 'Needs Calibration';
  const statusClass =
    clamped >= 80
      ? isNavy
        ? 'text-[#FBBF24]'
        : 'text-[#0F2342]'
      : clamped >= 60
        ? isNavy
          ? 'text-[#FCD34D]'
          : 'text-[#B45309]'
        : isNavy
          ? 'text-[#FDA4AF]'
          : 'text-[#BE123C]';

  return (
    <div className="flex flex-col items-center justify-center">
      <div className="relative w-36 h-36 flex items-center justify-center">
        <svg className="w-36 h-36 -rotate-90" viewBox="0 0 132 132" aria-label={`${label}: ${clamped}%`}>
          <circle
            cx="66"
            cy="66"
            r={radius + 6}
            fill="none"
            stroke={isNavy ? 'rgba(244, 237, 224, 0.14)' : 'rgba(15, 35, 66, 0.14)'}
            strokeWidth="1"
            strokeDasharray="3 5"
          />
          <circle cx="66" cy="66" r={radius} fill="none" stroke={trackStroke} strokeWidth="9.5" />
          <circle
            cx="66"
            cy="66"
            r={radius}
            fill="none"
            stroke={strokeColor}
            strokeWidth="9.5"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            className="transition-[stroke-dashoffset] duration-500 ease-out"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span
            className={`font-mono text-3xl font-semibold tabular-nums ${
              isNavy ? 'text-[#F4EDE0]' : 'text-[#0F2342]'
            }`}
          >
            {clamped}%
          </span>
          <span className={`text-[11px] mt-0.5 ${isNavy ? 'text-[#C8D3E4]' : 'text-[#384D6B]'}`}>
            {label}
          </span>
        </div>
      </div>
      <span className={`mt-2 text-xs font-semibold tracking-wide ${statusClass}`}>{statusText}</span>
    </div>
  );
}

export function CompatibilityRadarChart({
  keywordScore,
  experienceScore,
  formattingScore,
  semanticScore,
  surface = 'navy',
}: {
  keywordScore: number;
  experienceScore: number;
  formattingScore: number;
  semanticScore: number;
  surface?: 'linen' | 'navy' | 'hologram';
}) {
  const cx = 120;
  const cy = 110;
  const maxR = 72;
  const isNavy = surface === 'navy' || surface === 'hologram';

  const axes = [
    { label: 'Keywords', value: keywordScore, angle: -Math.PI / 2 },
    { label: 'Experience', value: experienceScore, angle: 0 },
    { label: 'Formatting', value: formattingScore, angle: Math.PI / 2 },
    { label: 'Semantic', value: semanticScore, angle: Math.PI },
  ];

  const pointAt = (angle: number, ratio: number) => ({
    x: cx + Math.cos(angle) * maxR * ratio,
    y: cy + Math.sin(angle) * maxR * ratio,
  });

  const polygonPoints = axes
    .map((a) => {
      const p = pointAt(a.angle, Math.max(0.08, Math.min(1, a.value / 100)));
      return `${p.x},${p.y}`;
    })
    .join(' ');

  return (
    <svg
      viewBox="0 0 240 220"
      className="w-full max-w-[240px] h-52 mx-auto"
      role="img"
      aria-label="4-axis ATS compatibility radar"
    >
      {[0.25, 0.5, 0.75, 1].map((ring) => {
        const pts = axes
          .map((a) => {
            const p = pointAt(a.angle, ring);
            return `${p.x},${p.y}`;
          })
          .join(' ');
        return (
          <polygon
            key={ring}
            points={pts}
            fill="none"
            stroke={isNavy ? '#2B4A7C' : '#C7B99E'}
            strokeWidth="1"
          />
        );
      })}

      {axes.map((a) => {
        const end = pointAt(a.angle, 1);
        return (
          <line
            key={a.label}
            x1={cx}
            y1={cy}
            x2={end.x}
            y2={end.y}
            stroke={isNavy ? '#355A96' : '#B4A486'}
            strokeWidth="1"
          />
        );
      })}

      <polygon
        points={polygonPoints}
        fill={isNavy ? 'rgba(245, 158, 11, 0.28)' : 'rgba(15, 35, 66, 0.16)'}
        stroke={isNavy ? '#FBBF24' : '#0F2342'}
        strokeWidth="2.2"
        strokeLinejoin="round"
      />

      {axes.map((a) => {
        const p = pointAt(a.angle, Math.max(0.08, Math.min(1, a.value / 100)));
        const labelP = pointAt(a.angle, 1.24);
        return (
          <g key={a.label}>
            <circle
              cx={p.x}
              cy={p.y}
              r="4"
              fill="#F59E0B"
              stroke={isNavy ? '#0F2342' : '#F4EDE0'}
              strokeWidth="1.6"
            />
            <text
              x={labelP.x}
              y={labelP.y + 3}
              textAnchor="middle"
              className={`text-[10px] font-medium ${isNavy ? 'fill-[#F4EDE0]' : 'fill-[#1E3557]'}`}
            >
              {a.label} ({a.value}%)
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export function MatchTrendChart({
  points,
  variant = 'combined',
  compact = false,
}: {
  points: AnalyticsTrendPoint[];
  variant?: 'combined' | 'overall' | 'keyword';
  compact?: boolean;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (points.length === 0) {
    return (
      <div
        className={`${compact ? 'h-36' : 'h-56'} flex items-center justify-center border border-dashed border-[#B4A486] rounded-lg text-xs text-[#384D6B] text-center px-4`}
      >
        Run at least one resume scan to chart compatibility score trends.
      </div>
    );
  }

  const width = compact ? 340 : 560;
  const height = compact ? 156 : 228;
  const padLeft = 36;
  const padRight = 24;
  const padTop = 16;
  const padBottom = 30;
  const chartW = width - padLeft - padRight;
  const chartH = height - padTop - padBottom;
  const baselineY = padTop + chartH;

  const coords = points.map((pt, i) => {
    const x =
      points.length === 1 ? padLeft + chartW / 2 : padLeft + (i / (points.length - 1)) * chartW;
    const avg = Math.max(0, Math.min(100, Number(pt.avgScore) || 0));
    const kw = Math.max(0, Math.min(100, Number(pt.keywordScore) || 0));
    const y = padTop + chartH - (avg / 100) * chartH;
    const yKw = padTop + chartH - (kw / 100) * chartH;
    return { x, y, yKw, avg, kw, pt };
  });

  const primaryPoints = coords.map((c) => ({
    x: c.x,
    y: variant === 'keyword' ? c.yKw : c.y,
    value: variant === 'keyword' ? c.kw : c.avg,
    pt: c.pt,
  }));

  const linePath = primaryPoints
    .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x} ${c.y}`)
    .join(' ');
  const kwPath = coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x} ${c.yKw}`).join(' ');
  const areaPath =
    primaryPoints.length > 1
      ? `${linePath} L ${primaryPoints[primaryPoints.length - 1].x} ${baselineY} L ${primaryPoints[0].x} ${baselineY} Z`
      : '';

  const hovered = hoveredIdx !== null ? coords[hoveredIdx] : null;
  const strokePrimary = variant === 'keyword' ? '#B45309' : '#0F2342';
  const gradId = `linenAreaGrad-${variant}-${compact ? 'sm' : 'lg'}`;
  const labelStride = points.length > 7 ? Math.ceil(points.length / 6) : 1;

  return (
    <div className="relative w-full">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className={`w-full ${compact ? 'h-38' : 'h-58'} overflow-visible`}
        role="img"
        aria-label="ATS performance metrics trend chart"
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={strokePrimary} stopOpacity="0.22" />
            <stop offset="100%" stopColor={strokePrimary} stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {[0, 25, 50, 75, 100].map((tick) => {
          const y = padTop + chartH - (tick / 100) * chartH;
          return (
            <g key={tick}>
              <line
                x1={padLeft}
                x2={width - padRight}
                y1={y}
                y2={y}
                stroke="#CFC2AB"
                strokeDasharray={tick === 0 ? undefined : '3 3'}
              />
              <text
                x={padLeft - 6}
                y={y + 3}
                textAnchor="end"
                className="fill-[#384D6B] text-[9px] font-mono tabular-nums"
              >
                {tick}%
              </text>
            </g>
          );
        })}

        {/* Single-point baseline projection so 1-scan histories still render a clear chart */}
        {coords.length === 1 && (
          <g>
            <rect
              x={coords[0].x - (compact ? 22 : 30)}
              y={primaryPoints[0].y}
              width={compact ? 44 : 60}
              height={Math.max(2, baselineY - primaryPoints[0].y)}
              rx="6"
              fill={`url(#${gradId})`}
            />
            <line
              x1={padLeft}
              x2={width - padRight}
              y1={primaryPoints[0].y}
              y2={primaryPoints[0].y}
              stroke={strokePrimary}
              strokeWidth="1.75"
              strokeOpacity="0.55"
              strokeDasharray="4 4"
            />
            {variant === 'combined' && (
              <line
                x1={padLeft}
                x2={width - padRight}
                y1={coords[0].yKw}
                y2={coords[0].yKw}
                stroke="#B45309"
                strokeWidth="1.5"
                strokeOpacity="0.55"
                strokeDasharray="3 3"
              />
            )}
          </g>
        )}

        {areaPath && <path d={areaPath} fill={`url(#${gradId})`} />}

        {coords.length > 1 && (
          <>
            {variant === 'combined' && (
              <path
                d={kwPath}
                fill="none"
                stroke="#B45309"
                strokeWidth="2"
                strokeDasharray="4 4"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            )}
            <path
              d={linePath}
              fill="none"
              stroke={strokePrimary}
              strokeWidth="2.5"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          </>
        )}

        {coords.map((c, idx) => {
          const showLabel =
            idx === 0 || idx === coords.length - 1 || idx % labelStride === 0;
          const primaryY = variant === 'keyword' ? c.yKw : c.y;
          const isHovered = hoveredIdx === idx;
          return (
            <g key={`${c.pt.label}-${idx}`}>
              <line
                x1={c.x}
                x2={c.x}
                y1={padTop}
                y2={baselineY}
                stroke={isHovered ? '#0F2342' : '#D9CEBA'}
                strokeOpacity={isHovered ? 0.35 : 0.45}
                strokeWidth={isHovered ? 1.2 : 1}
                strokeDasharray="2 3"
              />
              {showLabel && (
                <text
                  x={c.x}
                  y={height - 8}
                  textAnchor="middle"
                  className="fill-[#384D6B] text-[9px] font-mono"
                >
                  {c.pt.label}
                </text>
              )}
              {variant === 'combined' && (
                <circle
                  cx={c.x}
                  cy={c.yKw}
                  r={isHovered ? 4.4 : 3.2}
                  fill="#FFFBEB"
                  stroke="#B45309"
                  strokeWidth="1.8"
                />
              )}
              <circle
                cx={c.x}
                cy={primaryY}
                r={isHovered ? 5.2 : 3.9}
                fill={variant === 'keyword' ? '#FBBF24' : '#F59E0B'}
                stroke={strokePrimary}
                strokeWidth="1.9"
              />
              {coords.length === 1 && (
                <text
                  x={c.x}
                  y={Math.max(primaryY - 10, 12)}
                  textAnchor="middle"
                  className="fill-[#0F2342] text-[10px] font-mono font-semibold"
                >
                  {primaryPoints[0].value}%
                </text>
              )}
              {/* Larger invisible hit area for smooth hover */}
              <circle
                cx={c.x}
                cy={primaryY}
                r={14}
                fill="transparent"
                className="cursor-pointer"
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
              />
            </g>
          );
        })}

        {hovered && (
          <g
            transform={`translate(${Math.min(
              Math.max(hovered.x - 63, 8),
              width - 134
            )}, ${Math.max((variant === 'keyword' ? hovered.yKw : hovered.y) - 48, 4)})`}
            className="pointer-events-none"
          >
            <rect width="128" height="38" rx="6" fill="#0F2342" stroke="#F59E0B" />
            <text x="9" y="15" className="fill-[#F4EDE0] text-[10px] font-mono font-semibold">
              Match: {hovered.pt.avgScore}%
            </text>
            <text x="9" y="29" className="fill-[#FBBF24] text-[9px] font-mono">
              KW: {hovered.pt.keywordScore}% · {hovered.pt.scanCount} scan
              {hovered.pt.scanCount > 1 ? 's' : ''}
            </text>
          </g>
        )}
      </svg>

      {!compact && (
        <div className="mt-2 flex items-center justify-end gap-5 text-xs text-[#384D6B]">
          <span className="flex items-center gap-2">
            <span className="w-3 h-0.5 bg-[#0F2342] inline-block" />
            Overall Match Score
          </span>
          <span className="flex items-center gap-2">
            <span className="w-3 h-0.5 border-t border-dashed border-[#B45309] inline-block" />
            Keyword Match
          </span>
        </div>
      )}
    </div>
  );
}

export function SkillGapBarChart({ gaps }: { gaps: SkillGapCategoryStat[] }) {
  const maxCount = Math.max(1, ...gaps.map((g) => g.count));
  const barColors = ['#0F2342', '#D97706', '#2B4A7C'];

  if (gaps.every((g) => g.count === 0)) {
    return (
      <div className="h-56 flex items-center justify-center border border-dashed border-[#B4A486] rounded-lg text-sm text-[#384D6B]">
        No skill gaps recorded yet. Complete a scan to categorize improvement areas.
      </div>
    );
  }

  return (
    <div className="space-y-5 pt-2">
      <svg
        viewBox="0 0 460 156"
        className="w-full h-44"
        role="img"
        aria-label="Skill gap categories chart"
      >
        {gaps.map((item, idx) => {
          const y = idx * 50 + 8;
          const barMaxW = 430;
          const barW = Math.max(8, (item.count / maxCount) * barMaxW);
          const color = barColors[idx % barColors.length];
          return (
            <g key={item.category} transform={`translate(0, ${y})`}>
              <text x="0" y="13" className="fill-[#0F2342] text-[12px] font-medium">
                {item.category}
              </text>
              <text
                x="460"
                y="13"
                textAnchor="end"
                className="fill-[#384D6B] text-[11px] font-mono tabular-nums"
              >
                {item.count} flags ({item.share}%)
              </text>
              <rect x="0" y="22" width="460" height="10" rx="5" fill="#D5C9B2" />
              <rect x="0" y="22" width={barW} height="10" rx="5" fill={color} />
            </g>
          );
        })}
      </svg>
      <p className="text-xs text-[#384D6B] leading-relaxed">
        Aggregated frequency across your scan history, prioritized by ATS hard-skill penalties and section checks.
      </p>
    </div>
  );
}
