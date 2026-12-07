import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Database,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import { apiRequest, ApiError } from '../lib/api';
import type { UserProfile } from '../types';

type AdminRole = 'user' | 'admin';

interface AdminUserSummary {
  id: number;
  name: string;
  email: string;
  role: AdminRole | string;
  scanCount: number;
  resumeCount: number;
  jobCount: number;
  createdAt: string;
}

interface AdminScanSummary {
  id: number;
  userId?: number;
  jobTitle: string;
  companyName?: string;
  candidateName?: string;
  userName: string;
  userEmail: string;
  userRole?: string;
  resumeFileName?: string | null;
  resumeVersionLabel?: string | null;
  summary?: string;
  overallScore: number;
  keywordScore: number;
  scoreStatus?: string;
  missingCount: number;
  createdAt: string;
}

interface AdminErrorLog {
  id: number;
  route: string;
  message: string;
  createdAt?: string;
  created_at?: string;
}

interface AdminBackupItem {
  filename: string;
  createdAt: string;
  sizeBytes: number;
}

interface AdminOverviewData {
  stats: {
    totalUsers: number;
    jobSeekerUsers?: number;
    adminUsers: number;
    totalScans: number;
    avgPlatformScore: number;
    totalResumes: number;
    totalSavedJobs: number;
    errorCount: number;
  };
  users: AdminUserSummary[];
  recentScans: AdminScanSummary[];
  errorLogs: AdminErrorLog[];
  backups: AdminBackupItem[];
}

interface AdminViewProps {
  token: string;
  currentUser: UserProfile;
}

type AdminTab = 'scans' | 'users' | 'system';

function formatSafeDate(value: string | undefined, withTime = false): string {
  if (!value) return '—';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return '—';
  return withTime ? parsed.toLocaleString() : parsed.toLocaleDateString();
}

function getScoreBadgeClasses(score: number): string {
  if (score >= 80) {
    return 'bg-[#DCFCE7] border-[#86EFAC] text-[#166534]';
  }
  if (score >= 60) {
    return 'bg-[#FEF3C7] border-[#FCD34D] text-[#92400E]';
  }
  return 'bg-[#FFE4E6] border-[#FDA4AF] text-[#9F1239]';
}

export function AdminView({ token, currentUser }: AdminViewProps) {
  const isAdmin =
    String(currentUser.role) === 'admin' &&
    currentUser.email.trim().toLowerCase() === 'haleemasohail141@gmail.com';

  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [scans, setScans] = useState<AdminScanSummary[]>([]);
  const [loading, setLoading] = useState(isAdmin);
  const [tab, setTab] = useState<AdminTab>('scans');
  const [search, setSearch] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [confirmDeleteUserId, setConfirmDeleteUserId] = useState<number | null>(null);
  const [confirmDeleteScanId, setConfirmDeleteScanId] = useState<number | null>(null);
  const [busyAction, setBusyAction] = useState(false);

  const requestSeqRef = useRef(0);

  const loadOverview = useCallback(
    async (showFullSkeleton = false) => {
      if (!isAdmin || !token) {
        setLoading(false);
        return;
      }

      const seq = ++requestSeqRef.current;
      if (showFullSkeleton) {
        setLoading(true);
      }
      setError('');

      try {
        const [overviewRes, scansRes] = await Promise.all([
          apiRequest<AdminOverviewData>('/api/admin/overview', {}, token),
          apiRequest<{ scans: AdminScanSummary[] }>('/api/admin/scans', {}, token),
        ]);
        if (seq !== requestSeqRef.current) return;
        setData(overviewRes);
        setScans(scansRes.scans ?? overviewRes.recentScans ?? []);
      } catch (err) {
        if (seq !== requestSeqRef.current) return;
        setError(err instanceof ApiError ? err.message : 'Unable to load admin workspace data.');
      } finally {
        if (seq === requestSeqRef.current) {
          setLoading(false);
        }
      }
    },
    [isAdmin, token]
  );

  useEffect(() => {
    if (!isAdmin) {
      setLoading(false);
      return;
    }
    void loadOverview(true);
  }, [isAdmin, loadOverview]);

  const runAdminMutation = async (
    action: () => Promise<void>,
    successMessage: string,
    fallbackError: string
  ) => {
    if (busyAction || !isAdmin) return;
    setBusyAction(true);
    setNotice('');
    setError('');
    try {
      await action();
      setNotice(successMessage);
      await loadOverview(false);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : fallbackError);
    } finally {
      setBusyAction(false);
    }
  };

  const handleDeleteUser = (userId: number) => {
    void runAdminMutation(
      async () => {
        await apiRequest(`/api/admin/users/${userId}`, { method: 'DELETE' }, token);
        setConfirmDeleteUserId(null);
      },
      'Job Seeker account removed.',
      'Could not delete user.'
    );
  };

  const handleDeleteScan = (scanId: number) => {
    void runAdminMutation(
      async () => {
        await apiRequest(`/api/admin/scans/${scanId}`, { method: 'DELETE' }, token);
        setConfirmDeleteScanId(null);
      },
      'Scan record deleted.',
      'Could not delete scan.'
    );
  };

  const handleCreateBackup = () => {
    void runAdminMutation(
      async () => {
        await apiRequest('/api/admin/backups/create', { method: 'POST' }, token);
      },
      'Admin database snapshot created.',
      'Backup creation failed.'
    );
  };

  const handleClearErrors = () => {
    void runAdminMutation(
      async () => {
        await apiRequest('/api/admin/errors', { method: 'DELETE' }, token);
      },
      'System error logs cleared.',
      'Could not clear error logs.'
    );
  };

  const query = search.trim().toLowerCase();

  const filteredUsers = useMemo(() => {
    if (!data?.users) return [];
    if (!query) return data.users;
    return data.users.filter(
      (u) =>
        u.name.toLowerCase().includes(query) ||
        u.email.toLowerCase().includes(query) ||
        String(u.role).toLowerCase().includes(query)
    );
  }, [data, query]);

  const filteredScans = useMemo(() => {
    const source = scans.length > 0 ? scans : (data?.recentScans ?? []);
    if (!query) return source;
    return source.filter(
      (s) =>
        s.jobTitle.toLowerCase().includes(query) ||
        (s.companyName ?? '').toLowerCase().includes(query) ||
        (s.candidateName ?? '').toLowerCase().includes(query) ||
        (s.resumeFileName ?? '').toLowerCase().includes(query) ||
        (s.summary ?? '').toLowerCase().includes(query) ||
        (s.scoreStatus ?? '').toLowerCase().includes(query) ||
        s.userName.toLowerCase().includes(query) ||
        s.userEmail.toLowerCase().includes(query)
    );
  }, [scans, data, query]);

  if (!isAdmin) {
    return null;
  }

  return (
    <div className="space-y-6">
      <div className="p-5 sm:p-6 rounded-xl bg-[#0F2342] border border-[#19325A] text-[#F4EDE0] flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-[0_10px_28px_rgba(15,35,66,0.18)]">
        <div className="space-y-1">
          <div className="text-xs font-mono text-[#FBBF24] flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Restricted Admin Console · {currentUser.email}</span>
          </div>
          <h1 className="font-display text-2xl font-semibold text-[#F4EDE0] tracking-tight">
            Platform Administration & Audit Control
          </h1>
          <p className="text-xs sm:text-sm text-[#C8D3E4]">
            Manage user accounts, role permissions, ATS scan records, server error logs, and database backups.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            disabled={loading || busyAction}
            onClick={() => void loadOverview(false)}
            className="px-4 py-2 bg-[#19325A] hover:bg-[#234170] disabled:opacity-60 disabled:cursor-not-allowed border border-[#2B4A7C] text-[#F4EDE0] text-xs font-medium rounded-lg transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#FBBF24] ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh Data</span>
          </button>
          <button
            type="button"
            disabled={busyAction}
            onClick={handleCreateBackup}
            className="px-4 py-2 bg-linear-to-r from-[#F59E0B] to-[#FBBF24] hover:from-[#D97706] hover:to-[#F59E0B] disabled:opacity-60 disabled:cursor-not-allowed text-[#0F2342] text-xs font-semibold rounded-lg transition-all shadow-sm flex items-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <Database className="w-3.5 h-3.5" />
            <span>Create Snapshot</span>
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="p-3.5 rounded-lg bg-[#4C1120] border border-[#FDA4AF]/70 text-xs text-[#FFE4E8]"
        >
          {error}
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="p-3.5 rounded-lg bg-[#DCFCE7] border border-[#86EFAC] text-xs text-[#166534] font-medium"
        >
          {notice}
        </div>
      )}

      <section aria-label="Platform totals" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-xl bg-[#F4EDE0] border border-[#C7B99E]">
          <div className="text-xs text-[#384D6B]">Registered Users</div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="font-mono text-3xl font-semibold text-[#0F2342] tabular-nums">
              {data?.stats.totalUsers ?? '—'}
            </span>
            <span className="text-xs text-[#92400E] font-mono tabular-nums font-semibold">
              {data?.stats.adminUsers ?? 0} admin
            </span>
          </div>
        </div>

        <div className="p-5 rounded-xl bg-[#0F2342] border border-[#19325A] text-[#F4EDE0]">
          <div className="flex items-center justify-between text-xs text-[#C8D3E4]">
            <span>Job Seeker ATS Scans</span>
            <span className="font-mono text-[#FBBF24] tabular-nums">
              Avg {data?.stats.avgPlatformScore ?? 0}%
            </span>
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="font-mono text-3xl font-semibold text-[#F4EDE0] tabular-nums">
              {data?.stats.totalScans ?? '—'}
            </span>
            <span className="text-xs text-[#E2D9C8]">Candidate Analyses</span>
          </div>
        </div>

        <div className="p-5 rounded-xl bg-[#F4EDE0] border border-[#C7B99E]">
          <div className="text-xs text-[#384D6B]">CV Files & Saved Jobs</div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="font-mono text-3xl font-semibold text-[#0F2342] tabular-nums">
              {data ? data.stats.totalResumes : '—'}
            </span>
            <span className="text-xs text-[#384D6B] font-mono tabular-nums">
              {data?.stats.totalSavedJobs ?? 0} tracked jobs
            </span>
          </div>
        </div>

        <div className="p-5 rounded-xl bg-[#F4EDE0] border border-[#C7B99E]">
          <div className="text-xs text-[#384D6B]">System Error Logs</div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="font-mono text-3xl font-semibold text-[#0F2342] tabular-nums">
              {data?.stats.errorCount ?? '—'}
            </span>
            <span
              className={`text-xs font-mono font-semibold ${
                (data?.stats.errorCount ?? 0) > 0 ? 'text-[#92400E]' : 'text-[#166534]'
              }`}
            >
              {(data?.stats.errorCount ?? 0) > 0 ? 'Review logs' : 'Clean'}
            </span>
          </div>
        </div>
      </section>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#DDD2BC] border border-[#C7B99E] rounded-lg self-start">
          {[
            { id: 'scans' as const, label: 'Job Seeker Scans', icon: ShieldCheck },
            { id: 'users' as const, label: 'User Accounts', icon: Users },
            { id: 'system' as const, label: 'Logs & Backups', icon: AlertTriangle },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#0F2342] text-[#F4EDE0] font-semibold shadow-sm'
                    : 'text-[#384D6B] hover:text-[#0F2342]'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${active ? 'text-[#FBBF24]' : ''}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {tab !== 'system' && (
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-[#384D6B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                tab === 'users'
                  ? 'Filter by name, email, or role...'
                  : 'Filter by job seeker, title, summary...'
              }
              aria-label="Filter admin records"
              className="w-full pl-9 pr-3 py-2 bg-[#F4EDE0] border border-[#C7B99E] rounded-lg text-xs text-[#0F2342] placeholder-[#5B708F] focus:outline-none focus:border-[#0F2342]"
            />
          </div>
        )}
      </div>

      {loading && !data ? (
        <div className="h-64 rounded-xl bg-[#F4EDE0] border border-[#C7B99E] animate-pulse" />
      ) : tab === 'users' ? (
        <section className="rounded-xl bg-[#F4EDE0] border border-[#C7B99E] overflow-hidden">
          <div className="px-6 py-4 border-b border-[#C7B99E] bg-[#DDD2BC]/60">
            <h2 className="font-display text-base font-semibold text-[#0F2342]">
              Registered Workspace Accounts ({filteredUsers.length})
            </h2>
            <p className="text-xs text-[#384D6B]">
              Strict RBAC enforced: only {currentUser.email} holds Admin; all other accounts remain Job Seekers (`user`).
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#C7B99E] text-[12px] text-[#384D6B] font-medium bg-[#DDD2BC]/40">
                  <th className="py-3 px-6">User</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4 text-right">Scans</th>
                  <th className="py-3 px-4 text-right">CVs</th>
                  <th className="py-3 px-4 text-right">Jobs</th>
                  <th className="py-3 px-4 text-right">Joined</th>
                  <th className="py-3 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#C7B99E] text-sm">
                {filteredUsers.map((u) => {
                  const isSelf = u.id === currentUser.id;
                  const userIsAdmin = String(u.role) === 'admin';
                  return (
                    <tr key={u.id} className="hover:bg-[#DDD2BC]/60 transition-colors">
                      <td className="py-3 px-6">
                        <div className="font-medium text-[#0F2342]">
                          {u.name}{' '}
                          {isSelf && <span className="text-xs text-[#92400E] font-mono">(You)</span>}
                        </div>
                        <div className="text-xs text-[#384D6B]">{u.email}</div>
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center px-2.5 py-1 rounded-md border text-xs font-mono font-medium ${
                            userIsAdmin
                              ? 'bg-[#0F2342] border-[#19325A] text-[#FBBF24]'
                              : 'bg-[#E7DEC9] border-[#B4A486] text-[#0F2342]'
                          }`}
                        >
                          {userIsAdmin ? 'admin' : 'user (Job Seeker)'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-[#0F2342]">
                        {u.scanCount}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-[#1E3557]">
                        {u.resumeCount}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-[#1E3557]">
                        {u.jobCount}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-[#384D6B]">
                        {formatSafeDate(u.createdAt)}
                      </td>
                      <td className="py-3 px-6 text-right">
                        {isSelf ? (
                          <span className="text-xs font-mono text-[#384D6B]">Active Admin</span>
                        ) : confirmDeleteUserId === u.id ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={busyAction}
                              onClick={() => handleDeleteUser(u.id)}
                              className="px-2.5 py-1 bg-[#BE123C] text-[#F4EDE0] text-xs font-medium rounded hover:opacity-90 disabled:opacity-60 cursor-pointer"
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              disabled={busyAction}
                              onClick={() => setConfirmDeleteUserId(null)}
                              className="px-2 py-1 bg-[#DDD2BC] text-[#0F2342] text-xs rounded cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={busyAction}
                            onClick={() => setConfirmDeleteUserId(u.id)}
                            aria-label={`Delete user ${u.email}`}
                            className="p-1.5 text-[#384D6B] hover:text-[#BE123C] rounded hover:bg-[#DDD2BC] transition-colors disabled:opacity-60 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ) : tab === 'scans' ? (
        <section className="rounded-xl bg-[#F4EDE0] border border-[#C7B99E] overflow-hidden">
          <div className="px-6 py-4 border-b border-[#C7B99E] bg-[#DDD2BC]/60">
            <h2 className="font-display text-base font-semibold text-[#0F2342]">
              Job Seeker ATS Scans ({filteredScans.length})
            </h2>
            <p className="text-xs text-[#384D6B]">
              All ATS resume analyses submitted by Job Seeker accounts (`role = &apos;user&apos;`).
            </p>
          </div>
          {filteredScans.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#384D6B]">
              No Job Seeker ATS scan records found yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#C7B99E] text-[12px] text-[#384D6B] font-medium bg-[#DDD2BC]/40">
                    <th className="py-3 px-6">Job Seeker</th>
                    <th className="py-3 px-4">Resume / Target Role &amp; Summary</th>
                    <th className="py-3 px-4 text-right">ATS Score &amp; Status</th>
                    <th className="py-3 px-4 text-right">Scan Date &amp; Time</th>
                    <th className="py-3 px-6 text-right">Manage</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#C7B99E] text-sm">
                  {filteredScans.map((scan) => {
                    const statusText =
                      scan.scoreStatus ||
                      (scan.overallScore >= 80
                        ? 'Strong Match'
                        : scan.overallScore >= 60
                          ? 'Moderate Fit'
                          : 'Needs Improvement');
                    return (
                      <tr key={scan.id} className="hover:bg-[#DDD2BC]/60 transition-colors align-top">
                        <td className="py-3.5 px-6">
                          <div className="font-medium text-[#0F2342]">{scan.userName}</div>
                          <div className="text-xs text-[#384D6B]">{scan.userEmail}</div>
                          {scan.candidateName &&
                            scan.candidateName.toLowerCase() !== scan.userName.toLowerCase() && (
                              <div className="text-[11px] text-[#92400E] mt-0.5">
                                CV Name: {scan.candidateName}
                              </div>
                            )}
                        </td>
                        <td className="py-3.5 px-4 max-w-md">
                          <div className="font-medium text-[#0F2342]">
                            {scan.jobTitle}
                            {scan.companyName ? ` · ${scan.companyName}` : ''}
                          </div>
                          {(scan.resumeFileName || scan.resumeVersionLabel) && (
                            <div className="text-[11px] font-mono text-[#1E3557] mt-0.5">
                              CV: {scan.resumeFileName || scan.resumeVersionLabel}
                            </div>
                          )}
                          {scan.summary && (
                            <p className="text-xs text-[#384D6B] mt-1 line-clamp-2" title={scan.summary}>
                              {scan.summary}
                            </p>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <div className="font-mono tabular-nums font-semibold text-[#0F2342]">
                            {scan.overallScore}%
                            <span className="text-[11px] font-normal text-[#384D6B] ml-1.5">
                              (KW {scan.keywordScore}%)
                            </span>
                          </div>
                          <div className="mt-1 inline-flex items-center gap-1.5 justify-end">
                            <span
                              className={`px-2 py-0.5 rounded border text-[11px] font-medium ${getScoreBadgeClasses(
                                scan.overallScore
                              )}`}
                            >
                              {statusText}
                            </span>
                            <span className="text-[11px] font-mono text-[#92400E]">
                              {scan.missingCount} gaps
                            </span>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs text-[#384D6B] whitespace-nowrap">
                          {formatSafeDate(scan.createdAt, true)}
                        </td>
                        <td className="py-3.5 px-6 text-right whitespace-nowrap">
                          {confirmDeleteScanId === scan.id ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={busyAction}
                                onClick={() => handleDeleteScan(scan.id)}
                                className="px-2.5 py-1 bg-[#BE123C] text-[#F4EDE0] text-xs font-medium rounded hover:opacity-90 disabled:opacity-60 cursor-pointer"
                              >
                                Delete
                              </button>
                              <button
                                type="button"
                                disabled={busyAction}
                                onClick={() => setConfirmDeleteScanId(null)}
                                className="px-2 py-1 bg-[#DDD2BC] text-[#0F2342] text-xs rounded cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              disabled={busyAction}
                              onClick={() => setConfirmDeleteScanId(scan.id)}
                              aria-label={`Delete scan ${scan.id}`}
                              className="p-1.5 text-[#384D6B] hover:text-[#BE123C] rounded hover:bg-[#DDD2BC] transition-colors disabled:opacity-60 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : (
        <div className="grid lg:grid-cols-12 gap-6">
          <section className="lg:col-span-7 rounded-xl bg-[#F4EDE0] border border-[#C7B99E] overflow-hidden">
            <div className="px-6 py-4 border-b border-[#C7B99E] bg-[#DDD2BC]/60 flex items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-base font-semibold text-[#0F2342]">
                  Recent Server Error Logs ({data?.errorLogs.length ?? 0})
                </h2>
                <p className="text-xs text-[#384D6B]">
                  API route warnings and failure traces captured on the backend.
                </p>
              </div>
              {(data?.errorLogs.length ?? 0) > 0 && (
                <button
                  type="button"
                  disabled={busyAction}
                  onClick={handleClearErrors}
                  className="px-3 py-1.5 bg-[#0F2342] hover:bg-[#19325A] disabled:opacity-60 text-[#F4EDE0] text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  Clear Logs
                </button>
              )}
            </div>
            {!data?.errorLogs.length ? (
              <div className="p-10 text-center text-sm text-[#384D6B]">No server errors recorded.</div>
            ) : (
              <div className="divide-y divide-[#C7B99E]">
                {data.errorLogs.map((log) => (
                  <div key={log.id} className="px-6 py-3.5 text-xs space-y-1">
                    <div className="flex items-center justify-between gap-4">
                      <span className="font-mono font-semibold text-[#92400E]">{log.route}</span>
                      <span className="font-mono text-[#384D6B] tabular-nums">
                        {formatSafeDate(log.createdAt ?? log.created_at, true)}
                      </span>
                    </div>
                    <p className="text-[#0F2342] wrap-break-word">{log.message}</p>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="lg:col-span-5 rounded-xl bg-[#F4EDE0] border border-[#C7B99E] overflow-hidden self-start">
            <div className="px-6 py-4 border-b border-[#C7B99E] bg-[#DDD2BC]/60">
              <h2 className="font-display text-base font-semibold text-[#0F2342]">
                Database Snapshots ({data?.backups.length ?? 0})
              </h2>
              <p className="text-xs text-[#384D6B]">SQLite backups retained on server.</p>
            </div>
            {!data?.backups.length ? (
              <div className="p-8 text-center text-sm text-[#384D6B]">No backups generated yet.</div>
            ) : (
              <div className="divide-y divide-[#C7B99E]">
                {data.backups.map((b) => (
                  <div
                    key={b.filename}
                    className="px-6 py-3 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-mono text-[#0F2342] truncate">{b.filename}</div>
                      <div className="text-[#384D6B] font-mono tabular-nums mt-0.5">
                        {formatSafeDate(b.createdAt, true)}
                      </div>
                    </div>
                    <span className="font-mono text-[#1E3557] tabular-nums shrink-0">
                      {(Number(b.sizeBytes || 0) / 1024).toFixed(1)} KB
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}