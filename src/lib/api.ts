import { jsPDF } from 'jspdf';
import type { AnalyticsOverview, ScanRecord } from '../types';

const DRAFT_STORAGE_KEY = 'smart_ats_draft_session_v1';

export interface DraftSession {
  resumeText: string;
  uploadedFileName?: string | null;
  selectedResumeId?: number | null;
  jobDescription: string;
  jobTitle: string;
  companyName: string;
  savedAt: string;
}

export function saveDraftSession(draft: Omit<DraftSession, 'savedAt'>): void {
  try {
    const payload: DraftSession = {
      ...draft,
      savedAt: new Date().toISOString(),
    };
    localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadDraftSession(): DraftSession | null {
  try {
    const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as DraftSession;
  } catch {
    return null;
  }
}

export function clearDraftSession(): void {
  try {
    localStorage.removeItem(DRAFT_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const headers = new Headers(options.headers);
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  let res: Response;
  try {
    res = await fetch(path, {
      ...options,
      headers,
    });
  } catch (networkErr) {
    const reason = networkErr instanceof Error ? networkErr.message : 'Network error';
    throw new ApiError(
      `Unable to reach the Smart ATS server (${reason}). Ensure the backend is running on port 3001.`,
      503,
      'NETWORK_ERROR'
    );
  }

  const contentType = res.headers.get('content-type') || '';
  let data: { error?: string; detail?: string; code?: string } | null = null;
  let rawText = '';

  if (contentType.includes('application/json')) {
    try {
      data = (await res.json()) as { error?: string; detail?: string; code?: string };
    } catch {
      data = null;
    }
  } else {
    try {
      rawText = (await res.text()).trim();
    } catch {
      rawText = '';
    }
  }

  if (!res.ok) {
    const statusLabel = res.statusText ? `${res.status} ${res.statusText}` : `HTTP ${res.status}`;
    const cleanSnippet =
      rawText && !rawText.startsWith('<') ? rawText.slice(0, 180) : '';
    const message = data?.error
      ? data.detail && data.detail !== data.error
        ? `${data.error} (${data.detail})`
        : data.error
      : cleanSnippet
        ? `${statusLabel}: ${cleanSnippet}`
        : `Server error (${statusLabel}) while calling ${path}. Please verify the backend is running.`;

    throw new ApiError(message, res.status, data?.code);
  }

  return data as T;
}

export function exportScanPdf(scan: ScanRecord): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const margin = 44;
  const maxWidth = 507;
  let y = 52;

  const ensureSpace = (needed: number) => {
    if (y + needed > 780) {
      doc.addPage();
      y = 52;
    }
  };

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('Smart ATS Analyzer — Compatibility Report', margin, y);
  y += 22;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(90, 100, 115);
  doc.text(
    `Role: ${scan.jobTitle}${scan.companyName ? ` at ${scan.companyName}` : ''}  |  Candidate: ${scan.candidateName || 'N/A'}  |  Date: ${new Date(scan.createdAt).toLocaleDateString()}`,
    margin,
    y
  );
  y += 24;

  doc.setTextColor(20, 25, 35);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(`Overall ATS Score: ${scan.overallScore}%`, margin, y);
  y += 16;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(
    `Keyword Match: ${scan.keywordScore}%   |   Experience Alignment: ${scan.experienceScore}%   |   Formatting: ${scan.formattingScore}%   |   Semantic Fit: ${scan.semanticScore}%`,
    margin,
    y
  );
  y += 22;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Executive Summary', margin, y);
  y += 14;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  const summaryLines = doc.splitTextToSize(scan.summary, maxWidth);
  doc.text(summaryLines, margin, y);
  y += summaryLines.length * 13 + 16;

  if (scan.missingHardSkills.length > 0) {
    ensureSpace(60);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('Missing Technical / Hard Skills', margin, y);
    y += 15;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    for (const item of scan.missingHardSkills) {
      const lines = doc.splitTextToSize(
        `• ${item.skill} (${item.importance.toUpperCase()}): ${item.suggestion}`,
        maxWidth
      );
      ensureSpace(lines.length * 13 + 4);
      doc.text(lines, margin, y);
      y += lines.length * 13 + 4;
    }
    y += 10;
  }

  if (scan.missingSoftSkills.length > 0) {
    ensureSpace(60);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('Missing Soft & Leadership Skills', margin, y);
    y += 15;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    for (const item of scan.missingSoftSkills) {
      const lines = doc.splitTextToSize(
        `• ${item.skill} (${item.importance.toUpperCase()}): ${item.suggestion}`,
        maxWidth
      );
      ensureSpace(lines.length * 13 + 4);
      doc.text(lines, margin, y);
      y += lines.length * 13 + 4;
    }
    y += 10;
  }

  if (scan.bulletRewrites.length > 0) {
    ensureSpace(80);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('AI-Optimized Resume Bullet Rewrites', margin, y);
    y += 16;
    doc.setFontSize(9.5);
    for (const b of scan.bulletRewrites) {
      const origLines = doc.splitTextToSize(`Original: ${b.original}`, maxWidth);
      const impLines = doc.splitTextToSize(`Improved: ${b.improved}`, maxWidth);
      ensureSpace((origLines.length + impLines.length) * 13 + 16);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(100, 110, 125);
      doc.text(origLines, margin, y);
      y += origLines.length * 12 + 4;
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(20, 25, 35);
      doc.text(impLines, margin, y);
      y += impLines.length * 13 + 12;
    }
  }

  const safeSlug = scan.jobTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32);
  doc.save(`ats-report-${safeSlug || scan.id}.pdf`);
}

export function exportAnalyticsPdf(analytics: AnalyticsOverview, userName: string): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const margin = 44;
  let y = 52;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('Smart ATS Analyzer — Performance & Analytics Report', margin, y);
  y += 22;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(90, 100, 115);
  doc.text(
    `Prepared for: ${userName}  |  Period View: ${analytics.period.toUpperCase()}  |  Generated: ${new Date().toLocaleDateString()}`,
    margin,
    y
  );
  y += 28;

  doc.setTextColor(20, 25, 35);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('Key Performance Metrics', margin, y);
  y += 18;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  const metrics = [
    `Total Resumes Scanned: ${analytics.totalScans}`,
    `Average Compatibility Score: ${analytics.avgMatchScore}%`,
    `Score Progression Delta: ${analytics.scoreDelta >= 0 ? '+' : ''}${analytics.scoreDelta}%`,
    `Applications Tracked: ${analytics.applicationsTracked}  (Total Saved Jobs: ${analytics.savedJobsCount})`,
    `Top Performing Role: ${analytics.topRole}`,
    `Most Frequent Missing Skill: ${analytics.topMissingSkill}`,
  ];
  for (const line of metrics) {
    doc.text(line, margin, y);
    y += 16;
  }

  y += 14;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('Skill Gap Breakdown', margin, y);
  y += 18;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  for (const gap of analytics.skillGaps) {
    doc.text(`${gap.category}: ${gap.count} signals (${gap.share}%)`, margin, y);
    y += 15;
  }

  y += 14;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(`${analytics.period === 'monthly' ? 'Monthly' : 'Weekly'} Match Score Trend`, margin, y);
  y += 18;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  for (const pt of analytics.trend) {
    doc.text(
      `${pt.label}  —  Avg Score: ${pt.avgScore}%  |  Keyword Match: ${pt.keywordScore}%  |  Scans: ${pt.scanCount}`,
      margin,
      y
    );
    y += 15;
  }

  doc.save(`smart-ats-analytics-${analytics.period}.pdf`);
}
