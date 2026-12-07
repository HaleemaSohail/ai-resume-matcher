import { useState, type FormEvent } from 'react';
import {
  Download,
  ExternalLink,
  Plus,
  RefreshCw,
  Search,
  Share2,
  Trash2,
} from 'lucide-react';
import { apiRequest, ApiError, exportScanPdf } from '../lib/api';
import type {
  ApplicationStatus,
  ResumeVersion,
  SavedJob,
  ScanRecord,
} from '../types';

interface HistoryViewProps {
  token: string;
  scans: ScanRecord[];
  jobs: SavedJob[];
  resumes: ResumeVersion[];
  onRefreshScans: (filters: { q: string; minScore: number; from: string; to: string }) => void;
  onInspectScan: (scan: ScanRecord) => void;
  onScanDeleted: (scanId: number) => void;
  onJobsChanged: () => void;
  onRunMatchForJob: (job: SavedJob) => void;
}

const STATUS_LABELS: Record<ApplicationStatus, string> = {
  saved: 'Source / Saved',
  applied: 'Applied',
  interviewing: 'Interview',
  offer: 'Offer',
  archived: 'Archived',
};

export function HistoryView({
  token,
  scans,
  jobs,
  resumes,
  onRefreshScans,
  onInspectScan,
  onScanDeleted,
  onJobsChanged,
  onRunMatchForJob,
}: HistoryViewProps) {
  const [tab, setTab] = useState<'scans' | 'jobs'>('scans');

  const [searchQ, setSearchQ] = useState('');
  const [minScore, setMinScore] = useState(0);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [feedback, setFeedback] = useState('');

  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [showAddJob, setShowAddJob] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newCompany, setNewCompany] = useState('');
  const [newLocation, setNewLocation] = useState('');
  const [newJd, setNewJd] = useState('');
  const [newLinkedResume, setNewLinkedResume] = useState<number | ''>('');
  const [savingJob, setSavingJob] = useState(false);

  const applyFilters = (next?: Partial<{ q: string; minScore: number; from: string; to: string }>) => {
    const q = next?.q ?? searchQ;
    const ms = next?.minScore ?? minScore;
    const f = next?.from ?? fromDate;
    const t = next?.to ?? toDate;
    onRefreshScans({ q, minScore: ms, from: f, to: t });
  };

  const handleShare = async (scanId: number) => {
    try {
      const res = await apiRequest<{ shareToken: string }>(
        `/api/scans/${scanId}/share`,
        { method: 'POST' },
        token
      );
      const url = `${window.location.origin}/?share=${res.shareToken}`;
      await navigator.clipboard?.writeText(url);
      setCopiedId(scanId);
      setFeedback('Shareable analysis link copied to clipboard.');
      setTimeout(() => {
        setCopiedId(null);
        setFeedback('');
      }, 2500);
    } catch (err) {
      setFeedback(err instanceof ApiError ? err.message : 'Unable to copy share link.');
    }
  };

  const handleDeleteScan = async (scanId: number) => {
    try {
      await apiRequest(`/api/scans/${scanId}`, { method: 'DELETE' }, token);
      onScanDeleted(scanId);
    } catch (err) {
      setFeedback(err instanceof ApiError ? err.message : 'Unable to delete scan.');
    }
  };

  const handleCreateJob = async (e: FormEvent) => {
    e.preventDefault();
    setSavingJob(true);
    setFeedback('');
    try {
      await apiRequest(
        '/api/jobs',
        {
          method: 'POST',
          body: JSON.stringify({
            title: newTitle,
            company: newCompany,
            location: newLocation,
            jobDescription: newJd,
            linkedResumeId: newLinkedResume === '' ? null : Number(newLinkedResume),
            applicationStatus: 'saved',
          }),
        },
        token
      );
      setNewTitle('');
      setNewCompany('');
      setNewLocation('');
      setNewJd('');
      setNewLinkedResume('');
      setShowAddJob(false);
      onJobsChanged();
    } catch (err) {
      setFeedback(err instanceof ApiError ? err.message : 'Failed to save job.');
    } finally {
      setSavingJob(false);
    }
  };

  const handleUpdateJob = async (
    jobId: number,
    patch: { applicationStatus?: ApplicationStatus; linkedResumeId?: number | null; notes?: string }
  ) => {
    try {
      await apiRequest(
        `/api/jobs/${jobId}`,
        {
          method: 'PATCH',
          body: JSON.stringify(patch),
        },
        token
      );
      onJobsChanged();
    } catch (err) {
      setFeedback(err instanceof ApiError ? err.message : 'Could not update application.');
    }
  };

  const handleDeleteJob = async (jobId: number) => {
    try {
      await apiRequest(`/api/jobs/${jobId}`, { method: 'DELETE' }, token);
      onJobsChanged();
    } catch (err) {
      setFeedback(err instanceof ApiError ? err.message : 'Could not delete job.');
    }
  };

  const filteredJobs =
    statusFilter === 'all' ? jobs : jobs.filter((j) => j.applicationStatus === statusFilter);

  const stageCounts = {
    saved: jobs.filter((j) => j.applicationStatus === 'saved').length,
    applied: jobs.filter((j) => j.applicationStatus === 'applied').length,
    interviewing: jobs.filter((j) => j.applicationStatus === 'interviewing').length,
    offer: jobs.filter((j) => j.applicationStatus === 'offer').length,
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#92400E] font-semibold">
            Archive &amp; Pipeline Orbit
          </div>
          <h1 className="font-hud text-xl sm:text-2xl font-bold text-[#0F2342] tracking-wide mt-1">
            History &amp; Application Tracking
          </h1>
          <p className="text-sm text-[#384D6B] mt-1">
            Search past ATS reports, export PDF summaries, and link CV versions to saved jobs.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap self-start">
          <button
            type="button"
            onClick={() => applyFilters()}
            title="Refresh scan history from database"
            className="px-3 py-1.5 bg-[#F4EDE0] hover:bg-[#DDD2BC] border border-[#C7B99E] rounded-lg text-xs font-mono text-[#0F2342] flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[#92400E]" />
            <span>Refresh</span>
          </button>

          <div className="flex items-center gap-1 p-1 bg-[#DDD2BC] border border-[#C7B99E] rounded-lg">
            <button
              type="button"
              onClick={() => setTab('scans')}
              className={`px-3.5 py-1.5 text-xs font-mono rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                tab === 'scans' ? 'bg-[#0F2342] text-[#F4EDE0]' : 'text-[#384D6B] hover:text-[#0F2342]'
              }`}
            >
              Scan History ({scans.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('jobs')}
              className={`px-3.5 py-1.5 text-xs font-mono rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                tab === 'jobs' ? 'bg-[#0F2342] text-[#FBBF24]' : 'text-[#384D6B] hover:text-[#0F2342]'
              }`}
            >
              Saved Jobs ({jobs.length})
            </button>
          </div>
        </div>
      </div>

      {feedback && (
        <div className="p-3 rounded-lg bg-[#ECFDF5] border border-[#6EE7B7] text-xs text-[#065F46] font-medium">
          {feedback}
        </div>
      )}

      {tab === 'scans' ? (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-[#F4EDE0] border border-[#C7B99E] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
            <div className="lg:col-span-5">
              <label htmlFor="scan-search" className="block text-xs text-[#384D6B] mb-1">
                Search Role or Company
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-[#5B6E8A] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="scan-search"
                  type="text"
                  value={searchQ}
                  onChange={(e) => {
                    const next = e.target.value;
                    setSearchQ(next);
                    applyFilters({ q: next });
                  }}
                  placeholder="Filter by role or organization..."
                  className="w-full pl-9 pr-3 py-2 holo-input rounded-lg text-sm"
                />
              </div>
            </div>

            <div className="lg:col-span-2">
              <label htmlFor="scan-min-score" className="block text-xs text-[#384D6B] mb-1">
                Minimum Score
              </label>
              <select
                id="scan-min-score"
                value={minScore}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setMinScore(val);
                  applyFilters({ minScore: val });
                }}
                className="w-full px-3 py-2 holo-input rounded-lg text-sm"
              >
                <option value={0}>All Scores</option>
                <option value={60}>60%+ Match</option>
                <option value={75}>75%+ Match</option>
                <option value={85}>85%+ Match</option>
              </select>
            </div>

            <div className="lg:col-span-2">
              <label htmlFor="scan-from" className="block text-xs text-[#384D6B] mb-1">
                From Date
              </label>
              <input
                id="scan-from"
                type="date"
                value={fromDate}
                onChange={(e) => {
                  const val = e.target.value;
                  setFromDate(val);
                  applyFilters({ from: val });
                }}
                className="w-full px-3 py-2 holo-input rounded-lg text-xs font-mono"
              />
            </div>

            <div className="lg:col-span-2">
              <label htmlFor="scan-to" className="block text-xs text-[#384D6B] mb-1">
                To Date
              </label>
              <input
                id="scan-to"
                type="date"
                value={toDate}
                onChange={(e) => {
                  const val = e.target.value;
                  setToDate(val);
                  applyFilters({ to: val });
                }}
                className="w-full px-3 py-2 holo-input rounded-lg text-xs font-mono"
              />
            </div>

            <div className="lg:col-span-1">
              <button
                type="button"
                onClick={() => {
                  setSearchQ('');
                  setMinScore(0);
                  setFromDate('');
                  setToDate('');
                  onRefreshScans({ q: '', minScore: 0, from: '', to: '' });
                }}
                className="w-full px-3 py-2 bg-[#DDD2BC] hover:bg-[#CFC2AB] border border-[#B4A486] rounded-lg text-xs font-medium text-[#0F2342] cursor-pointer"
              >
                Reset
              </button>
            </div>
          </div>

          <div className="rounded-2xl bg-[#F4EDE0] border border-[#C7B99E] overflow-hidden">
            {scans.length === 0 ? (
              <div className="p-10 text-center text-sm text-[#384D6B]">
                No scan records match the active filters.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#C7B99E] text-[11px] font-mono uppercase text-[#384D6B] bg-[#DDD2BC]/50">
                      <th className="py-3 px-6">Role &amp; Company</th>
                      <th className="py-3 px-4 text-right">Overall</th>
                      <th className="py-3 px-4 text-right">Keywords</th>
                      <th className="py-3 px-4 text-right">Missing Skills</th>
                      <th className="py-3 px-4 text-right">Date</th>
                      <th className="py-3 px-6 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#C7B99E] text-sm">
                    {scans.map((scan) => {
                      const scoreColor =
                        scan.overallScore >= 80
                          ? 'text-[#166534]'
                          : scan.overallScore >= 60
                            ? 'text-[#92400E]'
                            : 'text-[#BE123C]';
                      const missing = scan.missingHardSkills.length + scan.missingSoftSkills.length;
                      return (
                        <tr key={scan.id} className="hover:bg-[#DDD2BC]/70 transition-colors">
                          <td className="py-3.5 px-6">
                            <button
                              type="button"
                              onClick={() => onInspectScan(scan)}
                              className="text-left group cursor-pointer"
                            >
                              <div className="font-medium text-[#0F2342] group-hover:text-[#92400E] transition-colors">
                                {scan.jobTitle}
                              </div>
                              <div className="text-xs text-[#384D6B]">
                                {scan.companyName || scan.candidateName || 'Unspecified organization'}
                              </div>
                            </button>
                          </td>
                          <td className={`py-3.5 px-4 text-right font-mono tabular-nums font-semibold ${scoreColor}`}>
                            {scan.overallScore}%
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#1E3557]">
                            {scan.keywordScore}%
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#1E3557]">
                            {missing}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs text-[#384D6B] whitespace-nowrap">
                            {new Date(scan.createdAt).toLocaleString([], {
                              dateStyle: 'medium',
                              timeStyle: 'short',
                            })}
                          </td>
                          <td className="py-3.5 px-6">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                title="Open Report"
                                onClick={() => onInspectScan(scan)}
                                className="p-1.5 text-[#384D6B] hover:text-[#0F2342] rounded hover:bg-[#CFC2AB] cursor-pointer"
                              >
                                <ExternalLink className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                title="Export PDF"
                                onClick={() => exportScanPdf(scan)}
                                className="p-1.5 text-[#384D6B] hover:text-[#166534] rounded hover:bg-[#CFC2AB] cursor-pointer"
                              >
                                <Download className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                title="Share Analysis Link"
                                onClick={() => handleShare(scan.id)}
                                className="p-1.5 text-[#384D6B] hover:text-[#92400E] rounded hover:bg-[#CFC2AB] cursor-pointer"
                              >
                                <Share2 className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                title="Delete Scan"
                                onClick={() => handleDeleteScan(scan.id)}
                                className="p-1.5 text-[#384D6B] hover:text-[#BE123C] rounded hover:bg-[#CFC2AB] cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                            {copiedId === scan.id && (
                              <div className="text-[11px] text-[#166534] text-right mt-0.5 font-medium">Copied</div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Interactive Pipeline Stage Summary Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {(
              [
                { key: 'saved', label: 'Source / Saved', count: stageCounts.saved, color: 'text-[#0F2342]' },
                { key: 'applied', label: 'Applied', count: stageCounts.applied, color: 'text-[#92400E]' },
                { key: 'interviewing', label: 'Interview', count: stageCounts.interviewing, color: 'text-[#BE123C]' },
                { key: 'offer', label: 'Offer', count: stageCounts.offer, color: 'text-[#166534]' },
              ] as const
            ).map((stage) => {
              const active = statusFilter === stage.key;
              return (
                <button
                  key={stage.key}
                  type="button"
                  onClick={() =>
                    setStatusFilter(statusFilter === stage.key ? 'all' : stage.key)
                  }
                  className={`p-4 rounded-xl border text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#0F2342] border-[#19325A] text-[#F4EDE0]'
                      : 'bg-[#F4EDE0] border-[#C7B99E] hover:border-[#0F2342]'
                  }`}
                >
                  <div className={`text-xs font-mono ${active ? 'text-[#C8D3E4]' : 'text-[#384D6B]'}`}>
                    {stage.label}
                  </div>
                  <div
                    className={`font-mono text-2xl font-semibold tabular-nums mt-1 ${
                      active ? 'text-[#FBBF24]' : stage.color
                    }`}
                  >
                    {stage.count}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1 p-1 bg-[#DDD2BC] border border-[#C7B99E] rounded-lg">
              {(['all', 'saved', 'applied', 'interviewing', 'offer', 'archived'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1 text-xs font-mono rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    statusFilter === st
                      ? 'bg-[#0F2342] text-[#F4EDE0]'
                      : 'text-[#384D6B] hover:text-[#0F2342]'
                  }`}
                >
                  {st === 'all' ? 'All Roles' : STATUS_LABELS[st]}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setShowAddJob((v) => !v)}
              className="px-4 py-2 bg-gradient-to-r from-[#F59E0B] to-[#FBBF24] hover:from-[#D97706] hover:to-[#F59E0B] text-[#0F2342] text-xs font-semibold rounded-lg transition-all flex items-center gap-1.5 self-start whitespace-nowrap shadow-sm cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Save Job Description</span>
            </button>
          </div>

          {showAddJob && (
            <form
              onSubmit={handleCreateJob}
              className="p-5 rounded-2xl bg-[#F4EDE0] border border-[#C7B99E] space-y-4"
            >
              <h3 className="font-hud text-xs uppercase tracking-wider text-[#0F2342]">
                Add Job Description to Tracker
              </h3>
              <div className="grid sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Role Title"
                  className="px-3 py-2 holo-input rounded-lg text-sm"
                />
                <input
                  type="text"
                  required
                  value={newCompany}
                  onChange={(e) => setNewCompany(e.target.value)}
                  placeholder="Company"
                  className="px-3 py-2 holo-input rounded-lg text-sm"
                />
                <input
                  type="text"
                  value={newLocation}
                  onChange={(e) => setNewLocation(e.target.value)}
                  placeholder="Location (e.g. Remote)"
                  className="px-3 py-2 holo-input rounded-lg text-sm"
                />
              </div>
              <textarea
                rows={5}
                required
                minLength={1500}
                maxLength={2000}
                value={newJd}
                onChange={(e) => setNewJd(e.target.value.slice(0, 2000))}
                placeholder="Paste job description (1,500 to 2,000 characters)..."
                className="w-full p-3 holo-input rounded-lg text-xs"
              />
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <select
                  value={newLinkedResume}
                  onChange={(e) => setNewLinkedResume(e.target.value ? Number(e.target.value) : '')}
                  className="px-3 py-2 holo-input rounded-lg text-xs"
                >
                  <option value="">Link CV version (optional)</option>
                  {resumes.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.versionLabel}
                    </option>
                  ))}
                </select>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddJob(false)}
                    className="px-3.5 py-2 text-xs text-[#384D6B] hover:text-[#0F2342] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingJob}
                    className="px-4 py-2 bg-gradient-to-r from-[#F59E0B] to-[#FBBF24] hover:from-[#D97706] hover:to-[#F59E0B] text-[#0F2342] text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    {savingJob ? 'Saving...' : 'Save Job'}
                  </button>
                </div>
              </div>
            </form>
          )}

          {filteredJobs.length === 0 ? (
            <div className="p-10 rounded-2xl bg-[#F4EDE0] border border-[#C7B99E] text-center text-sm text-[#384D6B]">
              No saved jobs match this status filter.
            </div>
          ) : (
            <div className="grid md:grid-cols-2 gap-4">
              {filteredJobs.map((job) => (
                <div
                  key={job.id}
                  className="p-5 rounded-2xl bg-[#F4EDE0] border border-[#C7B99E] flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="font-display text-base font-semibold text-[#0F2342]">
                          {job.title}
                        </h3>
                        <div className="text-xs text-[#384D6B] mt-0.5">
                          {job.company}
                          {job.location ? ` · ${job.location}` : ''}
                        </div>
                      </div>
                      <select
                        aria-label={`Application status for ${job.title}`}
                        value={job.applicationStatus}
                        onChange={(e) =>
                          handleUpdateJob(job.id, {
                            applicationStatus: e.target.value as ApplicationStatus,
                          })
                        }
                        className="px-2.5 py-1 bg-[#DDD2BC] border border-[#B4A486] rounded-md text-xs font-medium text-[#0F2342]"
                      >
                        {Object.entries(STATUS_LABELS).map(([k, label]) => (
                          <option key={k} value={k}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <p className="text-xs text-[#384D6B] line-clamp-3 leading-relaxed">
                      {job.jobDescription}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-[#C7B99E] space-y-3">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-[#384D6B]">Linked CV</span>
                      <select
                        aria-label={`Linked CV for ${job.title}`}
                        value={job.linkedResumeId ?? ''}
                        onChange={(e) =>
                          handleUpdateJob(job.id, {
                            linkedResumeId: e.target.value ? Number(e.target.value) : null,
                          })
                        }
                        className="px-2.5 py-1 bg-[#DDD2BC] border border-[#B4A486] rounded-md text-xs text-[#0F2342] max-w-[200px]"
                      >
                        <option value="">None linked</option>
                        {resumes.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.versionLabel}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onRunMatchForJob(job)}
                        className="px-3 py-1.5 bg-gradient-to-r from-[#F59E0B] to-[#FBBF24] hover:from-[#D97706] hover:to-[#F59E0B] text-[#0F2342] text-xs font-semibold rounded-lg transition-all shadow-sm cursor-pointer"
                      >
                        Run ATS Match
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteJob(job.id)}
                        className="p-1.5 text-[#5B6E8A] hover:text-[#BE123C] rounded hover:bg-[#DDD2BC] cursor-pointer"
                        title="Remove saved job"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
