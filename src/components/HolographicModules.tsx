import { useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Briefcase,
  Cpu,
  FileText,
  Orbit,
  Sparkles,
  Target,
} from 'lucide-react';
import avatarSeeker from '../assets/images/avatar_seeker_1796142715929.jpg';
import avatarRecruiter from '../assets/images/avatar_recruiter_1796142715992.jpg';
import { MatchTrendChart } from './Charts';
import type { AnalyticsOverview, ScanRecord, UserProfile } from '../types';

const DEFAULT_CONSTELLATION_SHARDS = [
  { label: 'TypeScript', x: 14, y: 14, tone: 'amber' as const },
  { label: 'React 19', x: 52, y: 8, tone: 'linen' as const },
  { label: 'Node.js', x: 86, y: 16, tone: 'amber' as const },
  { label: 'Cloud Architecture', x: 10, y: 48, tone: 'linen' as const },
  { label: 'System Design', x: 16, y: 70, tone: 'amber' as const },
  { label: 'PostgreSQL', x: 86, y: 66, tone: 'linen' as const },
];

export function GravitationalHubPanel({
  user,
  analytics,
  recentScans,
  onOpenAnalyzer,
  onInspectScan,
}: {
  user: UserProfile;
  analytics: AnalyticsOverview | null;
  recentScans: ScanRecord[];
  onOpenAnalyzer: () => void;
  onInspectScan: (scan: ScanRecord) => void;
}) {
  const [selectedShard, setSelectedShard] = useState<string | null>(null);
  const latestScan = recentScans[0] ?? null;
  const coreScore = analytics?.avgMatchScore ?? latestScan?.overallScore ?? 86;
  const totalScans = analytics?.totalScans ?? recentScans.length;

  const matchedPool = recentScans
    .flatMap((s) => s.matchedKeywords)
    .filter((v, i, a) => a.findIndex((x) => x.keyword === v.keyword) === i);

  const shards = DEFAULT_CONSTELLATION_SHARDS.map((slot, idx) => ({
    ...slot,
    label: matchedPool[idx]?.keyword ?? slot.label,
    context: matchedPool[idx]?.context ?? 'Core capability verified in ATS evaluation',
    category: matchedPool[idx]?.category ?? 'hard',
  }));

  const activeShard = shards.find((s) => s.label === selectedShard) ?? shards[0];

  return (
    <section
      aria-label="ATS Gravitational Field and Candidate Analysis Core"
      className="holo-panel-navy rounded-2xl p-5 sm:p-6 relative overflow-hidden"
    >
      {/* Architectural corner brackets */}
      <div className="pointer-events-none absolute top-2.5 left-2.5 w-4 h-4 border-t-2 border-l-2 border-[#F59E0B]/70 rounded-tl" />
      <div className="pointer-events-none absolute top-2.5 right-2.5 w-4 h-4 border-t-2 border-r-2 border-[#F4EDE0]/45 rounded-tr" />
      <div className="pointer-events-none absolute bottom-2.5 left-2.5 w-4 h-4 border-b-2 border-l-2 border-[#F4EDE0]/45 rounded-bl" />
      <div className="pointer-events-none absolute bottom-2.5 right-2.5 w-4 h-4 border-b-2 border-r-2 border-[#F59E0B]/70 rounded-br" />

      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#19325A] border border-[#F59E0B]/55 text-[#FBBF24]">
            <Orbit className="w-4 h-4" />
          </span>
          <div>
            <h2 className="font-hud text-xs sm:text-sm tracking-[0.12em] uppercase text-[#F4EDE0]">
              ATS Gravitational Field &amp; Candidate Analysis Core
            </h2>
            <p className="text-[11px] text-[#C8D3E4] mt-0.5">
              Live telemetry influx · {user.name} · {totalScans} indexed evaluations
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={latestScan ? () => onInspectScan(latestScan) : onOpenAnalyzer}
          className="px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-[#F59E0B] to-[#FBBF24] hover:from-[#D97706] hover:to-[#F59E0B] text-[11px] font-mono font-bold text-[#0F2342] flex items-center gap-1.5 transition-all cursor-pointer shadow-sm"
        >
          <span>{latestScan ? `Inspect Core (${latestScan.overallScore}%)` : 'Initialize Scan'}</span>
          <ArrowUpRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Main SVG Holographic Constellation -> Influx -> Core Visualization (Navy + Linen + Amber) */}
      <div className="relative w-full">
        <svg
          viewBox="0 0 820 330"
          className="w-full h-auto min-h-[235px] select-none"
          role="img"
          aria-label="ATS Gravitational Field pulling Career Constellation shards through Candidate Data Influx into Candidate Analysis Core"
        >
          <defs>
            <radialGradient id="gravSphereNavy" cx="40%" cy="36%" r="60%">
              <stop offset="0%" stopColor="#F4EDE0" stopOpacity="0.95" />
              <stop offset="30%" stopColor="#FBBF24" stopOpacity="0.82" />
              <stop offset="68%" stopColor="#2B4A7C" stopOpacity="0.92" />
              <stop offset="100%" stopColor="#0A1933" stopOpacity="0.98" />
            </radialGradient>
            <radialGradient id="gravAuraNavy" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.22" />
              <stop offset="65%" stopColor="#2B4A7C" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#0F2342" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="coreReactorNavy" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.28" />
              <stop offset="50%" stopColor="#19325A" stopOpacity="0.88" />
              <stop offset="100%" stopColor="#0A1933" stopOpacity="0.98" />
            </radialGradient>
            <linearGradient id="influxAmber" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#F4EDE0" stopOpacity="0.9" />
              <stop offset="55%" stopColor="#FBBF24" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#F59E0B" stopOpacity="1" />
            </linearGradient>
            <linearGradient id="saturnRingAmber" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#F4EDE0" stopOpacity="0.3" />
              <stop offset="35%" stopColor="#FBBF24" stopOpacity="0.95" />
              <stop offset="70%" stopColor="#F4EDE0" stopOpacity="0.9" />
              <stop offset="100%" stopColor="#F59E0B" stopOpacity="0.3" />
            </linearGradient>
          </defs>

          <text
            x="24"
            y="24"
            className="fill-[#FBBF24] text-[10px] font-hud tracking-[0.18em] uppercase"
          >
            CAREER CONSTELLATION
          </text>

          <circle cx="178" cy="170" r="126" fill="url(#gravAuraNavy)" />

          {/* Back half of Saturn rings */}
          <g transform="rotate(-18 178 170)">
            <ellipse
              cx="178"
              cy="170"
              rx="122"
              ry="31"
              fill="none"
              stroke="url(#saturnRingAmber)"
              strokeWidth="2.2"
              strokeOpacity="0.78"
            />
            <ellipse
              cx="178"
              cy="170"
              rx="100"
              ry="23"
              fill="none"
              stroke="#F4EDE0"
              strokeWidth="1"
              strokeDasharray="5 6"
              strokeOpacity="0.55"
            />
          </g>

          {/* Constellation Shards */}
          {shards.map((shard, idx) => {
            const sx = 34 + (shard.x / 100) * 265;
            const sy = 40 + (shard.y / 100) * 245;
            const fillCol = shard.tone === 'amber' ? '#FBBF24' : '#F4EDE0';
            const isSelected = activeShard.label === shard.label;
            return (
              <g
                key={`${shard.label}-${idx}`}
                className="cursor-pointer"
                onClick={() => setSelectedShard(shard.label)}
              >
                <path
                  d={`M ${sx} ${sy} Q ${(sx + 178) / 2} ${sy + (idx % 2 === 0 ? 16 : -16)} 178 170`}
                  fill="none"
                  stroke={fillCol}
                  strokeOpacity={isSelected ? 0.85 : 0.32}
                  strokeWidth={isSelected ? 1.8 : 1.1}
                  strokeDasharray="4 5"
                  className="animate-data-flow"
                />
                <polygon
                  points={`${sx},${sy - 6} ${sx + 6},${sy} ${sx},${sy + 6} ${sx - 6},${sy}`}
                  fill={fillCol}
                  stroke="#0F2342"
                  strokeWidth="0.8"
                />
                <text
                  x={sx}
                  y={sy - 11}
                  textAnchor="middle"
                  className={`text-[9.5px] font-mono ${isSelected ? 'fill-[#FBBF24] font-semibold' : 'fill-[#F4EDE0]'}`}
                >
                  {shard.label}
                </text>
              </g>
            );
          })}

          {/* Swirling Gravitational Sphere */}
          <circle
            cx="178"
            cy="170"
            r="55"
            fill="url(#gravSphereNavy)"
            stroke="#F4EDE0"
            strokeOpacity="0.7"
            strokeWidth="1.4"
            className="animate-core-pulse"
          />
          <path
            d="M 137 158 Q 178 134 219 160"
            fill="none"
            stroke="#F4EDE0"
            strokeOpacity="0.75"
            strokeWidth="1.4"
          />
          <path
            d="M 139 182 Q 178 206 217 180"
            fill="none"
            stroke="#F59E0B"
            strokeOpacity="0.9"
            strokeWidth="1.6"
          />

          <g transform="rotate(-18 178 170)">
            <path
              d="M 56 170 A 122 31 0 0 0 300 170"
              fill="none"
              stroke="url(#saturnRingAmber)"
              strokeWidth="3"
            />
          </g>

          <rect
            x="88"
            y="246"
            width="180"
            height="24"
            rx="12"
            fill="#19325A"
            stroke="#F59E0B"
            strokeOpacity="0.65"
          />
          <text
            x="178"
            y="262"
            textAnchor="middle"
            className="fill-[#F4EDE0] text-[10px] font-hud tracking-[0.08em]"
          >
            ATS GRAVITATIONAL FIELD
          </text>

          {/* Candidate Data Influx Streams */}
          <g>
            <path
              d="M 244 150 C 328 106, 412 112, 496 150"
              fill="none"
              stroke="url(#influxAmber)"
              strokeWidth="2.2"
              strokeDasharray="8 6"
              className="animate-data-flow"
            />
            <path
              d="M 248 170 C 330 170, 410 170, 490 170"
              fill="none"
              stroke="#F4EDE0"
              strokeWidth="2.6"
              strokeDasharray="10 6"
              className="animate-data-flow"
            />
            <path
              d="M 244 190 C 328 234, 412 228, 496 190"
              fill="none"
              stroke="#F59E0B"
              strokeWidth="2"
              strokeDasharray="6 6"
              className="animate-data-flow"
            />

            <circle cx="335" cy="170" r="4" fill="#F4EDE0" />
            <circle cx="395" cy="136" r="3.4" fill="#FBBF24" />
            <circle cx="425" cy="202" r="3.2" fill="#F4EDE0" />

            <rect
              x="294"
              y="92"
              width="158"
              height="22"
              rx="11"
              fill="#19325A"
              stroke="#F59E0B"
              strokeOpacity="0.7"
            />
            <text
              x="373"
              y="107"
              textAnchor="middle"
              className="fill-[#FBBF24] text-[9.5px] font-hud tracking-[0.08em]"
            >
              CANDIDATE DATA INFLUX
            </text>
          </g>

          {/* Central Circular Hub: Candidate Analysis Core */}
          <g transform="translate(585, 168)">
            <circle
              r="94"
              fill="none"
              stroke="rgba(244, 237, 224, 0.25)"
              strokeWidth="1.2"
              strokeDasharray="4 6"
              className="animate-orbit-slow"
            />
            <circle
              r="80"
              fill="none"
              stroke="#F59E0B"
              strokeOpacity="0.78"
              strokeWidth="2"
              strokeDasharray="24 10 8 10"
              className="animate-orbit-reverse"
            />
            <circle
              r="66"
              fill="url(#coreReactorNavy)"
              stroke="#F4EDE0"
              strokeWidth="2"
            />
            <text
              y="-14"
              textAnchor="middle"
              className="fill-[#C8D3E4] text-[9px] font-mono uppercase tracking-[0.14em]"
            >
              MEAN ALIGNMENT
            </text>
            <text
              y="15"
              textAnchor="middle"
              className="fill-[#F4EDE0] text-[28px] font-mono font-bold tabular-nums"
            >
              {coreScore}%
            </text>
            <text
              y="34"
              textAnchor="middle"
              className="fill-[#FBBF24] text-[9.5px] font-mono"
            >
              {analytics?.scoreDelta !== undefined
                ? `${analytics.scoreDelta >= 0 ? '+' : ''}${analytics.scoreDelta}% DELTA`
                : 'ACTIVE CORE'}
            </text>
          </g>

          <rect
            x="492"
            y="280"
            width="186"
            height="24"
            rx="12"
            fill="#19325A"
            stroke="#F4EDE0"
            strokeOpacity="0.55"
          />
          <text
            x="585"
            y="296"
            textAnchor="middle"
            className="fill-[#F4EDE0] text-[10px] font-hud tracking-[0.08em]"
          >
            CANDIDATE ANALYSIS CORE
          </text>

          {/* Outbound Radial Streams */}
          {[
            { y2: 64, color: '#FBBF24' },
            { y2: 168, color: '#F4EDE0' },
            { y2: 270, color: '#FBBF24' },
          ].map((beam, i) => (
            <g key={i}>
              <path
                d={`M 679 168 Q 748 ${(168 + beam.y2) / 2} 810 ${beam.y2}`}
                fill="none"
                stroke={beam.color}
                strokeOpacity="0.65"
                strokeWidth="1.8"
                strokeDasharray="6 5"
                className="animate-data-flow"
              />
              <circle cx="804" cy={beam.y2} r="3.5" fill={beam.color} />
            </g>
          ))}
        </svg>
      </div>

      {/* Interactive Constellation Shard Telemetry Strip (Extra UX Detail) */}
      <div className="mt-3 pt-3 border-t border-[#2B4A7C] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="px-2 py-0.5 rounded bg-[#F59E0B]/20 border border-[#F59E0B]/50 text-[10px] font-mono uppercase text-[#FBBF24] shrink-0">
            Constellation Signal
          </span>
          <span className="text-xs font-semibold text-[#F4EDE0] truncate">{activeShard.label}</span>
          <span className="text-xs text-[#C8D3E4] truncate hidden md:inline">
            — {activeShard.context}
          </span>
        </div>
        <button
          type="button"
          onClick={onOpenAnalyzer}
          className="text-xs font-mono text-[#FBBF24] hover:text-[#F4EDE0] flex items-center gap-1 shrink-0 cursor-pointer"
        >
          <span>Tune signal in Matcher</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </section>
  );
}

export function PerformanceMetricsModule({
  analytics,
  period,
  onChangePeriod,
}: {
  analytics: AnalyticsOverview | null;
  period: 'weekly' | 'monthly';
  onChangePeriod: (p: 'weekly' | 'monthly') => void;
}) {
  const points = analytics?.trend ?? [];

  return (
    <section className="holo-panel rounded-2xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-hud text-xs sm:text-sm tracking-[0.12em] uppercase text-[#0F2342]">
            ATS Performance Metrics
          </h2>
          <p className="text-[11px] text-[#384D6B] mt-0.5">
            Dual-channel compatibility trajectory &amp; keyword precision telemetry
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-[#DDD2BC] border border-[#C7B99E]">
          <button
            type="button"
            onClick={() => onChangePeriod('weekly')}
            className={`px-2.5 py-1 text-[11px] font-mono rounded-md transition-colors cursor-pointer ${
              period === 'weekly'
                ? 'bg-[#0F2342] text-[#F4EDE0]'
                : 'text-[#384D6B] hover:text-[#0F2342]'
            }`}
          >
            Weekly
          </button>
          <button
            type="button"
            onClick={() => onChangePeriod('monthly')}
            className={`px-2.5 py-1 text-[11px] font-mono rounded-md transition-colors cursor-pointer ${
              period === 'monthly'
                ? 'bg-[#0F2342] text-[#FBBF24]'
                : 'text-[#384D6B] hover:text-[#0F2342]'
            }`}
          >
            Monthly
          </button>
        </div>
      </div>

      {/* Two parallel identical-style line graphs */}
      <div className="grid sm:grid-cols-2 gap-4">
        <div className="holo-subcard rounded-xl p-3.5 space-y-2">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-mono font-medium text-[#0F2342]">Channel A · Overall Match</span>
            <span className="font-mono font-semibold text-[#0F2342] tabular-nums">
              {analytics?.avgMatchScore ?? 0}% avg
            </span>
          </div>
          <MatchTrendChart points={points} variant="overall" compact />
        </div>

        <div className="holo-subcard rounded-xl p-3.5 space-y-2">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-mono font-medium text-[#92400E]">Channel B · Keyword Fit</span>
            <span className="font-mono font-semibold text-[#B45309] tabular-nums">
              {points.length > 0
                ? `${Math.round(points.reduce((a, b) => a + b.keywordScore, 0) / points.length)}%`
                : '0%'}{' '}
              avg
            </span>
          </div>
          <MatchTrendChart points={points} variant="keyword" compact />
        </div>
      </div>
    </section>
  );
}

export function PipelineOverviewModule({
  analytics,
  onOpenHistory,
}: {
  analytics: AnalyticsOverview | null;
  onOpenHistory: () => void;
}) {
  const [hoveredStage, setHoveredStage] = useState<string | null>(null);
  const breakdown = analytics?.statusBreakdown ?? {
    saved: 0,
    applied: 0,
    interviewing: 0,
    offer: 0,
    archived: 0,
  };

  const stages = [
    { key: 'Source', count: breakdown.saved, barBg: 'from-[#384D6B] to-[#1E3557]', text: 'text-[#384D6B]' },
    { key: 'Applied', count: breakdown.applied, barBg: 'from-[#0F2342] to-[#19325A]', text: 'text-[#0F2342]' },
    { key: 'Interview', count: breakdown.interviewing, barBg: 'from-[#F59E0B] to-[#D97706]', text: 'text-[#92400E]' },
    { key: 'Offer', count: breakdown.offer, barBg: 'from-[#FBBF24] to-[#B45309]', text: 'text-[#0F2342]' },
  ];

  const maxCount = Math.max(1, ...stages.map((s) => s.count));
  const totalActive = breakdown.saved + breakdown.applied + breakdown.interviewing + breakdown.offer;
  const interviewRate =
    breakdown.applied + breakdown.interviewing + breakdown.offer > 0
      ? Math.round(
          ((breakdown.interviewing + breakdown.offer) /
            (breakdown.applied + breakdown.interviewing + breakdown.offer)) *
            100
        )
      : 0;

  return (
    <section className="holo-panel rounded-2xl p-5 flex flex-col justify-between space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-hud text-xs tracking-[0.12em] uppercase text-[#0F2342]">
            Candidate Pipeline Overview
          </h2>
          <p className="text-[11px] text-[#384D6B] mt-0.5">
            {totalActive} active roles · {interviewRate}% interview progression
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenHistory}
          className="text-[11px] font-mono font-semibold text-[#92400E] hover:text-[#0F2342] flex items-center gap-1 cursor-pointer whitespace-nowrap"
        >
          <span>Pipeline</span>
          <ArrowUpRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Vertical Bar Chart */}
      <div className="grid grid-cols-4 gap-3 items-end h-36 pt-4 px-2 border-b border-[#C7B99E] pb-3">
        {stages.map((stage) => {
          const heightPct =
            stage.count === 0 ? 12 : Math.max(22, Math.round((stage.count / maxCount) * 100));
          const isHovered = hoveredStage === stage.key;
          return (
            <button
              key={stage.key}
              type="button"
              onMouseEnter={() => setHoveredStage(stage.key)}
              onMouseLeave={() => setHoveredStage(null)}
              onClick={onOpenHistory}
              className="flex flex-col items-center justify-end h-full gap-1.5 group cursor-pointer"
            >
              <span className={`font-mono text-xs font-bold tabular-nums ${stage.text}`}>
                {stage.count}
              </span>
              <div className="w-full max-w-[46px] flex-1 flex items-end justify-center">
                <div
                  className={`w-full rounded-t-md bg-gradient-to-t ${stage.barBg} transition-all duration-300 ${
                    isHovered ? 'scale-y-105 brightness-110' : ''
                  }`}
                  style={{ height: `${heightPct}%` }}
                />
              </div>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-4 gap-3 text-center">
        {stages.map((stage) => (
          <div key={stage.key} className="text-[11px] font-mono font-medium text-[#1E3557]">
            {stage.key}
          </div>
        ))}
      </div>
    </section>
  );
}

export function SkillGapAnalysisModule({
  analytics,
  latestScan,
  onOpenAnalyzer,
}: {
  analytics: AnalyticsOverview | null;
  latestScan: ScanRecord | null;
  onOpenAnalyzer: () => void;
}) {
  const pillars = [
    {
      label: 'Keywords',
      score: latestScan?.keywordScore ?? analytics?.avgMatchScore ?? 78,
      pos: 'top-1 left-1/2 -translate-x-1/2',
      hint: 'Exact terminology parity with target JD specs.',
    },
    {
      label: 'Skills',
      score: latestScan?.semanticScore ?? 80,
      pos: 'right-1 top-1/2 -translate-y-1/2',
      hint: 'Core technical stack and domain capabilities.',
    },
    {
      label: 'Experience',
      score: latestScan?.experienceScore ?? 82,
      pos: 'bottom-1 left-1/2 -translate-x-1/2',
      hint: 'Seniority scope, latency & impact metrics.',
    },
    {
      label: 'Projects',
      score: latestScan?.formattingScore ?? 86,
      pos: 'left-1 top-1/2 -translate-y-1/2',
      hint: 'Structured single-column ATS readability.',
    },
  ];

  const [activePillar, setActivePillar] = useState('Keywords');
  const currentPillar = pillars.find((p) => p.label === activePillar) ?? pillars[0];

  const topGaps = latestScan
    ? [...latestScan.missingHardSkills, ...latestScan.missingSoftSkills].slice(0, 3)
    : [];

  return (
    <section className="holo-panel rounded-2xl p-5 flex flex-col justify-between space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="font-hud text-xs tracking-[0.12em] uppercase text-[#0F2342]">
            Skill Gap Analysis
          </h2>
          <p className="text-[11px] text-[#384D6B] mt-0.5">
            Priority focus:{' '}
            <span className="text-[#92400E] font-semibold">
              {analytics?.topMissingSkill || 'Key Role Signals'}
            </span>
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenAnalyzer}
          className="text-[11px] font-mono font-semibold text-[#0F2342] hover:text-[#B45309] flex items-center gap-1 cursor-pointer"
        >
          <span>Tune</span>
          <ArrowUpRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Central graphic with surrounding Keywords, Skills, Experience, Projects */}
      <div className="relative h-52 flex items-center justify-center">
        <svg viewBox="0 0 180 180" className="w-32 h-32" aria-hidden="true">
          <circle cx="90" cy="90" r="68" fill="none" stroke="#C7B99E" strokeDasharray="3 5" />
          <circle
            cx="90"
            cy="90"
            r="48"
            fill="none"
            stroke="#D97706"
            strokeOpacity="0.65"
            className="animate-orbit-slow"
            strokeDasharray="12 8"
          />
          <polygon
            points="90,34 146,90 90,146 34,90"
            fill="rgba(15, 35, 66, 0.14)"
            stroke="#0F2342"
            strokeWidth="1.8"
          />
          <circle cx="90" cy="90" r="19" fill="#0F2342" stroke="#F59E0B" strokeWidth="1.8" />
          <text
            x="90"
            y="94"
            textAnchor="middle"
            className="fill-[#F4EDE0] text-[10px] font-mono font-bold"
          >
            {currentPillar.score}%
          </text>
        </svg>

        {pillars.map((p) => {
          const active = p.label === activePillar;
          return (
            <button
              key={p.label}
              type="button"
              onClick={() => setActivePillar(p.label)}
              className={`absolute ${p.pos} px-2.5 py-1 rounded-lg border text-center transition-all cursor-pointer shadow-sm ${
                active
                  ? 'bg-[#0F2342] border-[#F59E0B] text-[#F4EDE0]'
                  : 'bg-[#F4EDE0] border-[#C7B99E] text-[#0F2342] hover:border-[#0F2342]'
              }`}
            >
              <div className="text-[10px] font-hud tracking-wider">{p.label}</div>
              <div
                className={`text-[10px] font-mono font-semibold tabular-nums ${
                  active ? 'text-[#FBBF24]' : 'text-[#92400E]'
                }`}
              >
                {p.score}%
              </div>
            </button>
          );
        })}
      </div>

      <div className="text-[11px] text-[#384D6B] bg-[#E7DEC9] border border-[#C7B99E] rounded-lg px-3 py-1.5">
        <span className="font-semibold text-[#0F2342]">{currentPillar.label}:</span>{' '}
        {currentPillar.hint}
      </div>

      {topGaps.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {topGaps.map((gap) => (
            <span
              key={gap.skill}
              className="px-2 py-0.5 rounded-md bg-[#F59E0B]/15 border border-[#D97706]/35 text-[10px] font-mono font-medium text-[#92400E]"
            >
              + {gap.skill}
            </span>
          ))}
        </div>
      )}
    </section>
  );
}

export function TopMatchOrbitModule({
  user,
  recentScans,
  onInspectScan,
  onOpenAnalyzer,
}: {
  user: UserProfile;
  recentScans: ScanRecord[];
  onInspectScan: (scan: ScanRecord) => void;
  onOpenAnalyzer: () => void;
}) {
  const sorted = [...recentScans].sort((a, b) => b.overallScore - a.overallScore);

  const orbitCards = [
    sorted[0]
      ? {
          id: sorted[0].id,
          name: sorted[0].candidateName || user.name,
          role: sorted[0].jobTitle,
          company: sorted[0].companyName || 'Target Role',
          score: sorted[0].overallScore,
          avatar: avatarSeeker,
          scan: sorted[0],
        }
      : {
          id: 'orbit-1',
          name: user.name,
          role: 'Senior Frontend Architect',
          company: 'Kestrel Orbit',
          score: 99,
          avatar: avatarSeeker,
          scan: null,
        },
    sorted[1]
      ? {
          id: sorted[1].id,
          name: sorted[1].candidateName || user.name,
          role: sorted[1].jobTitle,
          company: sorted[1].companyName || 'Target Role',
          score: sorted[1].overallScore,
          avatar: avatarRecruiter,
          scan: sorted[1],
        }
      : {
          id: 'orbit-2',
          name: 'Orbital Benchmark',
          role: 'Full-Stack Platform Lead',
          company: 'Meridian Core',
          score: 98,
          avatar: avatarRecruiter,
          scan: null,
        },
  ];

  return (
    <section className="holo-panel-gold rounded-2xl p-5 space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[#FBBF24]" />
          <h2 className="font-hud text-xs tracking-[0.12em] uppercase text-[#F4EDE0]">
            Top Match Orbit
          </h2>
        </div>
        <span className="text-[10px] font-mono text-[#FBBF24] uppercase">High Resonance</span>
      </div>

      <div className="space-y-2.5">
        {orbitCards.map((card, idx) => (
          <button
            key={card.id}
            type="button"
            onClick={() => (card.scan ? onInspectScan(card.scan) : onOpenAnalyzer())}
            className="w-full holo-subcard-navy hover:border-[#FBBF24]/70 rounded-xl p-3 flex items-center justify-between gap-3 text-left transition-all cursor-pointer group"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="relative shrink-0">
                <img
                  src={card.avatar}
                  alt={card.name}
                  className="w-10 h-10 rounded-full object-cover border border-[#FBBF24]"
                />
                <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#0F2342] border border-[#FBBF24] text-[9px] font-mono text-[#FBBF24] flex items-center justify-center">
                  {idx + 1}
                </span>
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#F4EDE0] truncate group-hover:text-[#FBBF24] transition-colors">
                  {card.role}
                </div>
                <div className="text-[11px] text-[#C8D3E4] truncate">
                  {card.name} · {card.company}
                </div>
              </div>
            </div>

            <div className="shrink-0 text-right">
              <div className="font-mono text-lg font-bold text-[#FBBF24] tabular-nums">
                {card.score}%
              </div>
              <div className="text-[9px] font-mono uppercase text-[#C8D3E4]">Match</div>
            </div>
          </button>
        ))}
      </div>
    </section>
  );
}

export function FurtherSkillDevModule({
  recentScans,
  onOpenAnalyzer,
  onInspectScan,
}: {
  recentScans: ScanRecord[];
  onOpenAnalyzer: () => void;
  onInspectScan: (scan: ScanRecord) => void;
}) {
  const lowestFirst = [...recentScans].sort((a, b) => a.overallScore - b.overallScore);
  const devCards = [0, 1].map((idx) => {
    const scan = lowestFirst[idx] ?? null;
    const gapSkill =
      scan?.missingHardSkills[0]?.skill ??
      (idx === 0 ? 'Kubernetes & Kafka' : 'Terraform & OpenTelemetry');
    return {
      id: scan?.id ?? `dev-${idx}`,
      title: scan ? scan.jobTitle : idx === 0 ? 'Platform Engineering' : 'Distributed Systems',
      focus: gapSkill,
      score: scan?.overallScore ?? (idx === 0 ? 68 : 74),
      scan,
    };
  });

  return (
    <section className="holo-panel rounded-2xl p-5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Target className="w-4 h-4 text-[#B45309]" />
          <h2 className="font-hud text-xs tracking-[0.12em] uppercase text-[#0F2342]">
            Further Skill Development
          </h2>
        </div>
        <span className="text-[10px] font-mono font-medium text-[#92400E]">Upskill Queue</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {devCards.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => (item.scan ? onInspectScan(item.scan) : onOpenAnalyzer())}
            className="holo-subcard hover:border-[#0F2342] rounded-xl p-3 text-left transition-all cursor-pointer space-y-1.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-[#0F2342] text-[#FBBF24]">
                <Cpu className="w-3.5 h-3.5" />
              </span>
              <span className="font-mono text-xs font-bold text-[#0F2342] tabular-nums">
                {item.score}%
              </span>
            </div>
            <div className="text-xs font-semibold text-[#0F2342] leading-snug line-clamp-1">
              {item.title}
            </div>
            <div className="text-[10px] font-mono text-[#92400E] truncate">Gap: {item.focus}</div>
          </button>
        ))}
      </div>
    </section>
  );
}

export function AiJobMatchingModule({
  recentScans,
  onInspectScan,
  onOpenAnalyzer,
}: {
  recentScans: ScanRecord[];
  onInspectScan: (scan: ScanRecord) => void;
  onOpenAnalyzer: () => void;
}) {
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  const nodeTemplates = [
    { angle: -90, r: 80, fallbackPct: 99, label: 'Frontend Arch', color: '#D97706' },
    { angle: -18, r: 82, fallbackPct: 96, label: 'Cloud AI', color: '#0F2342' },
    { angle: 42, r: 80, fallbackPct: 92, label: 'Full-Stack', color: '#2B4A7C' },
    { angle: 138, r: 80, fallbackPct: 85, label: 'Platform', color: '#0F2342' },
    { angle: 198, r: 82, fallbackPct: 70, label: 'DevOps', color: '#D97706' },
  ];

  const nodes = nodeTemplates.map((tpl, idx) => {
    const scan = recentScans[idx] ?? null;
    return {
      ...tpl,
      pct: scan ? scan.overallScore : tpl.fallbackPct,
      title: scan ? scan.jobTitle : tpl.label,
      company: scan ? scan.companyName : 'Benchmark Orbit',
      scan,
    };
  });

  const hoveredNode = activeIdx !== null ? nodes[activeIdx] : null;

  return (
    <section className="holo-panel rounded-2xl p-5 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Briefcase className="w-4 h-4 text-[#0F2342]" />
          <h2 className="font-hud text-xs tracking-[0.12em] uppercase text-[#0F2342]">
            AI Job Matching
          </h2>
        </div>
        <span className="text-[10px] font-mono text-[#92400E] font-medium">JD Neural Graph</span>
      </div>

      <svg
        viewBox="0 0 320 232"
        className="w-full h-56 select-none"
        role="img"
        aria-label="AI Job Matching network graph linking candidate match nodes to central Job Description icon"
      >
        <defs>
          {nodes.map((_, idx) => (
            <clipPath key={`clipLinen-${idx}`} id={`aiNodeClipLinen-${idx}`}>
              <circle cx="0" cy="0" r="11" />
            </clipPath>
          ))}
        </defs>

        <circle cx="160" cy="116" r="82" fill="none" stroke="#C7B99E" strokeDasharray="4 6" />

        {nodes.map((n, idx) => {
          const rad = (n.angle * Math.PI) / 180;
          const nx = 160 + Math.cos(rad) * n.r;
          const ny = 116 + Math.sin(rad) * n.r;
          return (
            <line
              key={`link-${idx}`}
              x1="160"
              y1="116"
              x2={nx}
              y2={ny}
              stroke={n.color}
              strokeOpacity={activeIdx === idx ? 0.95 : 0.45}
              strokeWidth={activeIdx === idx ? 2.4 : 1.5}
              strokeDasharray="5 4"
              className="animate-data-flow"
            />
          );
        })}

        {/* Central Job Description Node */}
        <g className="cursor-pointer" onClick={onOpenAnalyzer}>
          <circle cx="160" cy="116" r="26" fill="#0F2342" stroke="#F59E0B" strokeWidth="2.2" />
          <foreignObject x="146" y="100" width="28" height="28">
            <div className="w-7 h-7 flex items-center justify-center text-[#FBBF24]">
              <FileText className="w-4 h-4" />
            </div>
          </foreignObject>
          <text
            x="160"
            y="153"
            textAnchor="middle"
            className="fill-[#0F2342] text-[8.5px] font-hud font-semibold tracking-wider"
          >
            JOB DESC
          </text>
        </g>

        {/* Surrounding Candidate Match Nodes */}
        {nodes.map((n, idx) => {
          const rad = (n.angle * Math.PI) / 180;
          const nx = 160 + Math.cos(rad) * n.r;
          const ny = 116 + Math.sin(rad) * n.r;
          const avatarImg = idx % 2 === 0 ? avatarSeeker : avatarRecruiter;
          return (
            <g
              key={`node-${idx}`}
              transform={`translate(${nx}, ${ny})`}
              className="cursor-pointer"
              onMouseEnter={() => setActiveIdx(idx)}
              onMouseLeave={() => setActiveIdx(null)}
              onClick={() => (n.scan ? onInspectScan(n.scan) : onOpenAnalyzer())}
            >
              <circle
                cx="0"
                cy="0"
                r={activeIdx === idx ? 20 : 17}
                fill="#F4EDE0"
                stroke={n.color}
                strokeWidth="2"
              />
              <image
                href={avatarImg}
                x="-11"
                y="-11"
                width="22"
                height="22"
                preserveAspectRatio="xMidYMid slice"
                clipPath={`url(#aiNodeClipLinen-${idx})`}
              />
              <rect
                x="-16"
                y="11"
                width="32"
                height="13"
                rx="6.5"
                fill="#0F2342"
                stroke="#F59E0B"
                strokeWidth="0.9"
              />
              <text
                x="0"
                y="20.5"
                textAnchor="middle"
                className="fill-[#F4EDE0] text-[8.5px] font-mono font-bold tabular-nums"
              >
                {n.pct}%
              </text>
            </g>
          );
        })}
      </svg>

      <div className="text-[11px] text-[#384D6B] bg-[#E7DEC9] border border-[#C7B99E] rounded-lg px-3 py-1.5 flex items-center justify-between gap-2">
        <span className="truncate">
          {hoveredNode
            ? `${hoveredNode.title} (${hoveredNode.company || 'Target'})`
            : 'Hover or click a match node to inspect'}
        </span>
        <span className="font-mono font-semibold text-[#0F2342] shrink-0">
          {hoveredNode ? `${hoveredNode.pct}%` : `${nodes.length} nodes`}
        </span>
      </div>
    </section>
  );
}
