import { Download } from 'lucide-react';
import { MatchTrendChart, SkillGapBarChart } from './Charts';
import { exportAnalyticsPdf } from '../lib/api';
import type { AnalyticsOverview, ApplicationStatus, UserProfile } from '../types';

interface AnalyticsViewProps {
  user: UserProfile;
  analytics: AnalyticsOverview | null;
  period: 'weekly' | 'monthly';
  onChangePeriod: (period: 'weekly' | 'monthly') => void;
}

const STATUS_ROWS: { key: ApplicationStatus; label: string }[] = [
  { key: 'saved', label: 'Source / Saved Roles' },
  { key: 'applied', label: 'Applied' },
  { key: 'interviewing', label: 'Interviewing' },
  { key: 'offer', label: 'Offer Received' },
  { key: 'archived', label: 'Archived' },
];

export function AnalyticsView({
  user,
  analytics,
  period,
  onChangePeriod,
}: AnalyticsViewProps) {
  if (!analytics) {
    return (
      <div className="p-10 rounded-xl bg-[#F4EDE0] border border-[#C7B99E] text-sm text-[#384D6B] text-center">
        Loading analytics report...
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#92400E] font-semibold">
            Longitudinal Telemetry
          </div>
          <h1 className="font-hud text-xl sm:text-2xl font-bold text-[#0F2342] tracking-wide mt-1">
            Reports &amp; Compatibility Analytics
          </h1>
          <p className="text-sm text-[#384D6B] mt-1">
            Longitudinal ATS score performance, recurring skill bottlenecks, and application funnel insights.
          </p>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-1 p-1 bg-[#DDD2BC] border border-[#C7B99E] rounded-lg">
            <button
              type="button"
              onClick={() => onChangePeriod('weekly')}
              className={`px-3 py-1.5 text-xs font-mono rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                period === 'weekly'
                  ? 'bg-[#0F2342] text-[#F4EDE0]'
                  : 'text-[#384D6B] hover:text-[#0F2342]'
              }`}
            >
              Weekly Trend
            </button>
            <button
              type="button"
              onClick={() => onChangePeriod('monthly')}
              className={`px-3 py-1.5 text-xs font-mono rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                period === 'monthly'
                  ? 'bg-[#0F2342] text-[#FBBF24]'
                  : 'text-[#384D6B] hover:text-[#0F2342]'
              }`}
            >
              Monthly Trend
            </button>
          </div>

          <button
            type="button"
            onClick={() => exportAnalyticsPdf(analytics, user.name)}
            className="px-4 py-2 bg-gradient-to-r from-[#F59E0B] to-[#FBBF24] hover:from-[#D97706] hover:to-[#F59E0B] text-[#0F2342] text-xs font-semibold rounded-lg transition-all flex items-center gap-2 whitespace-nowrap shadow-sm cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download PDF Report</span>
          </button>
        </div>
      </div>

      {/* Insight Summary Cards (3 Linen + 1 Deep Navy Focal Card) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-xl bg-[#F4EDE0] border border-[#C7B99E]">
          <div className="text-xs font-mono text-[#384D6B]">Score Progression Delta</div>
          <div
            className={`mt-2 font-mono text-2xl font-semibold tabular-nums ${
              analytics.scoreDelta >= 0 ? 'text-[#166534]' : 'text-[#92400E]'
            }`}
          >
            {analytics.scoreDelta >= 0 ? '+' : ''}
            {analytics.scoreDelta}%
          </div>
          <div className="text-xs text-[#4B5F7D] mt-1">First scan vs. latest scan</div>
        </div>

        <div className="p-5 rounded-xl bg-[#F4EDE0] border border-[#C7B99E]">
          <div className="text-xs font-mono text-[#384D6B]">Top Performing Role</div>
          <div className="mt-2 font-display text-base font-semibold text-[#0F2342] truncate">
            {analytics.topRole}
          </div>
          <div className="text-xs text-[#4B5F7D] mt-1">Highest compatibility achieved</div>
        </div>

        <div className="p-5 rounded-xl bg-[#F4EDE0] border border-[#C7B99E]">
          <div className="text-xs font-mono text-[#384D6B]">Most Frequent Skill Gap</div>
          <div className="mt-2 font-display text-base font-semibold text-[#92400E] truncate">
            {analytics.topMissingSkill}
          </div>
          <div className="text-xs text-[#4B5F7D] mt-1">Prioritize adding verified evidence</div>
        </div>

        <div className="p-5 rounded-xl bg-[#0F2342] border border-[#19325A] text-[#F4EDE0]">
          <div className="text-xs font-mono text-[#C8D3E4]">Mean Compatibility</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-[#FBBF24] tabular-nums">
            {analytics.avgMatchScore}%
          </div>
          <div className="text-xs text-[#B9C5D8] mt-1">
            Across {analytics.totalScans} total evaluations
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 p-6 rounded-2xl bg-[#F4EDE0] border border-[#C7B99E] space-y-4">
          <div>
            <h2 className="font-hud text-sm tracking-wider uppercase text-[#0F2342]">
              {period === 'monthly' ? 'Monthly' : 'Weekly'} Compatibility Trajectory
            </h2>
            <p className="text-xs text-[#384D6B] mt-0.5">
              Mean overall match score compared against exact keyword match rate
            </p>
          </div>
          <MatchTrendChart points={analytics.trend} />
        </div>

        <div className="lg:col-span-5 p-6 rounded-2xl bg-[#F4EDE0] border border-[#C7B99E] space-y-4">
          <div>
            <h2 className="font-hud text-sm tracking-wider uppercase text-[#0F2342]">
              Skill Gap Breakdown
            </h2>
            <p className="text-xs text-[#384D6B] mt-0.5">
              Category proportions across all recorded ATS audits
            </p>
          </div>
          <SkillGapBarChart gaps={analytics.skillGaps} />
        </div>
      </div>

      <div className="rounded-2xl bg-[#F4EDE0] border border-[#C7B99E] overflow-hidden">
        <div className="px-6 py-4 border-b border-[#C7B99E] bg-[#DDD2BC]/60">
          <h2 className="font-hud text-sm tracking-wider uppercase text-[#0F2342]">
            Application Funnel Summary
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#C7B99E] text-xs font-mono uppercase text-[#384D6B] bg-[#DDD2BC]/40">
                <th className="py-3 px-6">Pipeline Stage</th>
                <th className="py-3 px-4 text-right">Count</th>
                <th className="py-3 px-6 text-right">Share of Tracked Jobs</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#C7B99E] text-sm">
              {STATUS_ROWS.map((row) => {
                const count = analytics.statusBreakdown[row.key] ?? 0;
                const share =
                  analytics.savedJobsCount > 0
                    ? Math.round((count / analytics.savedJobsCount) * 100)
                    : 0;
                return (
                  <tr key={row.key} className="hover:bg-[#DDD2BC]/50 transition-colors">
                    <td className="py-3 px-6 text-[#0F2342] font-medium">{row.label}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#0F2342] font-semibold">
                      {count}
                    </td>
                    <td className="py-3 px-6 text-right font-mono tabular-nums text-[#384D6B]">
                      {share}%
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
