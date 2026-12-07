import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  FileSearch,
  FileText,
  Layers,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { CompatibilityRadarChart, ScoreGauge } from './Charts';
import { apiRequest, ApiError } from '../lib/api';
import type { UserProfile } from '../types';

interface AuthScreenProps {
  onAuthenticated: (token: string, user: UserProfile) => void;
}

const PREVIEW_ROLES = [
  {
    id: 'frontend',
    tabLabel: 'Frontend Architect',
    roleTitle: 'Staff Frontend & Design Systems Architect',
    company: 'Kestrel Analytics',
    overallScore: 98,
    keywordScore: 96,
    experienceScore: 94,
    formattingScore: 99,
    semanticScore: 95,
    scoreGain: '+18 pts projected after rewrite',
    matched: ['React 19', 'TypeScript', 'Tailwind CSS', 'WCAG AA Accessibility', 'SVG Charts'],
    missing: ['Visual Regression Testing', 'Bundle Size Profiling'],
    bulletBefore: 'Worked on the company dashboard UI and improved components for internal teams.',
    bulletAfter:
      'Architected a modular React & TypeScript design system across 6 product squads, cutting bundle size by 28% and achieving WCAG AA contrast.',
  },
  {
    id: 'fullstack',
    tabLabel: 'Full-Stack Engineer',
    roleTitle: 'Senior Full-Stack Platform Engineer',
    company: 'Meridian Cloud Systems',
    overallScore: 92,
    keywordScore: 90,
    experienceScore: 93,
    formattingScore: 94,
    semanticScore: 89,
    scoreGain: '+14 pts projected after rewrite',
    matched: ['Node.js', 'REST APIs', 'RBAC', 'TypeScript', 'CI/CD Pipelines'],
    missing: ['OpenTelemetry Tracing', 'Kubernetes Operators'],
    bulletBefore: 'Built backend endpoints and helped maintain database queries for the app.',
    bulletAfter:
      'Engineered multi-tenant Node.js REST APIs with role-based access control and indexed query caching, lowering p95 latency by 41%.',
  },
  {
    id: 'ai',
    tabLabel: 'Applied AI Engineer',
    roleTitle: 'Senior Cloud & Applied AI Engineer',
    company: 'HarborGrid Intelligence',
    overallScore: 89,
    keywordScore: 87,
    experienceScore: 90,
    formattingScore: 92,
    semanticScore: 88,
    scoreGain: '+16 pts projected after rewrite',
    matched: ['Structured JSON Pipelines', 'Prompt Validation', 'Node.js', 'Security Controls'],
    missing: ['Terraform IaC', 'Model Evaluation Benchmarks'],
    bulletBefore: 'Integrated AI prompts into our workflow automation tool.',
    bulletAfter:
      'Designed schema-enforced LLM document extraction pipelines with input validation and automated evaluation benchmarks at 99.2% schema reliability.',
  },
] as const;

const ROLE_BENCHMARKS = [
  {
    index: '01. Early Career & Graduates',
    title: 'Project Clarity & Core Stack Alignment',
    focus: 'Targets capstone impact metrics, coursework skills, and clean single-column ATS readability.',
    metric: 'Target: 75%+ Keyword Match',
  },
  {
    index: '02. Mid-to-Senior Engineers',
    title: 'Quantified Outcomes & System Scope',
    focus:
      'Audits latency, reliability, scale metrics, and exact tool parity against 1,500–2,000-character specs.',
    metric: 'Target: 85%+ Overall Fit',
  },
  {
    index: '03. Staff & Engineering Leads',
    title: 'Architectural Ownership & Strategy',
    focus:
      'Prioritizes cross-squad leadership verbs, governance, RFC execution, and mentorship proof.',
    metric: 'Target: 90%+ Semantic Alignment',
  },
] as const;

/** Exact dark navy rounded hexagon emblem with golden orbital ring & glowing core dot */
function SmartAtsHexLogo({
  subtitle = 'AI Talent Telemetry',
  compact = false,
}: {
  subtitle?: string;
  compact?: boolean;
}) {
  const iconSize = compact ? 30 : 36;

  return (
    <div className="inline-flex items-center gap-3 select-none">
      <svg
        width={iconSize}
        height={iconSize}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0 shadow-xs"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="smartAtsCoreGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FFF3B0" />
            <stop offset="55%" stopColor="#F5B318" />
            <stop offset="100%" stopColor="#C85A0B" />
          </radialGradient>
        </defs>

        <path
          d="M32 5.5L53.8 18.1C56.3 19.55 57.85 22.23 57.85 25.13V38.87C57.85 41.77 56.3 44.45 53.8 45.9L32 58.5C29.5 59.95 26.5 59.95 24 58.5L10.2 50.53C7.7 49.08 6.15 46.4 6.15 43.5V20.5C6.15 17.6 7.7 14.92 10.2 13.47L24 5.5C26.5 4.05 29.5 4.05 32 5.5Z"
          fill="#0B1F3A"
          stroke="#F5B318"
          strokeOpacity="0.32"
          strokeWidth="1.5"
        />

        <ellipse
          cx="32"
          cy="32"
          rx="18.5"
          ry="8.2"
          transform="rotate(-26 32 32)"
          stroke="#F5B318"
          strokeWidth="2.1"
          strokeLinecap="round"
        />

        <path
          d="M17.2 40.5A18.5 8.2 -26 0 0 46.8 23.5"
          stroke="#C85A0B"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeDasharray="4 4"
        />

        <circle cx="32" cy="32" r="6.2" fill="#F5B318" fillOpacity="0.24" />
        <circle cx="32" cy="32" r="3.6" fill="url(#smartAtsCoreGlow)" />
        <circle cx="47.2" cy="24.2" r="2.2" fill="#F5B318" />
      </svg>

      <div className="leading-none">
        <div
          className={`font-bold tracking-tight text-[#0B1F3A] ${
            compact ? 'text-sm' : 'text-base'
          }`}
          style={{ fontFamily: "'Space Grotesk', sans-serif" }}
        >
          SMART <span className="text-[#C85A0B]">ATS</span>
        </div>
        {subtitle && (
          <div
            className="text-[10px] uppercase tracking-[0.16em] text-[#0B1F3A]/65 mt-1 font-medium"
            style={{ fontFamily: "'JetBrains Mono', monospace" }}
          >
            {subtitle}
          </div>
        )}
      </div>
    </div>
  );
}

/** Moving orbital rings centered in the hero background with a small glowing center ball */
function CenteredBackgroundOrbit() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(rect.width, 320);
      const h = Math.max(rect.height, 320);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const start = performance.now();

    const drawOrbit = (
      cx: number,
      cy: number,
      rx: number,
      ry: number,
      tiltRad: number,
      rotationRad: number,
      strokeStyle: string,
      lineWidth: number,
      dotColor: string,
      dotAngle: number,
      dash?: number[]
    ) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(tiltRad);

      ctx.save();
      ctx.rotate(rotationRad);
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.strokeStyle = strokeStyle;
      ctx.lineWidth = lineWidth;
      if (dash) ctx.setLineDash(dash);
      ctx.stroke();
      ctx.restore();

      const px = Math.cos(dotAngle) * rx;
      const py = Math.sin(dotAngle) * ry;
      const cosR = Math.cos(rotationRad);
      const sinR = Math.sin(rotationRad);
      const rotX = px * cosR - py * sinR;
      const rotY = px * sinR + py * cosR;

      ctx.beginPath();
      ctx.arc(rotX, rotY, lineWidth * 2.4 + 1.5, 0, Math.PI * 2);
      ctx.fillStyle = dotColor;
      ctx.fill();

      ctx.restore();
    };

    const render = (now: number) => {
      const t = (now - start) * 0.001;
      const w = canvas.width / dpr;
      const h = canvas.height / dpr;
      const cx = w * 0.5;
      const cy = h * 0.5;
      const radius = Math.min(w * 0.34, h * 0.42);

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, w, h);

      const bgGrad = ctx.createRadialGradient(cx, cy, radius * 0.05, cx, cy, radius * 1.15);
      bgGrad.addColorStop(0, 'rgba(245, 179, 24, 0.16)');
      bgGrad.addColorStop(0.55, 'rgba(200, 90, 11, 0.07)');
      bgGrad.addColorStop(1, 'rgba(228, 218, 194, 0)');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      drawOrbit(
        cx,
        cy,
        radius,
        radius * 0.42,
        -0.24,
        t * 0.26,
        'rgba(245, 179, 24, 0.46)',
        1.4,
        'rgba(245, 179, 24, 0.9)',
        t * 0.88
      );

      drawOrbit(
        cx,
        cy,
        radius * 1.18,
        radius * 0.54,
        0.32,
        -t * 0.17,
        'rgba(11, 31, 58, 0.18)',
        1.2,
        'rgba(11, 31, 58, 0.5)',
        -t * 0.58 + 1.2
      );

      drawOrbit(
        cx,
        cy,
        radius * 0.76,
        radius * 0.32,
        0.1,
        t * 0.36,
        'rgba(200, 90, 11, 0.32)',
        1.15,
        'rgba(200, 90, 11, 0.78)',
        t * 1.08 + 2.4,
        [5, 6]
      );

      const pulse = 1 + Math.sin(t * 2.4) * 0.08;
      const ballRadius = 11 * pulse;

      const halo = ctx.createRadialGradient(cx, cy, 2, cx, cy, ballRadius * 2.6);
      halo.addColorStop(0, 'rgba(245, 179, 24, 0.42)');
      halo.addColorStop(1, 'rgba(245, 179, 24, 0)');
      ctx.beginPath();
      ctx.arc(cx, cy, ballRadius * 2.6, 0, Math.PI * 2);
      ctx.fillStyle = halo;
      ctx.fill();

      const ballGrad = ctx.createRadialGradient(
        cx - ballRadius * 0.32,
        cy - ballRadius * 0.32,
        1.5,
        cx,
        cy,
        ballRadius
      );
      ballGrad.addColorStop(0, '#FFF6C4');
      ballGrad.addColorStop(0.55, '#F5B318');
      ballGrad.addColorStop(1, '#C85A0B');

      ctx.beginPath();
      ctx.arc(cx, cy, ballRadius, 0, Math.PI * 2);
      ctx.fillStyle = ballGrad;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = 'rgba(11, 31, 58, 0.35)';
      ctx.stroke();

      ctx.restore();
      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);

    return () => {
      ro.disconnect();
      cancelAnimationFrame(animId);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[520px] sm:w-[720px] h-[380px] sm:h-[460px] z-0"
    />
  );
}

export function AuthScreen({ onAuthenticated }: AuthScreenProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [previewIdx, setPreviewIdx] = useState(0);
  const [bulletView, setBulletView] = useState<'after' | 'before'>('after');
  const [parserMode, setParserMode] = useState<'structured' | 'raw'>('structured');

  const activePreview = PREVIEW_ROLES[previewIdx];

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError('Please enter your email address and password.');
      return;
    }

    setLoading(true);
    try {
      const data = await apiRequest<{ token: string; user: UserProfile }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: trimmedEmail,
          password,
        }),
      });
      onAuthenticated(data.token, data.user);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to sign in right now.');
    } finally {
      setLoading(false);
    }
  };

  const scrollToAuth = () => {
    setError('');
    document.getElementById('workspace-auth')?.scrollIntoView({ behavior: 'smooth' });
    setTimeout(() => {
      document.getElementById('auth-email')?.focus();
    }, 250);
  };

  return (
    <div
      id="top"
      className="min-h-screen bg-[#E4DAC2] text-[#0B1F3A] relative overflow-x-clip"
      style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
    >
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#C9BC9E] bg-[#DDD1B4]/95 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-6 h-14 flex items-center justify-between gap-8">
          <a href="#top" className="whitespace-nowrap shrink-0">
            <SmartAtsHexLogo subtitle="AI Talent Telemetry" />
          </a>

          <nav
            className="hidden md:flex items-center gap-7 text-xs uppercase tracking-[0.14em] text-[#0B1F3A]/85"
            style={{ fontFamily: "'JetBrains Mono', monospace" }}
            aria-label="Landing navigation"
          >
            <a
              href="#preview"
              className="hover:text-[#0B1F3A] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Live Preview
            </a>
            <a
              href="#features"
              className="hover:text-[#0B1F3A] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Capabilities
            </a>
            <a
              href="#benchmarks"
              className="hover:text-[#0B1F3A] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Benchmarks
            </a>
            <button
              type="button"
              onClick={scrollToAuth}
              className="inline-flex items-center gap-1.5 font-semibold text-[#C85A0B] hover:text-[#0B1F3A] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Sign In</span>
            </button>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={scrollToAuth}
              className="px-4 py-1.5 bg-[#F5B318] hover:bg-[#E0A110] text-[#0B1F3A] text-xs font-semibold rounded-lg transition-all shadow-xs whitespace-nowrap shrink-0 cursor-pointer"
            >
              Open Workspace
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative border-b border-[#C9BC9E] overflow-hidden">
        <CenteredBackgroundOrbit />

        <div className="relative z-10 max-w-7xl mx-auto px-6 py-6 lg:py-8 grid lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-6 flex flex-col justify-between space-y-5">
            <div className="space-y-3.5">
              <div
                className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#D8CCA8] border border-[#C2B392] text-[11px] uppercase tracking-[0.16em] text-[#C85A0B] font-semibold"
                style={{ fontFamily: "'JetBrains Mono', monospace" }}
              >
                <Sparkles className="w-3.5 h-3.5 text-[#F5B318]" />
                <span>Resume Intelligence · Free Career Workbench</span>
              </div>

              <h1
                className="text-3xl sm:text-5xl font-bold tracking-tight text-[#0B1F3A] leading-[1.1] text-balance max-w-xl"
                style={{ fontFamily: "'Space Grotesk', sans-serif" }}
              >
                Align your career constellation to every{' '}
                <span className="text-[#C85A0B]">job orbit</span>.
              </h1>

              <p className="text-[#0B1F3A]/80 text-sm sm:text-base leading-relaxed max-w-xl">
                Upload PDF or DOCX CVs, evaluate 1,500–2,000-character job descriptions inside our
                Candidate Analysis Core, inspect skill gaps, and rewrite bullets for measurable
                impact.
              </p>

              <div className="flex flex-wrap items-center gap-3.5 pt-0.5">
                <button
                  type="button"
                  onClick={scrollToAuth}
                  className="px-5 py-2.5 bg-[#F5B318] hover:bg-[#E0A110] text-[#0B1F3A] text-sm font-semibold rounded-lg transition-all shadow-sm flex items-center gap-2 whitespace-nowrap cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>Sign In to Workspace</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <a
                  href="#preview"
                  className="px-4 py-2.5 bg-[#D8CCA8] hover:bg-[#CFC19B] border border-[#C2B392] text-[#0B1F3A] text-sm font-semibold rounded-lg transition-colors whitespace-nowrap"
                >
                  Explore Live Preview
                </a>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-5 pt-4 border-t border-[#C9BC9E] max-w-xl">
              <div>
                <div
                  className="text-xl sm:text-2xl font-semibold text-[#0B1F3A] tabular-nums"
                  style={{ fontFamily: "'JetBrains Mono', monospace" }}
                >
                  1,500–2,000
                </div>
                <div className="text-xs text-[#0B1F3A]/70 mt-0.5">JD character range</div>
              </div>
              <div>
                <div
                  className="text-xl sm:text-2xl font-semibold text-[#C85A0B] tabular-nums"
                  style={{ fontFamily: "'JetBrains Mono', monospace" }}
                >
                  PDF · DOCX
                </div>
                <div className="text-xs text-[#0B1F3A]/70 mt-0.5">Instant CV extraction</div>
              </div>
              <div>
                <div
                  className="text-xl sm:text-2xl font-semibold text-[#0B1F3A] tabular-nums"
                  style={{ fontFamily: "'JetBrains Mono', monospace" }}
                >
                  100% Free
                </div>
                <div className="text-xs text-[#0B1F3A]/70 mt-0.5">No scan caps or paywalls</div>
              </div>
            </div>
          </div>

          {/* Single Sign-In Box */}
          <div id="workspace-auth" className="lg:col-span-6 flex items-center justify-center z-20">
            <div className="w-full max-w-115 p-5 sm:p-6 rounded-2xl bg-[#0B1F3A] border border-[#1E3A63] text-[#F4EFE1] space-y-4 shadow-[0_18px_40px_rgba(11,31,58,0.24)]">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <h2
                    className="text-lg font-bold tracking-tight text-[#F4EFE1]"
                    style={{ fontFamily: "'Space Grotesk', sans-serif" }}
                  >
                    Sign In
                  </h2>
                  <p className="text-xs text-[#F4EFE1]/75">
                    Sign in with your email and password to open your Smart ATS workspace.
                  </p>
                </div>
                <span
                  className="px-2.5 py-1 rounded-md bg-[#142F54] border border-[#244675] text-[10px] uppercase tracking-[0.14em] text-[#F5B318] font-semibold whitespace-nowrap"
                  style={{ fontFamily: "'JetBrains Mono', monospace" }}
                >
                  Sign In
                </span>
              </div>

              {error && (
                <div
                  role="alert"
                  className="p-2.5 rounded-lg bg-[#4C1120] border border-[#FDA4AF]/70 text-xs text-[#FFE4E8]"
                >
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit} autoComplete="off" className="space-y-3.5">
                <div>
                  <label
                    className="block text-xs font-medium text-[#F4EFE1]/90 mb-1"
                    htmlFor="auth-email"
                  >
                    Email Address
                  </label>
                  <input
                    id="auth-email"
                    name="email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full px-3.5 py-2 bg-[#142F54] border border-[#2B4F82] focus:border-[#F5B318] focus:outline-none rounded-lg text-sm text-[#F4EFE1] placeholder:text-[#F4EFE1]/40"
                  />
                </div>

                <div>
                  <label
                    className="block text-xs font-medium text-[#F4EFE1]/90 mb-1"
                    htmlFor="auth-password"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="auth-password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={4}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full px-3.5 py-2 pr-10 bg-[#142F54] border border-[#2B4F82] focus:border-[#F5B318] focus:outline-none rounded-lg text-sm text-[#F4EFE1] placeholder:text-[#F4EFE1]/40"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#F4EFE1]/70 hover:text-[#F5B318] cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 px-4 bg-[#F5B318] hover:bg-[#E0A110] disabled:opacity-60 text-[#0B1F3A] text-sm font-semibold rounded-lg transition-all flex items-center justify-center gap-2 shadow-xs cursor-pointer"
                >
                  <span>{loading ? 'Signing In...' : 'Sign In'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>

              <div className="pt-3 border-t border-[#244675] space-y-1.5">
                <p className="text-xs text-[#F4EFE1]/80 flex items-center gap-2">
                  <FileText className="w-3.5 h-3.5 text-[#F5B318] shrink-0" />
                  <span>
                    New Job Seeker emails are provisioned automatically into your personal workspace on sign-in.
                  </span>
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Interactive Frontpage Compatibility Showcase */}
      <section
        id="preview"
        className="relative z-10 max-w-7xl mx-auto px-6 py-12 space-y-6 border-b border-[#C9BC9E]"
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1.5 max-w-xl">
            <div
              className="text-xs font-semibold uppercase tracking-[0.14em] text-[#C85A0B]"
              style={{ fontFamily: "'JetBrains Mono', monospace" }}
            >
              Interactive Sample Report
            </div>
            <h2
              className="text-2xl sm:text-3xl font-bold text-[#0B1F3A] tracking-tight text-balance"
              style={{ fontFamily: "'Space Grotesk', sans-serif" }}
            >
              Inspect how SMART ATS scores keywords, experience, and impact.
            </h2>
          </div>

          <div
            className="flex flex-wrap items-center gap-1 p-1 bg-[#D8CCA8] border border-[#C2B392] rounded-lg self-start"
            style={{ fontFamily: "'JetBrains Mono', monospace" }}
          >
            {PREVIEW_ROLES.map((role, idx) => (
              <button
                key={role.id}
                type="button"
                onClick={() => setPreviewIdx(idx)}
                className={`px-3.5 py-1.5 text-xs rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  previewIdx === idx
                    ? 'bg-[#0B1F3A] text-[#F5B318] font-semibold shadow-xs'
                    : 'text-[#0B1F3A]/80 hover:text-[#0B1F3A]'
                }`}
              >
                {role.tabLabel}
              </button>
            ))}
          </div>
        </div>

        <div className="grid lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-5 p-6 rounded-2xl bg-[#0B1F3A] border border-[#1E3A63] text-[#F4EFE1] flex flex-col justify-between space-y-5 shadow-[0_14px_32px_rgba(11,31,58,0.18)]">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div
                  className="text-[11px] uppercase tracking-[0.14em] text-[#F5B318]"
                  style={{ fontFamily: "'JetBrains Mono', monospace" }}
                >
                  {activePreview.company}
                </div>
                <h3
                  className="text-lg font-bold text-[#F4EFE1] mt-0.5"
                  style={{ fontFamily: "'Space Grotesk', sans-serif" }}
                >
                  {activePreview.roleTitle}
                </h3>
              </div>
              <span
                className="px-2.5 py-1 rounded-md bg-[#142F54] border border-[#2B4F82] text-[11px] text-[#F5B318] whitespace-nowrap"
                style={{ fontFamily: "'JetBrains Mono', monospace" }}
              >
                {activePreview.scoreGain}
              </span>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-5">
              <div className="shrink-0">
                <ScoreGauge score={activePreview.overallScore} label="ATS Fit" />
              </div>
              <div className="flex-1 w-full h-44">
                <CompatibilityRadarChart
                  keywordScore={activePreview.keywordScore}
                  experienceScore={activePreview.experienceScore}
                  formattingScore={activePreview.formattingScore}
                  semanticScore={activePreview.semanticScore}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-[#1E3A63] text-center">
              <div className="p-2 rounded-lg bg-[#142F54]">
                <div
                  className="text-sm font-semibold text-[#F4EFE1] tabular-nums"
                  style={{ fontFamily: "'JetBrains Mono', monospace" }}
                >
                  {activePreview.keywordScore}%
                </div>
                <div className="text-[10px] text-[#F4EFE1]/70">Keywords</div>
              </div>
              <div className="p-2 rounded-lg bg-[#142F54]">
                <div
                  className="text-sm font-semibold text-[#F4EFE1] tabular-nums"
                  style={{ fontFamily: "'JetBrains Mono', monospace" }}
                >
                  {activePreview.experienceScore}%
                </div>
                <div className="text-[10px] text-[#F4EFE1]/70">Experience</div>
              </div>
              <div className="p-2 rounded-lg bg-[#142F54]">
                <div
                  className="text-sm font-semibold text-[#F4EFE1] tabular-nums"
                  style={{ fontFamily: "'JetBrains Mono', monospace" }}
                >
                  {activePreview.formattingScore}%
                </div>
                <div className="text-[10px] text-[#F4EFE1]/70">Formatting</div>
              </div>
              <div className="p-2 rounded-lg bg-[#142F54]">
                <div
                  className="text-sm font-semibold text-[#F5B318] tabular-nums"
                  style={{ fontFamily: "'JetBrains Mono', monospace" }}
                >
                  {activePreview.semanticScore}%
                </div>
                <div className="text-[10px] text-[#F4EFE1]/70">Semantic</div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 p-6 rounded-2xl bg-[#DDD1B4] border border-[#C2B392] flex flex-col justify-between space-y-5">
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-[#E4DAC2] border border-[#C9BC9E] space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#0B1F3A]">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span>Matched Signals</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {activePreview.matched.map((item) => (
                    <span
                      key={item}
                      className="px-2.5 py-1 rounded-md bg-[#0B1F3A] text-[#F4EFE1] text-xs"
                      style={{ fontFamily: "'JetBrains Mono', monospace" }}
                    >
                      {item}
                    </span>
                  ))}
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[#E4DAC2] border border-[#C9BC9E] space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#0B1F3A]">
                  <AlertTriangle className="w-4 h-4 text-[#C85A0B] shrink-0" />
                  <span>Skill Gaps to Address</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {activePreview.missing.map((item) => (
                    <span
                      key={item}
                      className="px-2.5 py-1 rounded-md bg-[#D8CCA8] border border-[#C2B392] text-[#C85A0B] text-xs font-medium"
                      style={{ fontFamily: "'JetBrains Mono', monospace" }}
                    >
                      {item}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[#0B1F3A] text-[#F4EFE1] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span
                  className="text-[11px] uppercase tracking-[0.14em] text-[#F5B318]"
                  style={{ fontFamily: "'JetBrains Mono', monospace" }}
                >
                  Bullet Rewrite Preview
                </span>
                <div
                  className="inline-flex rounded-md bg-[#142F54] p-0.5 text-[11px]"
                  style={{ fontFamily: "'JetBrains Mono', monospace" }}
                >
                  <button
                    type="button"
                    onClick={() => setBulletView('after')}
                    className={`px-2.5 py-1 rounded cursor-pointer ${
                      bulletView === 'after'
                        ? 'bg-[#F5B318] text-[#0B1F3A] font-semibold'
                        : 'text-[#F4EFE1]/75'
                    }`}
                  >
                    Optimized
                  </button>
                  <button
                    type="button"
                    onClick={() => setBulletView('before')}
                    className={`px-2.5 py-1 rounded cursor-pointer ${
                      bulletView === 'before'
                        ? 'bg-[#F5B318] text-[#0B1F3A] font-semibold'
                        : 'text-[#F4EFE1]/75'
                    }`}
                  >
                    Original
                  </button>
                </div>
              </div>
              <p className="text-sm leading-relaxed text-[#F4EFE1]/90">
                {bulletView === 'after' ? activePreview.bulletAfter : activePreview.bulletBefore}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Section 3: Capabilities */}
      <section
        id="features"
        className="relative z-10 max-w-7xl mx-auto px-6 py-12 space-y-6 border-b border-[#C9BC9E]"
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1.5 max-w-xl">
            <div
              className="text-xs font-semibold uppercase tracking-[0.14em] text-[#C85A0B]"
              style={{ fontFamily: "'JetBrains Mono', monospace" }}
            >
              Core Capabilities
            </div>
            <h2
              className="text-2xl sm:text-3xl font-bold text-[#0B1F3A] tracking-tight"
              style={{ fontFamily: "'Space Grotesk', sans-serif" }}
            >
              Built for precision resume-to-JD alignment.
            </h2>
          </div>

          <div
            className="inline-flex rounded-lg bg-[#D8CCA8] border border-[#C2B392] p-1 text-xs self-start"
            style={{ fontFamily: "'JetBrains Mono', monospace" }}
          >
            <button
              type="button"
              onClick={() => setParserMode('structured')}
              className={`px-3 py-1.5 rounded-md cursor-pointer ${
                parserMode === 'structured'
                  ? 'bg-[#0B1F3A] text-[#F5B318] font-semibold'
                  : 'text-[#0B1F3A]/80'
              }`}
            >
              Structured
            </button>
            <button
              type="button"
              onClick={() => setParserMode('raw')}
              className={`px-3 py-1.5 rounded-md cursor-pointer ${
                parserMode === 'raw'
                  ? 'bg-[#0B1F3A] text-[#F5B318] font-semibold'
                  : 'text-[#0B1F3A]/80'
              }`}
            >
              Raw Text
            </button>
          </div>
        </div>

        <div className="grid md:grid-cols-3 gap-5">
          <div className="p-5 rounded-2xl bg-[#DDD1B4] border border-[#C2B392] space-y-2.5">
            <FileSearch className="w-5 h-5 text-[#C85A0B]" />
            <h3 className="font-bold text-[#0B1F3A]">Multi-Dimensional ATS Scoring</h3>
            <p className="text-xs sm:text-sm text-[#0B1F3A]/80 leading-relaxed">
              {parserMode === 'structured'
                ? 'Evaluates hard skills, role experience, formatting clarity, and semantic fit across sections.'
                : 'Parses pasted job descriptions and raw CV text directly without extra setup.'}
            </p>
          </div>
          <div className="p-5 rounded-2xl bg-[#DDD1B4] border border-[#C2B392] space-y-2.5">
            <Layers className="w-5 h-5 text-[#C85A0B]" />
            <h3 className="font-bold text-[#0B1F3A]">Resume Version & Job Tracker</h3>
            <p className="text-xs sm:text-sm text-[#0B1F3A]/80 leading-relaxed">
              {parserMode === 'structured'
                ? 'Keep multiple tailored CV versions linked to saved roles and application stages.'
                : 'Quickly compare scan outcomes and revisit past matches anytime.'}
            </p>
          </div>
          <div className="p-5 rounded-2xl bg-[#DDD1B4] border border-[#C2B392] space-y-2.5">
            <Sparkles className="w-5 h-5 text-[#C85A0B]" />
            <h3 className="font-bold text-[#0B1F3A]">Impact-Driven Bullet Rewrites</h3>
            <p className="text-xs sm:text-sm text-[#0B1F3A]/80 leading-relaxed">
              {parserMode === 'structured'
                ? 'Turns generic responsibilities into quantified engineering achievements aligned with target specs.'
                : 'Generates concise rewrites ready to copy straight into your resume.'}
            </p>
          </div>
        </div>
      </section>

      {/* Section 4: Benchmarks */}
      <section id="benchmarks" className="relative z-10 max-w-7xl mx-auto px-6 py-12 space-y-6">
        <div className="space-y-1.5 max-w-xl">
          <div
            className="text-xs font-semibold uppercase tracking-[0.14em] text-[#C85A0B]"
            style={{ fontFamily: "'JetBrains Mono', monospace" }}
          >
            Role Benchmarks
          </div>
          <h2
            className="text-2xl sm:text-3xl font-bold text-[#0B1F3A] tracking-tight"
            style={{ fontFamily: "'Space Grotesk', sans-serif" }}
          >
            Calibrated across career stages.
          </h2>
        </div>

        <div className="grid md:grid-cols-3 gap-5">
          {ROLE_BENCHMARKS.map((b) => (
            <div
              key={b.index}
              className="p-5 rounded-2xl bg-[#0B1F3A] text-[#F4EFE1] border border-[#1E3A63] flex flex-col justify-between space-y-4"
            >
              <div className="space-y-2">
                <div
                  className="text-[11px] uppercase tracking-[0.14em] text-[#F5B318]"
                  style={{ fontFamily: "'JetBrains Mono', monospace" }}
                >
                  {b.index}
                </div>
                <h3 className="text-base font-bold">{b.title}</h3>
                <p className="text-xs text-[#F4EFE1]/80 leading-relaxed">{b.focus}</p>
              </div>
              <div
                className="text-xs font-semibold text-[#F5B318] pt-2 border-t border-[#1E3A63]"
                style={{ fontFamily: "'JetBrains Mono', monospace" }}
              >
                {b.metric}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}