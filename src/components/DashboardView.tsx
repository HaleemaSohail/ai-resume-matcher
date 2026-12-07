import {
  ArrowUpRight,
  FileSearch,
  FolderKanban,
  History,
} from 'lucide-react';
import {
  AiJobMatchingModule,
  FurtherSkillDevModule,
  GravitationalHubPanel,
  PerformanceMetricsModule,
  PipelineOverviewModule,
  SkillGapAnalysisModule,
  TopMatchOrbitModule,
} from './HolographicModules';
import type { AnalyticsOverview, ScanRecord, UserProfile } from '../types';

export type NavSection = 'overview' | 'analyzer' | 'history' | 'analytics' | 'settings';

interface DashboardViewProps {
  user: UserProfile;
  analytics: AnalyticsOverview | null;
  recentScans: ScanRecord[];
  loading: boolean;
  period: 'weekly' | 'monthly';
  onChangePeriod: (period: 'weekly' | 'monthly') => void;
  onNavigate: (section: NavSection) => void;
  onInspectScan: (scan: ScanRecord) => void;
}

export function DashboardView({
  user,
  analytics,
  recentScans,
  loading,
  period,
  onChangePeriod,
  onNavigate,
  onInspectScan,
}: DashboardViewProps) {
  if (loading && !analytics) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((idx) => (
            <div key={idx} className="h-24 rounded-xl bg-[#F4EDE0] border border-[#C7B99E] animate-pulse" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-8 h-80 rounded-2xl bg-[#0F2342] animate-pulse" />
          <div className="lg:col-span-4 h-80 rounded-2xl bg-[#0F2342] animate-pulse" />
        </div>
      </div>
    );
  }

  const totalScans = analytics?.totalScans ?? 0;
  const avgScore = analytics?.avgMatchScore ?? 0;
  const appsTracked = analytics?.applicationsTracked ?? 0;
  const savedJobs = analytics?.savedJobsCount ?? 0;
  const latestScan = recentScans[0] ?? null;
  const breakdown = analytics?.statusBreakdown ?? {
    saved: 0,
    applied: 0,
    interviewing: 0,
    offer: 0,
    archived: 0,
  };

  return (
    <div className="space-y-6">
      {/* Control Room Header & Action Triggers */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#92400E] font-semibold">
            Telemetry Command · {user.role === 'admin' ? 'Admin Grid' : 'Job Seeker Orbit'}
          </div>
          <h1 className="font-hud text-xl sm:text-2xl font-bold text-[#0F2342] tracking-wide mt-1">
            Welcome back, <span className="text-[#B45309]">{user.name}</span>
          </h1>
          <p className="text-xs sm:text-sm text-[#384D6B] mt-1">
            Monitor your ATS gravitational field, career constellation alignment, and live application pipeline.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('analyzer')}
            className="px-4 py-2 bg-gradient-to-r from-[#F59E0B] to-[#FBBF24] hover:from-[#D97706] hover:to-[#F59E0B] text-[#0F2342] text-xs font-semibold rounded-lg transition-all shadow-sm flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileSearch className="w-4 h-4" />
            <span>Analyze New CV</span>
          </button>
          {user.role !== 'admin' && (
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="px-4 py-2 bg-[#F4EDE0] hover:bg-[#DDD2BC] border border-[#B4A486] text-[#0F2342] text-xs font-medium rounded-lg transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <History className="w-4 h-4 text-[#0F2342]" />
              <span>History Logs</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('analytics')}
            className="px-4 py-2 bg-[#F4EDE0] hover:bg-[#DDD2BC] border border-[#B4A486] text-[#0F2342] text-xs font-medium rounded-lg transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FolderKanban className="w-4 h-4 text-[#B45309]" />
            <span>Full Reports</span>
          </button>
        </div>
      </div>

      {/* 4-Column KPI Strip (3 Linen Cards + 1 Deep Navy Focal Score Card) */}
      <section aria-label="Key performance figures" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-[#F4EDE0] border border-[#C7B99E] shadow-xs">
          <div className="text-xs font-mono text-[#384D6B]">Total CVs Scanned</div>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="font-mono text-2xl font-bold text-[#0F2342] tabular-nums">{totalScans}</span>
            <span className="text-[11px] text-[#166534] font-mono font-semibold">Unlimited</span>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[#0F2342] border border-[#19325A] text-[#F4EDE0] shadow-sm">
          <div className="flex items-center justify-between text-xs text-[#C8D3E4]">
            <span className="font-mono">Average Match Score</span>
            <span className="font-mono text-[#FBBF24] tabular-nums">
              {(analytics?.scoreDelta ?? 0) >= 0 ? '+' : ''}
              {analytics?.scoreDelta ?? 0}% trend
            </span>
          </div>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="font-mono text-2xl font-bold text-[#F4EDE0] tabular-nums">{avgScore}%</span>
            <span className="text-[11px] text-[#E2D9C8]">ATS Readiness</span>
          </div>
          <div className="mt-2.5 h-1.5 w-full bg-[#19325A] rounded-sm overflow-hidden">
            <div className="h-full bg-[#F59E0B]" style={{ width: `${Math.min(100, avgScore)}%` }} />
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[#F4EDE0] border border-[#C7B99E] shadow-xs">
          <div className="text-xs font-mono text-[#384D6B]">Applications Tracked</div>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="font-mono text-2xl font-bold text-[#0F2342] tabular-nums">{appsTracked}</span>
            <span className="text-[11px] text-[#92400E] font-mono font-semibold">
              {breakdown.interviewing} interviewing
            </span>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[#F4EDE0] border border-[#C7B99E] shadow-xs">
          <div className="text-xs font-mono text-[#384D6B]">Saved Job Specs</div>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <span className="font-mono text-2xl font-bold text-[#0F2342] tabular-nums">{savedJobs}</span>
            <span className="text-[11px] text-[#384D6B] truncate max-w-[150px]">
              Top gap: {analytics?.topMissingSkill ?? '—'}
            </span>
          </div>
        </div>
      </section>

      {/* Primary Orbital Cockpit Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left & Center Analytical Core (8 cols) */}
        <div className="xl:col-span-8 space-y-5">
          <GravitationalHubPanel
            user={user}
            analytics={analytics}
            recentScans={recentScans}
            onOpenAnalyzer={() => onNavigate('analyzer')}
            onInspectScan={onInspectScan}
          />

          <PerformanceMetricsModule
            analytics={analytics}
            period={period}
            onChangePeriod={onChangePeriod}
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <PipelineOverviewModule
              analytics={analytics}
              onOpenHistory={() => onNavigate(user.role === 'admin' ? 'analytics' : 'history')}
            />

            <SkillGapAnalysisModule
              analytics={analytics}
              latestScan={latestScan}
              onOpenAnalyzer={() => onNavigate('analyzer')}
            />
          </div>
        </div>

        {/* Right Orbital Modules (4 cols) */}
        <div className="xl:col-span-4 space-y-5">
          <TopMatchOrbitModule
            user={user}
            recentScans={recentScans}
            onInspectScan={onInspectScan}
            onOpenAnalyzer={() => onNavigate('analyzer')}
          />

          <FurtherSkillDevModule
            recentScans={recentScans}
            onOpenAnalyzer={() => onNavigate('analyzer')}
            onInspectScan={onInspectScan}
          />

          <AiJobMatchingModule
            recentScans={recentScans}
            onInspectScan={onInspectScan}
            onOpenAnalyzer={() => onNavigate('analyzer')}
          />
        </div>
      </div>

      {/* Recent ATS Analyses Telemetry Log */}
      <section className="rounded-2xl bg-[#F4EDE0] border border-[#C7B99E] overflow-hidden shadow-xs">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#C7B99E] bg-[#DDD2BC]/60">
          <div>
            <h2 className="font-hud text-xs sm:text-sm tracking-[0.12em] uppercase text-[#0F2342]">
              Recent ATS Analyses
            </h2>
            <p className="text-xs text-[#384D6B] mt-0.5">
              Latest compatibility evaluations and keyword gap audits
            </p>
          </div>
          {user.role !== 'admin' && (
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="text-xs font-mono font-semibold text-[#92400E] hover:text-[#0F2342] flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              <span>View all history</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {recentScans.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm font-medium text-[#0F2342]">No CV scans recorded yet.</p>
            <p className="text-xs text-[#384D6B] max-w-md mx-auto">
              Upload a PDF or DOCX CV alongside a target job description to populate your SMART ATS telemetry.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('analyzer')}
              className="px-4 py-2 bg-gradient-to-r from-[#F59E0B] to-[#FBBF24] text-[#0F2342] text-xs font-semibold rounded-lg transition-all shadow-sm cursor-pointer"
            >
              Run First ATS Scan
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#C7B99E] text-[11px] font-mono uppercase text-[#384D6B] bg-[#DDD2BC]/40">
                  <th className="py-3 px-6">Target Role</th>
                  <th className="py-3 px-4">Company</th>
                  <th className="py-3 px-4 text-right">ATS Score</th>
                  <th className="py-3 px-4 text-right">Keywords</th>
                  <th className="py-3 px-4 text-right">Missing Gaps</th>
                  <th className="py-3 px-6 text-right">Scanned</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#C7B99E] text-sm">
                {recentScans.slice(0, 5).map((scan) => {
                  const scoreLabel =
                    scan.overallScore >= 80
                      ? 'Strong'
                      : scan.overallScore >= 60
                        ? 'Moderate'
                        : 'Low';
                  const scoreColor =
                    scan.overallScore >= 80
                      ? 'text-[#166534]'
                      : scan.overallScore >= 60
                        ? 'text-[#92400E]'
                        : 'text-[#BE123C]';
                  const missingTotal = scan.missingHardSkills.length + scan.missingSoftSkills.length;
                  return (
                    <tr
                      key={scan.id}
                      onClick={() => onInspectScan(scan)}
                      className="hover:bg-[#DDD2BC] cursor-pointer transition-colors"
                    >
                      <td className="py-3 px-6 font-medium text-[#0F2342]">{scan.jobTitle}</td>
                      <td className="py-3 px-4 text-[#384D6B]">
                        {scan.companyName || scan.candidateName || '—'}
                      </td>
                      <td className={`py-3 px-4 text-right font-mono tabular-nums font-semibold ${scoreColor}`}>
                        {scan.overallScore}% · {scoreLabel}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-[#1E3557]">
                        {scan.keywordScore}%
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-[#1E3557]">
                        {missingTotal}
                      </td>
                      <td className="py-3 px-6 text-right font-mono tabular-nums text-xs text-[#384D6B]">
                        {new Date(scan.createdAt).toLocaleDateString()}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
