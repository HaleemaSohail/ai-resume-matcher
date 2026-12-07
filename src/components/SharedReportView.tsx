import { useEffect, useState } from 'react';
import { ArrowLeft, Download } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { CosmicBackdrop } from './CosmicBackdrop';
import { apiRequest, ApiError, exportScanPdf } from '../lib/api';
import { ScoreGauge } from './Charts';
import type { ScanRecord } from '../types';

interface SharedReportViewProps {
  shareToken: string;
  onExit: () => void;
}

export function SharedReportView({ shareToken, onExit }: SharedReportViewProps) {
  const [scan, setScan] = useState<ScanRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    apiRequest<{ scan: ScanRecord }>(`/api/shared/${encodeURIComponent(shareToken)}`)
      .then((res) => setScan(res.scan))
      .catch((err) =>
        setError(err instanceof ApiError ? err.message : 'Shared report unavailable.')
      )
      .finally(() => setLoading(false));
  }, [shareToken]);

  return (
    <div className="min-h-screen bg-[#E7DEC9] text-[#0F2342] relative">
      <CosmicBackdrop />

      <header className="relative z-20 border-b border-[#C7B99E] bg-[#F4EDE0]/95 backdrop-blur-md px-6 py-4">
        <div className="flex items-center justify-between gap-8 max-w-5xl mx-auto">
          <BrandLogo tone="on-linen" />
          <button
            type="button"
            onClick={onExit}
            className="px-4 py-2 bg-[#0F2342] hover:bg-[#19325A] text-[#F4EDE0] text-xs font-medium rounded-lg flex items-center gap-2 whitespace-nowrap transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Open Workspace</span>
          </button>
        </div>
      </header>

      <main className="relative z-10 max-w-5xl mx-auto px-6 py-10">
        {loading ? (
          <div className="p-10 rounded-xl bg-[#F4EDE0] border border-[#C7B99E] text-sm text-[#384D6B] text-center">
            Loading shared ATS compatibility report...
          </div>
        ) : error || !scan ? (
          <div className="p-10 rounded-xl bg-[#FFF1F2] border border-[#FDA4AF] text-sm text-[#9F1239] text-center">
            {error || 'Shared report not found.'}
          </div>
        ) : (
          <div className="p-6 sm:p-8 rounded-2xl bg-[#F4EDE0] border border-[#C7B99E] space-y-8 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-[#C7B99E]">
              <div>
                <div className="text-xs font-mono text-[#384D6B]">
                  Shared ATS Compatibility Report · {scan.companyName || 'Target Role'} ·{' '}
                  {new Date(scan.createdAt).toLocaleDateString()}
                </div>
                <h1 className="font-hud text-2xl font-bold text-[#0F2342] mt-1">
                  {scan.jobTitle}
                </h1>
              </div>

              <button
                type="button"
                onClick={() => exportScanPdf(scan)}
                className="px-4 py-2 bg-gradient-to-r from-[#F59E0B] to-[#FBBF24] hover:from-[#D97706] hover:to-[#F59E0B] text-[#0F2342] text-xs font-semibold rounded-lg flex items-center gap-2 self-start whitespace-nowrap shadow-sm cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download PDF</span>
              </button>
            </div>

            <div className="grid md:grid-cols-12 gap-8 items-center">
              <div className="md:col-span-4 p-6 rounded-xl bg-[#0F2342] flex justify-center">
                <ScoreGauge score={scan.overallScore} surface="navy" />
              </div>
              <div className="md:col-span-8 space-y-4">
                <p className="text-sm text-[#273E5F] leading-relaxed">{scan.summary}</p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                  {[
                    { label: 'Keywords', value: scan.keywordScore },
                    { label: 'Experience', value: scan.experienceScore },
                    { label: 'Formatting', value: scan.formattingScore },
                    { label: 'Semantic', value: scan.semanticScore },
                  ].map((s) => (
                    <div key={s.label} className="p-3 rounded-lg bg-[#DDD2BC] border border-[#C7B99E]">
                      <div className="text-[11px] text-[#384D6B]">{s.label}</div>
                      <div className="font-mono text-lg font-semibold text-[#0F2342] tabular-nums mt-0.5">
                        {s.value}%
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {scan.missingHardSkills.length > 0 && (
              <div className="pt-6 border-t border-[#C7B99E] space-y-3">
                <h2 className="text-sm font-hud uppercase tracking-wider text-[#0F2342]">
                  Identified Technical Skill Gaps
                </h2>
                <div className="grid sm:grid-cols-2 gap-3">
                  {scan.missingHardSkills.map((item, idx) => (
                    <div key={idx} className="p-3.5 rounded-lg bg-[#DDD2BC] border border-[#C7B99E]">
                      <div className="text-xs font-semibold text-[#92400E]">{item.skill}</div>
                      <p className="text-xs text-[#384D6B] mt-1">{item.suggestion}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
