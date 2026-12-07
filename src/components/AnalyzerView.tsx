import { useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Download,
  FileText,
  FileUp,
  RefreshCw,
  Share2,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  apiRequest,
  ApiError,
  clearDraftSession,
  exportScanPdf,
  loadDraftSession,
  saveDraftSession,
} from '../lib/api';
import { CompatibilityRadarChart, ScoreGauge } from './Charts';
import type {
  BulletVariant,
  ResumeVersion,
  ScanRecord,
  UserProfile,
} from '../types';

const MIN_JD_CHARS = 1500;
const MAX_JD_CHARS = 2000;

const SAMPLE_JD_TEMPLATES: {
  label: string;
  jd: string;
}[] = [
  {
    label: 'Full-Stack Engineer (~1,580 chars)',
    jd: `About Meridian Cloud Systems
Meridian Cloud Systems builds real-time developer observability and deployment governance platforms used by more than 1,800 engineering teams worldwide. We are hiring a Senior Full-Stack Platform Engineer to architect high-throughput React workspaces, reliable Node.js APIs, and customer-facing telemetry pipelines.

Core Responsibilities
- Design, build, and maintain scalable full-stack features across React, TypeScript, Node.js, and PostgreSQL with strict focus on latency and accessibility.
- Architect resilient REST and GraphQL APIs with role-based access control (RBAC), structured audit logging, and automated integration test suites.
- Partner closely with Product Design and Infrastructure Engineering to deliver interactive SVG data visualizations, live log streaming, and workspace controls.
- Lead technical design reviews, write concise architectural RFCs, and mentor mid-level engineers through code reviews and pairing.
- Instrument distributed tracing and alerts using OpenTelemetry, Prometheus, Docker, Kubernetes, and Terraform pipelines.

Required Qualifications
- 5+ years of production software engineering experience building TypeScript, React, and Node.js web applications.
- Deep command of PostgreSQL schema modeling, indexing strategies, Redis caching, and query performance optimization.
- Proven experience operating containerized services on AWS or GCP with automated CI/CD deployment workflows.
- Familiarity with SOC2 controls, SAML SSO or OIDC authentication flows, Tailwind CSS design systems, and event-driven queues.`,
  },
  {
    label: 'Frontend Architect (~1,560 chars)',
    jd: `Role Overview
Kestrel Analytics is seeking a Staff Frontend & Design Systems Architect to own the UI architecture, client-side state orchestration, and rendering performance of our flagship enterprise analytics suite. You will set engineering standards across six product squads and deliver crisp, responsive workflows for power users.

What You Will Do
- Architect modular React 19 and TypeScript component libraries styled with Tailwind CSS, ensuring WCAG AA color contrast, keyboard navigation, and zero layout shift.
- Profile and eliminate rendering bottlenecks across large data grids, interactive SVG time-series charts, and real-time WebSocket streams.
- Establish automated visual regression, unit, and end-to-end testing standards integrated into GitHub Actions CI workflows.
- Collaborate with Principal Designers to maintain cohesive typography, spacing, and color tokens across desktop and mobile viewports.
- Mentor senior frontend engineers, run architecture reviews, and publish clear documentation for shared UI patterns.

Minimum Requirements
- 6+ years of specialized frontend engineering experience with modern React, TypeScript, and browser performance profiling tools.
- Proven track record shipping and maintaining multi-team design systems or shared component libraries in production.
- Mastery of semantic HTML, CSS Grid, Flexbox, responsive layout architecture, and accessible ARIA interaction patterns.
- Experience reducing JavaScript bundle size, improving Core Web Vitals, and integrating Node.js Express APIs and PDF exports.`,
  },
  {
    label: 'Cloud & AI Engineer (~1,640 chars)',
    jd: `Position Summary
HarborGrid Intelligence builds enterprise workflow automation and document intelligence systems powered by structured LLM pipelines. We are hiring a Senior Cloud & Applied AI Engineer to design reliable evaluation harnesses, low-latency inference APIs, and secure multi-region cloud infrastructure for regulated customers.

Key Responsibilities
- Build production AI extraction, semantic scoring, and structured JSON generation pipelines using modern Gemini SDKs and TypeScript or Python microservices.
- Implement strict input validation, prompt injection safeguards, schema enforcement, and automated evaluation benchmarks to prevent hallucinated outputs.
- Manage containerized workloads on Kubernetes with Terraform infrastructure-as-code, automated database snapshots, and zero-downtime canary rollouts.
- Design observability dashboards tracking token latency, error rates, and model consistency across enterprise customer environments.
- Collaborate with enterprise security and compliance teams to enforce data residency, encryption at rest, IAM least-privilege policies, and RBAC controls.

Qualifications
- 4+ years building backend or full-stack cloud systems in Node.js, TypeScript, or Python backed by PostgreSQL and Redis caches.
- Hands-on experience deploying production AI features with structured output schemas, retry backoff logic, and resilient fallback handling.
- Solid understanding of AWS or GCP networking, Docker containers, automated CI/CD pipelines, and clear architectural RFC writing.`,
  },
];

interface AnalyzerViewProps {
  token: string;
  user: UserProfile;
  resumes: ResumeVersion[];
  prefillJd?: { title: string; company: string; jd: string; resumeId?: number | null } | null;
  initialScan?: ScanRecord | null;
  onScanComplete: (scan: ScanRecord, updatedUser: UserProfile) => void;
  onResumeUploaded: (resume: ResumeVersion) => void;
  onJobSaved: () => void;
}

export function AnalyzerView({
  token,
  user,
  resumes,
  prefillJd,
  initialScan,
  onScanComplete,
  onResumeUploaded,
  onJobSaved,
}: AnalyzerViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const bulletSectionRef = useRef<HTMLElement | null>(null);
  const [dragActive, setDragActive] = useState(false);

  const [resumeText, setResumeText] = useState('');
  const [selectedResumeId, setSelectedResumeId] = useState<number | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [jobDescription, setJobDescription] = useState('');
  const [saveJobToTracker, setSaveJobToTracker] = useState(true);
  const [draftSavedAt, setDraftSavedAt] = useState<string | null>(null);

  const [uploading, setUploading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState('');
  const [activeScan, setActiveScan] = useState<ScanRecord | null>(initialScan ?? null);
  const [copiedText, setCopiedText] = useState<string | null>(null);
  const [shareUrl, setShareUrl] = useState<string | null>(null);

  const [bulletInput, setBulletInput] = useState('');
  const [bulletTone, setBulletTone] = useState<'executive' | 'technical' | 'leadership'>(
    user.promptPreferences.bulletTone
  );
  const [rewritingBullet, setRewritingBullet] = useState(false);
  const [bulletVariants, setBulletVariants] = useState<BulletVariant[]>([]);
  const [bulletError, setBulletError] = useState('');

  useEffect(() => {
    if (prefillJd) {
      setJobDescription(prefillJd.jd.slice(0, MAX_JD_CHARS));
      if (prefillJd.resumeId) {
        const matched = resumes.find((r) => r.id === prefillJd.resumeId);
        if (matched) {
          setSelectedResumeId(matched.id);
          setResumeText(matched.extractedText);
          setUploadedFileName(matched.fileName);
        }
      }
      return;
    }

    const draft = loadDraftSession();
    if (draft && !resumeText && !jobDescription) {
      setResumeText(draft.resumeText);
      setUploadedFileName(draft.uploadedFileName ?? null);
      const validDraftResume = draft.selectedResumeId
        ? resumes.find((r) => r.id === draft.selectedResumeId)
        : undefined;
      setSelectedResumeId(validDraftResume ? validDraftResume.id : null);
      setJobDescription((draft.jobDescription || '').slice(0, MAX_JD_CHARS));
      setDraftSavedAt(draft.savedAt);
    } else if (!resumeText && resumes.length > 0) {
      setSelectedResumeId(resumes[0].id);
      setResumeText(resumes[0].extractedText);
      setUploadedFileName(resumes[0].fileName);
    }
  }, [prefillJd]);

  useEffect(() => {
    if (initialScan) {
      setActiveScan(initialScan);
    }
  }, [initialScan]);

  useEffect(() => {
    if (!resumeText && !jobDescription) return;
    const timer = setTimeout(() => {
      saveDraftSession({
        resumeText,
        uploadedFileName,
        selectedResumeId,
        jobDescription,
        jobTitle: prefillJd?.title ?? '',
        companyName: prefillJd?.company ?? '',
      });
      setDraftSavedAt(new Date().toISOString());
    }, 600);
    return () => clearTimeout(timer);
  }, [resumeText, uploadedFileName, selectedResumeId, jobDescription, prefillJd]);

  const resumeStats = useMemo(() => {
    const trimmed = resumeText.trim();
    if (!trimmed) return { words: 0, bullets: 0, metrics: 0 };
    const words = trimmed.split(/\s+/).length;
    const bullets = trimmed
      .split('\n')
      .filter((line) => /^\s*[-•*]/.test(line)).length;
    const metrics = (trimmed.match(/\b\d+(\.\d+)?(%|x|\+|k|m|ms|s)?\b/gi) ?? []).length;
    return { words, bullets, metrics };
  }, [resumeText]);

  const handleFileUpload = async (file: File) => {
    setError('');
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await apiRequest<{ resume: ResumeVersion }>(
        '/api/resume/parse',
        { method: 'POST', body: formData },
        token
      );
      setResumeText(res.resume.extractedText);
      setSelectedResumeId(res.resume.id);
      setUploadedFileName(res.resume.fileName);
      onResumeUploaded(res.resume);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to extract text from file.');
    } finally {
      setUploading(false);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void handleFileUpload(file);
  };

  const handleRunAnalysis = async () => {
    setError('');
    setShareUrl(null);
    if (!resumeText.trim() && !selectedResumeId) {
      setError('Please upload a CV file or paste your CV content to run matching.');
      return;
    }
   const cleanJdLength = jobDescription.trim().length;
if (cleanJdLength > MAX_JD_CHARS) {
  setError(
    `Job description must be between ${MIN_JD_CHARS.toLocaleString()} and ${MAX_JD_CHARS.toLocaleString()} characters (currently ${cleanJdLength.toLocaleString()}).`
  );
  return;
}
    setAnalyzing(true);
    try {
      const data = await apiRequest<{
        success?: boolean;
        scanId?: number;
        scan: ScanRecord;
        user: UserProfile;
      }>(
        '/api/analyze',
        {
          method: 'POST',
          body: JSON.stringify({
            resumeText,
            jobDescription,
            jobTitle: prefillJd?.title,
            companyName: prefillJd?.company,
            resumeId: selectedResumeId,
          }),
        },
        token
      );

      if (!data?.scan?.id) {
        throw new Error('Scan could not be persisted to the database. Please try again.');
      }

      if (saveJobToTracker && cleanJdLength >= MIN_JD_CHARS && cleanJdLength <= MAX_JD_CHARS) {
        try {
          await apiRequest<{ job: { id: number } }>(
            '/api/jobs',
            {
              method: 'POST',
              body: JSON.stringify({
                title: data.scan.jobTitle || prefillJd?.title || 'Target Role',
                company: data.scan.companyName || prefillJd?.company || 'Target Company',
                jobDescription,
                applicationStatus: 'saved',
                linkedResumeId: selectedResumeId,
              }),
            },
            token
          );
          onJobSaved();
        } catch {
          // Proceed even if optional job tracker save fails
        }
      }

      setActiveScan(data.scan);
      onScanComplete(data.scan, data.user);
      clearDraftSession();
      setDraftSavedAt(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'ATS analysis failed.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleRewriteBullet = async () => {
    setBulletError('');
    setRewritingBullet(true);
    try {
      const data = await apiRequest<{ variants: BulletVariant[] }>(
        '/api/rewrite-bullet',
        {
          method: 'POST',
          body: JSON.stringify({
            bulletText: bulletInput,
            jobDescription,
            tone: bulletTone,
          }),
        },
        token
      );
      setBulletVariants(data.variants);
    } catch (err) {
      setBulletError(err instanceof ApiError ? err.message : 'Could not rewrite bullet.');
    } finally {
      setRewritingBullet(false);
    }
  };

  const handleShareScan = async (scanId: number) => {
    try {
      const res = await apiRequest<{ shareToken: string }>(
        `/api/scans/${scanId}/share`,
        { method: 'POST' },
        token
      );
      const url = `${window.location.origin}/?share=${res.shareToken}`;
      setShareUrl(url);
      await navigator.clipboard?.writeText(url);
      setCopiedText('share-link');
      setTimeout(() => setCopiedText(null), 2200);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not generate share link.');
    }
  };

  const copyValue = async (key: string, value: string) => {
    await navigator.clipboard?.writeText(value);
    setCopiedText(key);
    setTimeout(() => setCopiedText(null), 1800);
  };

  const jdLength = jobDescription.length;
  const jdTrimmedLength = jobDescription.trim().length;
  const jdInRange = jdTrimmedLength >= MIN_JD_CHARS && jdTrimmedLength <= MAX_JD_CHARS;
  const jdCapacityPct = Math.min(100, Math.round((jdLength / MAX_JD_CHARS) * 100));

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#92400E] font-semibold">
            Candidate Analysis Core · Matcher
          </div>
          <h1 className="font-hud text-xl sm:text-2xl font-bold text-[#0F2342] tracking-wide mt-1">
            ATS CV &amp; Job Description Matcher
          </h1>
          <p className="text-sm text-[#384D6B] mt-1">
            Upload your CV file or paste CV content and add a job description (1,500–2,000 characters) to generate your compatibility report.
          </p>
        </div>

        <div className="flex items-center gap-4 text-xs text-[#384D6B]">
          {draftSavedAt && (
            <span className="font-mono tabular-nums">
              Draft cached · {new Date(draftSavedAt).toLocaleTimeString()}
            </span>
          )}
          <span className="font-mono tabular-nums font-semibold text-[#166534]">
            Unlimited scans enabled
          </span>
        </div>
      </div>

      {/* 4-Step Pipeline Indicator Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          {
            step: '01',
            label: 'CV',
            done: resumeText.trim().length > 0 || selectedResumeId !== null,
            meta: uploadedFileName
              ? uploadedFileName
              : resumeStats.words > 0
                ? `${resumeStats.words} words`
                : 'Upload or paste CV',
          },
          {
            step: '02',
            label: 'Job Description',
            done: jdInRange,
            meta: `${jdLength.toLocaleString()} / 2,000 chars`,
          },
          {
            step: '03',
            label: 'ATS Compatibility',
            done: Boolean(activeScan),
            meta: activeScan ? `${activeScan.overallScore}% score` : 'Pending analysis',
          },
          {
            step: '04',
            label: 'Bullet Studio',
            done: bulletVariants.length > 0,
            meta: bulletVariants.length > 0 ? `${bulletVariants.length} variants` : 'Ready',
          },
        ].map((item) => (
          <div
            key={item.step}
            className={`px-4 py-3 rounded-xl border transition-colors ${
              item.done
                ? 'bg-[#0F2342] border-[#19325A] text-[#F4EDE0]'
                : 'bg-[#F4EDE0] border-[#C7B99E] text-[#0F2342]'
            }`}
          >
            <div className="flex items-center justify-between text-xs gap-2">
              <span className={`font-mono ${item.done ? 'text-[#FBBF24]' : 'text-[#92400E]'}`}>
                {item.step}
              </span>
              <span className={`font-mono tabular-nums truncate ${item.done ? 'text-[#E2D9C8]' : 'text-[#384D6B]'}`}>
                {item.meta}
              </span>
            </div>
            <div className="text-sm font-medium mt-1">{item.label}</div>
          </div>
        ))}
      </div>

      {error && (
        <div role="alert" className="p-3.5 rounded-lg bg-[#FFF1F2] border border-[#FDA4AF] text-sm text-[#9F1239]">
          {error}
        </div>
      )}

      {/* Dual Input Workspace */}
      <div className="grid lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-6 p-6 rounded-2xl bg-[#F4EDE0] border border-[#C7B99E] flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h2 className="font-hud text-sm uppercase tracking-wider text-[#0F2342]">1. CV</h2>
              {resumes.length > 0 && (
                <select
                  aria-label="Select saved CV"
                  value={selectedResumeId ?? ''}
                  onChange={(e) => {
                    const id = Number(e.target.value);
                    const found = resumes.find((r) => r.id === id);
                    if (found) {
                      setSelectedResumeId(found.id);
                      setResumeText(found.extractedText);
                      setUploadedFileName(found.fileName);
                      setError('');
                    }
                  }}
                  className="px-3 py-1.5 bg-[#DDD2BC] border border-[#B4A486] rounded-lg text-xs text-[#0F2342] max-w-[220px]"
                >
                  <option value="">Select saved CV...</option>
                  {resumes.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.versionLabel}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
              }}
              className={`p-5 rounded-xl border border-dashed cursor-pointer transition-colors flex flex-col items-center justify-center text-center gap-2 ${
                dragActive
                  ? 'border-[#B45309] bg-[#FDE68A]/35'
                  : 'border-[#B4A486] hover:border-[#0F2342] bg-[#E7DEC9]'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.docx,.txt,.md"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (file) void handleFileUpload(file);
                }}
              />

              {uploading ? (
                <>
                  <RefreshCw className="w-5 h-5 text-[#92400E] animate-spin" />
                  <div className="text-sm font-medium text-[#0F2342]">Extracting CV text...</div>
                </>
              ) : uploadedFileName ? (
                <>
                  <div className="flex items-center gap-2 text-sm font-medium text-[#0F2342]">
                    <FileText className="w-4 h-4 text-[#92400E]" />
                    <span className="truncate max-w-[260px]">{uploadedFileName}</span>
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        fileInputRef.current?.click();
                      }}
                      className="px-3 py-1 bg-[#0F2342] hover:bg-[#19325A] text-[#F4EDE0] text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer"
                    >
                      Replace File
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setResumeText('');
                        setSelectedResumeId(null);
                        setUploadedFileName(null);
                        setError('');
                      }}
                      className="px-2.5 py-1 bg-[#DDD2BC] hover:bg-[#CFC2AB] border border-[#B4A486] text-[#0F2342] text-xs font-medium rounded-md transition-colors flex items-center gap-1 whitespace-nowrap cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Clear</span>
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <FileUp className="w-5 h-5 text-[#92400E]" />
                  <div className="text-sm font-medium text-[#0F2342]">
                    Drop PDF, DOCX, or TXT CV here
                  </div>
                  <div className="text-xs text-[#384D6B]">
                    Click to browse · Max 5 MB · Extracted directly into CV Content below
                  </div>
                </>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="cv-text-area" className="text-xs font-medium text-[#1E3557]">
                  CV Content
                </label>
                <span className="text-[11px] font-mono text-[#384D6B] tabular-nums">
                  {resumeText.length.toLocaleString()} chars
                </span>
              </div>
              <textarea
                id="cv-text-area"
                rows={13}
                maxLength={25000}
                value={resumeText}
                onChange={(e) => setResumeText(e.target.value)}
                placeholder="Paste your CV content here or upload a PDF/DOCX/TXT file above..."
                className="w-full p-3.5 holo-input rounded-lg text-xs leading-relaxed font-mono"
              />
            </div>
          </div>

          {/* Live CV Structure Telemetry */}
          <div className="grid grid-cols-3 gap-3 pt-2 border-t border-[#C7B99E] text-xs">
            <div className="pt-2">
              <div className="text-[#384D6B]">Word Count</div>
              <div className="font-mono font-semibold text-[#0F2342] tabular-nums mt-0.5">
                {resumeStats.words}
              </div>
            </div>
            <div className="pt-2">
              <div className="text-[#384D6B]">Bullet Lines</div>
              <div className="font-mono font-semibold text-[#92400E] tabular-nums mt-0.5">
                {resumeStats.bullets}
              </div>
            </div>
            <div className="pt-2">
              <div className="text-[#384D6B]">Quantified Metrics</div>
              <div className="font-mono font-semibold text-[#166534] tabular-nums mt-0.5">
                {resumeStats.metrics}
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6 p-6 rounded-2xl bg-[#F4EDE0] border border-[#C7B99E] flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h2 className="font-hud text-sm uppercase tracking-wider text-[#0F2342]">
                2. Job Description
              </h2>
              <span
                className={`text-[11px] font-mono font-semibold ${
                  jdInRange ? 'text-[#166534]' : 'text-[#92400E]'
                }`}
              >
                1,500–2,000 chars required
              </span>
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] text-[#384D6B]">Load sample job description:</div>
              <div className="flex flex-wrap gap-1.5">
                {SAMPLE_JD_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.label}
                    type="button"
                    onClick={() => setJobDescription(tpl.jd.slice(0, MAX_JD_CHARS))}
                    className="px-2.5 py-1 bg-[#DDD2BC] hover:bg-[#CFC2AB] border border-[#B4A486] hover:border-[#0F2342] rounded-md text-[11px] text-[#0F2342] font-medium transition-colors cursor-pointer"
                  >
                    {tpl.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="jd-textarea" className="text-xs font-medium text-[#1E3557]">
                  Job Description Text
                </label>
                <span
                  className={`text-[11px] font-mono tabular-nums ${
                    jdInRange ? 'text-[#166534] font-semibold' : 'text-[#384D6B]'
                  }`}
                >
                  {jdLength.toLocaleString()} / {MAX_JD_CHARS.toLocaleString()} chars (min 1,500)
                </span>
              </div>
              <textarea
                id="jd-textarea"
                rows={16}
                minLength={MIN_JD_CHARS}
                maxLength={MAX_JD_CHARS}
                value={jobDescription}
                onChange={(e) => setJobDescription(e.target.value.slice(0, MAX_JD_CHARS))}
                placeholder="Paste the job description here (1,500 to 2,000 characters)..."
                className="w-full p-3.5 holo-input rounded-lg text-xs leading-relaxed"
              />
              <div className="mt-2 h-1.5 w-full bg-[#D5C9B2] rounded-sm overflow-hidden">
                <div
                  className={`h-full transition-[width] duration-200 ${
                    jdInRange ? 'bg-[#166534]' : 'bg-[#0F2342]'
                  }`}
                  style={{ width: `${jdCapacityPct}%` }}
                />
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-2 border-t border-[#C7B99E]">
            <label className="flex items-center gap-2 text-xs text-[#1E3557] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={saveJobToTracker}
                onChange={(e) => setSaveJobToTracker(e.target.checked)}
                className="rounded border-[#B4A486] bg-[#E7DEC9] accent-[#B45309]"
              />
              <span>Save job description to Application Tracker</span>
            </label>

            <button
              type="button"
              disabled={analyzing}
              onClick={handleRunAnalysis}
              className="px-5 py-2.5 bg-gradient-to-r from-[#F59E0B] to-[#FBBF24] hover:from-[#D97706] hover:to-[#F59E0B] disabled:opacity-60 text-[#0F2342] text-sm font-semibold rounded-lg transition-all shadow-sm flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${analyzing ? 'animate-spin' : ''}`} />
              <span>{analyzing ? 'Matching CV...' : 'Match CV & Run ATS'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Analysis Output */}
      {activeScan && (
        <section className="p-6 rounded-2xl bg-[#F4EDE0] border border-[#C7B99E] space-y-8">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-6 border-b border-[#C7B99E]">
            <div>
              <div className="text-xs text-[#384D6B]">
                Analysis Report · {activeScan.companyName || 'Target Organization'} ·{' '}
                <span className="font-mono tabular-nums">
                  {new Date(activeScan.createdAt).toLocaleDateString()}
                </span>
              </div>
              <h2 className="font-hud text-xl font-bold text-[#0F2342] mt-1">
                {activeScan.jobTitle}
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => exportScanPdf(activeScan)}
                className="px-3.5 py-2 bg-[#DDD2BC] hover:bg-[#CFC2AB] border border-[#B4A486] text-[#0F2342] text-xs font-medium rounded-lg transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-[#0F2342]" />
                <span>Export PDF Report</span>
              </button>
              <button
                type="button"
                onClick={() => handleShareScan(activeScan.id)}
                className="px-3.5 py-2 bg-[#0F2342] hover:bg-[#19325A] text-[#F4EDE0] text-xs font-medium rounded-lg transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5 text-[#FBBF24]" />
                <span>{copiedText === 'share-link' ? 'Share Link Copied' : 'Share Report Link'}</span>
              </button>
            </div>
          </div>

          {shareUrl && (
            <div className="p-3 rounded-lg bg-[#DDD2BC] border border-[#C7B99E] flex items-center justify-between gap-3 text-xs">
              <span className="text-[#0F2342] truncate font-mono">{shareUrl}</span>
              <button
                type="button"
                onClick={() => copyValue('share-url-bar', shareUrl)}
                className="text-[#92400E] hover:text-[#78350F] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copiedText === 'share-url-bar' ? 'Copied' : 'Copy URL'}
              </button>
            </div>
          )}

          {/* Score Breakdown + 4-Axis Radar (Deep Navy Dock + Linen Metrics) */}
          <div className="grid lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-6 p-6 rounded-xl bg-[#0F2342] text-[#F4EDE0] grid sm:grid-cols-2 gap-6 items-center">
              <div className="flex justify-center">
                <ScoreGauge score={activeScan.overallScore} surface="navy" />
              </div>
              <div className="flex justify-center">
                <CompatibilityRadarChart
                  keywordScore={activeScan.keywordScore}
                  experienceScore={activeScan.experienceScore}
                  formattingScore={activeScan.formattingScore}
                  semanticScore={activeScan.semanticScore}
                  surface="navy"
                />
              </div>
            </div>

            <div className="lg:col-span-6 space-y-4">
              <div className="space-y-3">
                {[
                  { label: 'Keyword Match', value: activeScan.keywordScore },
                  { label: 'Experience Alignment', value: activeScan.experienceScore },
                  { label: 'ATS Formatting & Structure', value: activeScan.formattingScore },
                  { label: 'Semantic Domain Fit', value: activeScan.semanticScore },
                ].map((metric) => {
                  const barColor =
                    metric.value >= 80
                      ? 'bg-[#0F2342]'
                      : metric.value >= 60
                        ? 'bg-[#B45309]'
                        : 'bg-[#BE123C]';
                  return (
                    <div key={metric.label} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[#1E3557] font-medium">{metric.label}</span>
                        <span className="font-mono tabular-nums text-[#0F2342] font-semibold">
                          {metric.value}%
                        </span>
                      </div>
                      <div className="h-2 w-full bg-[#D5C9B2] rounded-sm overflow-hidden">
                        <div className={`h-full ${barColor}`} style={{ width: `${metric.value}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="pt-3 border-t border-[#C7B99E] space-y-1.5">
                <div className="text-xs font-semibold text-[#92400E]">Executive Evaluation</div>
                <p className="text-sm text-[#1E3557] leading-relaxed">{activeScan.summary}</p>
              </div>
            </div>
          </div>

          {/* Skills & Keyword Gaps */}
          <div className="grid lg:grid-cols-3 gap-6 pt-6 border-t border-[#C7B99E]">
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-[#0F2342] flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-[#BE123C]" />
                <span>Missing Hard Skills ({activeScan.missingHardSkills.length})</span>
              </h3>
              {activeScan.missingHardSkills.length === 0 ? (
                <p className="text-xs text-[#384D6B]">All critical technical skills matched.</p>
              ) : (
                <div className="divide-y divide-[#C7B99E]">
                  {activeScan.missingHardSkills.map((item, idx) => (
                    <div key={`${item.skill}-${idx}`} className="py-2.5 first:pt-0">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-[#0F2342]">{item.skill}</span>
                        <span
                          className={`font-medium ${
                            item.importance === 'critical' ? 'text-[#BE123C]' : 'text-[#92400E]'
                          }`}
                        >
                          {item.importance === 'critical' ? 'Critical' : 'Recommended'}
                        </span>
                      </div>
                      <p className="text-xs text-[#384D6B] mt-1">{item.suggestion}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-[#0F2342] flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-[#B45309]" />
                <span>Missing Soft Skills ({activeScan.missingSoftSkills.length})</span>
              </h3>
              {activeScan.missingSoftSkills.length === 0 ? (
                <p className="text-xs text-[#384D6B]">Soft skill alignment is strong.</p>
              ) : (
                <div className="divide-y divide-[#C7B99E]">
                  {activeScan.missingSoftSkills.map((item, idx) => (
                    <div key={`${item.skill}-${idx}`} className="py-2.5 first:pt-0">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-[#0F2342]">{item.skill}</span>
                        <span
                          className={`font-medium ${
                            item.importance === 'critical' ? 'text-[#BE123C]' : 'text-[#92400E]'
                          }`}
                        >
                          {item.importance === 'critical' ? 'Critical' : 'Recommended'}
                        </span>
                      </div>
                      <p className="text-xs text-[#384D6B] mt-1">{item.suggestion}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-[#0F2342] flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#166534]" />
                <span>Matched Keywords ({activeScan.matchedKeywords.length})</span>
              </h3>
              <div className="divide-y divide-[#C7B99E]">
                {activeScan.matchedKeywords.map((kw, idx) => (
                  <div key={`${kw.keyword}-${idx}`} className="py-2 first:pt-0">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#166534]">{kw.keyword}</span>
                      <span className="text-[#4B5F7D] capitalize">{kw.category}</span>
                    </div>
                    <p className="text-xs text-[#384D6B] mt-0.5">{kw.context}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {activeScan.sectionFeedback.length > 0 && (
            <div className="pt-6 border-t border-[#C7B99E] space-y-3">
              <h3 className="text-sm font-hud uppercase tracking-wider text-[#0F2342]">
                CV Section Diagnostics
              </h3>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {activeScan.sectionFeedback.map((sec, idx) => (
                  <div key={`${sec.section}-${idx}`} className="p-4 rounded-lg bg-[#E7DEC9] border border-[#C7B99E] space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#0F2342]">{sec.section}</span>
                      <span
                        className={`font-medium ${
                          sec.status === 'strong'
                            ? 'text-[#166534]'
                            : sec.status === 'missing'
                              ? 'text-[#BE123C]'
                              : 'text-[#92400E]'
                        }`}
                      >
                        {sec.status === 'strong'
                          ? 'Strong'
                          : sec.status === 'missing'
                            ? 'Missing'
                            : 'Needs Work'}
                      </span>
                    </div>
                    <p className="text-xs text-[#384D6B] leading-relaxed">{sec.feedback}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeScan.bulletRewrites.length > 0 && (
            <div className="pt-6 border-t border-[#C7B99E] space-y-4">
              <h3 className="text-sm font-hud uppercase tracking-wider text-[#0F2342]">
                AI-Optimized CV Bullet Recommendations
              </h3>
              <div className="space-y-4">
                {activeScan.bulletRewrites.map((b, idx) => (
                  <div key={idx} className="p-4 rounded-lg bg-[#E7DEC9] border border-[#C7B99E] space-y-2.5">
                    <div className="text-xs text-[#384D6B]">
                      <span className="font-medium text-[#4B5F7D]">Original: </span>
                      {b.original}
                    </div>
                    <div className="flex items-start justify-between gap-4">
                      <p className="text-sm text-[#0F2342] leading-relaxed font-medium">
                        {b.improved}
                      </p>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setBulletInput(b.original);
                            bulletSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
                          }}
                          className="px-2.5 py-1 bg-[#0F2342] hover:bg-[#19325A] rounded text-xs text-[#FBBF24] font-medium whitespace-nowrap cursor-pointer"
                        >
                          Refine in Studio
                        </button>
                        <button
                          type="button"
                          onClick={() => copyValue(`bullet-${idx}`, b.improved)}
                          className="px-2.5 py-1 bg-[#DDD2BC] hover:bg-[#CFC2AB] border border-[#B4A486] rounded text-xs text-[#0F2342] flex items-center gap-1.5 cursor-pointer"
                        >
                          <Copy className="w-3 h-3" />
                          <span>{copiedText === `bullet-${idx}` ? 'Copied' : 'Copy'}</span>
                        </button>
                      </div>
                    </div>
                    <div className="text-xs text-[#384D6B]">
                      {b.impactReason}
                      {b.keywordsAdded.length > 0 && (
                        <span className="text-[#92400E] font-medium">
                          {' '}
                          · Keywords added: {b.keywordsAdded.join(', ')}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Interactive AI Bullet Point Rewriter Studio (Navy 30% Anchor Card) */}
      <section ref={bulletSectionRef} className="p-6 rounded-2xl bg-[#0F2342] border border-[#19325A] text-[#F4EDE0] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="font-hud text-sm uppercase tracking-wider text-[#F4EDE0] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#FBBF24]" />
              <span>AI Bullet Point Rewriter Studio</span>
            </h2>
            <p className="text-xs text-[#C8D3E4] mt-0.5">
              Rewrite any weak responsibility statement into 3 achievement-driven variations aligned with your target JD.
            </p>
          </div>
          <span className="text-xs font-mono text-[#FBBF24] whitespace-nowrap">
            Included · Unlimited
          </span>
        </div>

        <div className="grid lg:grid-cols-12 gap-4 items-end">
          <div className="lg:col-span-7">
            <label htmlFor="bullet-studio-input" className="block text-xs font-medium text-[#E2D9C8] mb-1.5">
              Weak CV Bullet Point
            </label>
            <input
              id="bullet-studio-input"
              type="text"
              value={bulletInput}
              onChange={(e) => setBulletInput(e.target.value)}
              placeholder="e.g. Responsible for building APIs and helping the team with deployments."
              className="w-full px-3.5 py-2.5 holo-input-navy rounded-lg text-sm"
            />
          </div>

          <div className="lg:col-span-3">
            <label htmlFor="bullet-tone" className="block text-xs font-medium text-[#E2D9C8] mb-1.5">
              Rewrite Tone
            </label>
            <select
              id="bullet-tone"
              value={bulletTone}
              onChange={(e) => setBulletTone(e.target.value as 'executive' | 'technical' | 'leadership')}
              className="w-full px-3 py-2.5 holo-input-navy rounded-lg text-sm"
            >
              <option value="executive">Executive &amp; Metrics</option>
              <option value="technical">Technical Precision</option>
              <option value="leadership">Leadership &amp; Strategy</option>
            </select>
          </div>

          <div className="lg:col-span-2">
            <button
              type="button"
              disabled={rewritingBullet}
              onClick={handleRewriteBullet}
              className="w-full px-4 py-2.5 bg-gradient-to-r from-[#F59E0B] to-[#FBBF24] hover:from-[#D97706] hover:to-[#F59E0B] disabled:opacity-60 text-[#0F2342] text-sm font-semibold rounded-lg transition-all whitespace-nowrap cursor-pointer"
            >
              {rewritingBullet ? 'Rewriting...' : 'Rewrite Bullet'}
            </button>
          </div>
        </div>

        {bulletError && (
          <div className="p-3 rounded-lg bg-[#4C1120] border border-[#FDA4AF]/70 text-xs text-[#FFE4E8]">
            {bulletError}
          </div>
        )}

        {bulletVariants.length > 0 && (
          <div className="grid md:grid-cols-3 gap-4 pt-2">
            {bulletVariants.map((variant, idx) => (
              <div key={idx} className="p-4 rounded-xl bg-[#19325A] border border-[#2B4A7C] space-y-2.5 flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="text-xs font-medium text-[#FBBF24]">{variant.style}</div>
                  <p className="text-sm text-[#F4EDE0] leading-relaxed">{variant.rewritten}</p>
                  <p className="text-xs text-[#C8D3E4]">{variant.rationale}</p>
                </div>
                <button
                  type="button"
                  onClick={() => copyValue(`variant-${idx}`, variant.rewritten)}
                  className="self-start px-2.5 py-1 bg-[#0F2342] hover:bg-[#234170] border border-[#2B4A7C] rounded text-xs text-[#F4EDE0] flex items-center gap-1.5 cursor-pointer"
                >
                  <Copy className="w-3 h-3" />
                  <span>{copiedText === `variant-${idx}` ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
