import { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  FileSearch,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  ShieldCheck,
  X,
} from 'lucide-react';
import { AdminView } from './components/AdminView';
import { AnalyticsView } from './components/AnalyticsView';
import { AnalyzerView } from './components/AnalyzerView';
import { AuthScreen } from './components/AuthScreen';
import { BrandLogo } from './components/BrandLogo';
import { CosmicBackdrop } from './components/CosmicBackdrop';
import { DashboardView, type NavSection } from './components/DashboardView';
import { HistoryView } from './components/HistoryView';
import { SettingsView } from './components/SettingsView';
import { SharedReportView } from './components/SharedReportView';
import { SmoothAtSGraph } from './components/SmoothAtSGraph';
import { apiRequest } from './lib/api';
import type { AnalyticsOverview, ResumeVersion, SavedJob, ScanRecord, UserProfile } from './types';

type AppSection = NavSection | 'admin';

function getScanScoreValue(scan: ScanRecord): number {
  const candidate =
    (scan as unknown as Record<string, unknown>).score ??
    (scan as unknown as Record<string, unknown>).atsScore ??
    (scan as unknown as Record<string, unknown>).overallScore ??
    0;
  const num = Number(candidate);
  return Number.isFinite(num) ? Math.max(0, Math.min(100, num)) : 0;
}

export default function App() {
  const [shareToken, setShareToken] = useState<string | null>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('share');
  });

  // In-memory JWT Bearer token (never persisted to localStorage)
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);

  const [section, setSection] = useState<AppSection>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [period, setPeriod] = useState<'weekly' | 'monthly'>('weekly');
  const [analytics, setAnalytics] = useState<AnalyticsOverview | null>(null);
  const [scans, setScans] = useState<ScanRecord[]>([]);
  const [jobs, setJobs] = useState<SavedJob[]>([]);
  const [resumes, setResumes] = useState<ResumeVersion[]>([]);
  const [loadingWorkspace, setLoadingWorkspace] = useState(false);

  const [inspectedScan, setInspectedScan] = useState<ScanRecord | null>(null);
  const [prefillJd, setPrefillJd] = useState<{
    title: string;
    company: string;
    jd: string;
    resumeId?: number | null;
  } | null>(null);

  const loadAnalytics = useCallback(
    async (activeToken: string, activePeriod: 'weekly' | 'monthly') => {
      const res = await apiRequest<{ analytics: AnalyticsOverview }>(
        `/api/analytics?period=${activePeriod}`,
        {},
        activeToken
      );
      setAnalytics(res.analytics);
    },
    []
  );

  const loadScans = useCallback(
    async (
      activeToken: string,
      filters?: { q: string; minScore: number; from: string; to: string }
    ) => {
      const qs = new URLSearchParams();
      if (filters?.q) qs.set('q', filters.q);
      if (filters?.minScore) qs.set('minScore', String(filters.minScore));
      if (filters?.from) qs.set('from', filters.from);
      if (filters?.to) qs.set('to', filters.to);
      const queryStr = qs.toString();
      const res = await apiRequest<{ scans: ScanRecord[] }>(
        `/api/scans${queryStr ? `?${queryStr}` : ''}`,
        {},
        activeToken
      );
      setScans(res.scans);
    },
    []
  );

  const loadJobs = useCallback(async (activeToken: string) => {
    const res = await apiRequest<{ jobs: SavedJob[] }>('/api/jobs', {}, activeToken);
    setJobs(res.jobs);
  }, []);

  const loadResumes = useCallback(async (activeToken: string) => {
    const res = await apiRequest<{ resumes: ResumeVersion[] }>('/api/resumes', {}, activeToken);
    setResumes(res.resumes);
  }, []);

  const hydrateWorkspace = useCallback(
    async (activeToken: string, activePeriod: 'weekly' | 'monthly') => {
      setLoadingWorkspace(true);
      try {
        await Promise.all([
          loadAnalytics(activeToken, activePeriod),
          loadScans(activeToken),
          loadJobs(activeToken),
          loadResumes(activeToken),
        ]);
      } finally {
        setLoadingWorkspace(false);
      }
    },
    [loadAnalytics, loadJobs, loadResumes, loadScans]
  );

  useEffect(() => {
    if (token && user) {
      void loadAnalytics(token, period);
    }
  }, [period, token, user, loadAnalytics]);

  const isAdminAccount = (profile: UserProfile | null): boolean =>
    Boolean(
      profile &&
        String(profile.role) === 'admin' &&
        profile.email.trim().toLowerCase() === 'haleemasohail141@gmail.com'
    );

  const handleRefreshScans = useCallback(
    (filters?: { q: string; minScore: number; from: string; to: string }) => {
      if (token) {
        void loadScans(token, filters);
      }
    },
    [token, loadScans]
  );

  useEffect(() => {
    if (!token || !user) return;
    if (section === 'history' && !isAdminAccount(user)) {
      void Promise.all([loadScans(token), loadJobs(token)]);
    }
  }, [section, token, user, loadScans, loadJobs]);

  const handleAuthenticated = (nextToken: string, nextUser: UserProfile) => {
    setToken(nextToken);
    setUser(nextUser);
    setSection(isAdminAccount(nextUser) ? 'admin' : 'overview');
    void hydrateWorkspace(nextToken, period);
  };

  const handleSignOut = () => {
    setToken(null);
    setUser(null);
    setScans([]);
    setJobs([]);
    setResumes([]);
    setAnalytics(null);
    setInspectedScan(null);
    setPrefillJd(null);
  };

  if (shareToken) {
    return (
      <SharedReportView
        shareToken={shareToken}
        onExit={() => {
          setShareToken(null);
          window.history.replaceState({}, '', window.location.pathname);
        }}
      />
    );
  }

  if (!token || !user) {
    return <AuthScreen onAuthenticated={handleAuthenticated} />;
  }

  const isAdmin = isAdminAccount(user);
  const activeSection: AppSection = isAdmin
    ? section === 'history'
      ? 'admin'
      : section
    : section === 'admin'
      ? 'overview'
      : section;

  const navItems: { id: AppSection; label: string; icon: typeof LayoutDashboard }[] = [
    ...(isAdmin
      ? [{ id: 'admin' as const, label: 'Admin Console', icon: ShieldCheck }]
      : []),
    { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'analyzer', label: 'ATS Matcher', icon: FileSearch },
    ...(!isAdmin
      ? [{ id: 'history' as const, label: 'History & Jobs', icon: History }]
      : []),
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const sectionTitle =
    navItems.find((n) => n.id === activeSection)?.label ?? 'Workspace';

  const openScanInAnalyzer = (scan: ScanRecord) => {
    setInspectedScan(scan);
    setPrefillJd(null);
    setSection('analyzer');
    setMobileMenuOpen(false);
  };

  const userInitials =
    user.name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || 'U';

  const graphData =
    scans.length > 0
      ? [...scans]
          .slice(0, 8)
          .reverse()
          .map((scan, idx) => ({
            label: `Scan ${idx + 1}`,
            score: getScanScoreValue(scan),
          }))
      : undefined;

  return (
    <div className="min-h-screen bg-[#E7DEC9] text-[#0F2342] flex relative">
      <CosmicBackdrop />

      {/* Desktop Deep Navy Sidebar */}
      <aside className="hidden lg:flex lg:w-64.5 lg:shrink-0 lg:flex-col lg:sticky lg:top-0 lg:h-screen relative z-20 border-r border-[#19325A] bg-[#0F2342] text-[#F4EDE0]">
        <div className="h-16 px-5 flex items-center border-b border-[#19325A]">
          <BrandLogo tone="on-navy" subtitle="Orbital HUD v4" />
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1.5" aria-label="Workspace navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`w-full px-3.5 py-2.5 rounded-xl text-sm font-medium flex items-center gap-3 transition-all whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[#19325A] text-[#F4EDE0] border border-[#F59E0B]/45 shadow-sm'
                    : 'text-[#C8D3E4] hover:text-[#F4EDE0] hover:bg-[#19325A]/65 border border-transparent'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    active ? 'text-[#FBBF24]' : 'text-[#94A7C4]'
                  }`}
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Workspace Summary, User Account & Bottom-Left SMART ATS Corner Anchor */}
        <div className="p-4 border-t border-[#19325A] space-y-3">
          <div className="p-3.5 rounded-xl bg-[#19325A] border border-[#2B4A7C] space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#E2D9C8] font-medium">Completed Scans</span>
              <span className="font-mono text-[#FBBF24] tabular-nums">{scans.length}</span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#C8D3E4]">Saved CVs</span>
              <span className="font-mono text-[#F4EDE0] tabular-nums">{resumes.length}</span>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-full bg-[#19325A] border border-[#FBBF24] flex items-center justify-center text-xs font-semibold text-[#FBBF24] shrink-0">
                {userInitials}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-medium text-[#F4EDE0] truncate">{user.name}</div>
                <div className="text-[11px] text-[#C8D3E4] truncate">{user.email}</div>
              </div>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              title="Sign Out"
              aria-label="Sign Out"
              className="p-2 text-[#C8D3E4] hover:text-[#F4EDE0] rounded-lg hover:bg-[#19325A] shrink-0 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>

          <div className="pt-2 border-t border-[#19325A] flex items-center justify-between">
            <BrandLogo size="sm" tone="on-navy" />
            <span className="text-[9px] font-mono uppercase tracking-[0.16em] text-[#FBBF24]">
              LIVE HUD
            </span>
          </div>
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#0F2342]/60 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-64 max-w-[80vw] bg-[#0F2342] text-[#F4EDE0] border-r border-[#19325A] flex flex-col z-10">
            <div className="h-16 px-5 flex items-center justify-between border-b border-[#19325A]">
              <BrandLogo size="sm" tone="on-navy" />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="p-2 text-[#C8D3E4] hover:text-[#F4EDE0]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSection(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full px-3.5 py-2.5 rounded-lg text-sm font-medium flex items-center gap-3 ${
                      active ? 'bg-[#19325A] text-[#F4EDE0]' : 'text-[#C8D3E4] hover:text-[#F4EDE0]'
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 ${
                        active ? 'text-[#FBBF24]' : 'text-[#94A7C4]'
                      }`}
                    />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-[#19325A] space-y-3">
              <BrandLogo size="sm" tone="on-navy" />
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full py-2 px-3 bg-[#19325A] border border-[#2B4A7C] rounded-lg text-xs text-[#E2D9C8] flex items-center justify-center gap-2"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Linen Viewport */}
      <div className="flex-1 flex flex-col min-w-0 relative z-10">
        <header className="h-16 px-4 sm:px-8 border-b border-[#C7B99E] flex items-center justify-between gap-6 bg-[#F4EDE0]/92 backdrop-blur-md sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-2 text-[#384D6B] hover:text-[#0F2342] rounded-lg hover:bg-[#DDD2BC]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="lg:hidden">
              <BrandLogo size="sm" tone="on-linen" />
            </div>
            <div className="hidden sm:flex items-center text-xs font-mono text-[#384D6B] truncate">
              <span className="uppercase tracking-[0.14em]">SMART ATS //</span>
              <span className="ml-2 text-[#0F2342] font-semibold">{sectionTitle}</span>
            </div>
          </div>

          <nav className="hidden xl:flex items-center gap-6 text-xs font-mono uppercase tracking-wider text-[#384D6B]">
            {isAdmin && (
              <button
                type="button"
                onClick={() => setSection('admin')}
                className="hover:text-[#0F2342] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Admin
              </button>
            )}
            <button
              type="button"
              onClick={() => setSection('overview')}
              className="hover:text-[#0F2342] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Overview
            </button>
            <button
              type="button"
              onClick={() => setSection('analyzer')}
              className="hover:text-[#0F2342] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Matcher
            </button>
            {!isAdmin && (
              <button
                type="button"
                onClick={() => setSection('history')}
                className="hover:text-[#0F2342] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                History
              </button>
            )}
            <button
              type="button"
              onClick={() => setSection('analytics')}
              className="hover:text-[#0F2342] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Reports
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden md:inline-flex items-center px-2.5 py-1 rounded-md bg-[#DDD2BC] border border-[#C7B99E] text-[10px] font-mono uppercase text-[#0F2342]">
              {user.promptPreferences.strictness} · {user.promptPreferences.bulletTone}
            </span>
            <button
              type="button"
              onClick={() => {
                setInspectedScan(null);
                setSection('analyzer');
              }}
              className="px-4 py-2 bg-linear-to-r from-[#F59E0B] to-[#FBBF24] hover:from-[#D97706] hover:to-[#F59E0B] text-[#0F2342] text-xs font-semibold rounded-lg transition-all shadow-sm whitespace-nowrap shrink-0 cursor-pointer"
            >
              New ATS Scan
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-360 w-full mx-auto">
          {activeSection === 'overview' && (
            <div className="space-y-6">
              <DashboardView
                user={user}
                analytics={analytics}
                recentScans={scans}
                loading={loadingWorkspace}
                period={period}
                onChangePeriod={setPeriod}
                onNavigate={(nav) => setSection(nav)}
                onInspectScan={openScanInAnalyzer}
              />
              <SmoothAtSGraph data={graphData} />
            </div>
          )}

          {activeSection === 'analyzer' && (
            <AnalyzerView
              token={token}
              user={user}
              resumes={resumes}
              prefillJd={prefillJd}
              initialScan={inspectedScan}
              onScanComplete={(newScan, updatedUser) => {
                setUser(updatedUser);
                setScans((prev) => [newScan, ...prev.filter((s) => s.id !== newScan.id)]);
                void Promise.all([
                  loadScans(token),
                  loadAnalytics(token, period),
                  loadJobs(token),
                ]);
              }}
              onResumeUploaded={(resume) => {
                setResumes((prev) => [resume, ...prev]);
              }}
              onJobSaved={() => {
                void loadJobs(token);
                void loadAnalytics(token, period);
              }}
            />
          )}

          {activeSection === 'history' && !isAdmin && (
            <HistoryView
              token={token}
              scans={scans}
              jobs={jobs}
              resumes={resumes}
              onRefreshScans={handleRefreshScans}
              onInspectScan={openScanInAnalyzer}
              onScanDeleted={(scanId) => {
                setScans((prev) => prev.filter((s) => s.id !== scanId));
                void loadAnalytics(token, period);
              }}
              onJobsChanged={() => {
                void loadJobs(token);
                void loadAnalytics(token, period);
              }}
              onRunMatchForJob={(job) => {
                setInspectedScan(null);
                setPrefillJd({
                  title: job.title,
                  company: job.company,
                  jd: job.jobDescription,
                  resumeId: job.linkedResumeId,
                });
                setSection('analyzer');
              }}
            />
          )}

          {activeSection === 'analytics' && (
            <div className="space-y-6">
              <AnalyticsView
                user={user}
                analytics={analytics}
                period={period}
                onChangePeriod={setPeriod}
              />
              <SmoothAtSGraph data={graphData} />
            </div>
          )}

          {activeSection === 'settings' && (
            <SettingsView
              token={token}
              user={user}
              onUserUpdated={(updatedUser) => setUser(updatedUser)}
            />
          )}

          {activeSection === 'admin' && isAdmin && (
            <AdminView token={token} currentUser={user} />
          )}
        </main>
      </div>
    </div>
  );
}