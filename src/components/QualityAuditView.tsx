import { useMemo, useState } from 'react';
import { AlertCircle, AlertTriangle, Info } from 'lucide-react';
import type {
  GeminiAdvisorResponse,
  QualityIssue,
} from '../types/analytics';

interface QualityAuditViewProps {
  deterministicIssues: QualityIssue[];
  geminiQuality: GeminiAdvisorResponse['dataQualityAndPreprocessing'] | null;
  isAnalyzing: boolean;
}

export function QualityAuditView({
  deterministicIssues,
  geminiQuality,
  isAnalyzing,
}: QualityAuditViewProps) {
  const [severityFilter, setSeverityFilter] = useState<'all' | 'critical' | 'warning' | 'info'>('all');

  const counts = useMemo(() => {
    return {
      critical: deterministicIssues.filter((i) => i.severity === 'critical').length,
      warning: deterministicIssues.filter((i) => i.severity === 'warning').length,
      info: deterministicIssues.filter((i) => i.severity === 'info').length,
    };
  }, [deterministicIssues]);

  const filteredIssues = useMemo(() => {
    if (severityFilter === 'all') return deterministicIssues;
    return deterministicIssues.filter((i) => i.severity === severityFilter);
  }, [deterministicIssues, severityFilter]);

  return (
    <div className="space-y-8">
      {/* Deterministic Data Quality Diagnostics */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Automated Data Quality &amp; Anomaly Diagnostics
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Rule-based audit of missingness, duplicates, constant features, outliers, and
              formatting anomalies.
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
            {[
              { id: 'all' as const, label: `All (${deterministicIssues.length})` },
              { id: 'critical' as const, label: `Critical (${counts.critical})` },
              { id: 'warning' as const, label: `Warning (${counts.warning})` },
              { id: 'info' as const, label: `Info (${counts.info})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSeverityFilter(tab.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  severityFilter === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {filteredIssues.length === 0 ? (
          <div className="px-5 py-10 text-center text-sm text-slate-500">
            No {severityFilter === 'all' ? '' : severityFilter} quality issues detected in this
            dataset.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredIssues.map((issue) => (
              <div key={issue.id} className="px-5 py-4 flex flex-col md:flex-row md:items-start justify-between gap-4">
                <div className="space-y-1 max-w-2xl">
                  <div className="flex flex-wrap items-center gap-x-2 text-xs">
                    {issue.severity === 'critical' && (
                      <span className="inline-flex items-center gap-1 font-semibold text-red-700">
                        <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
                        Critical
                      </span>
                    )}
                    {issue.severity === 'warning' && (
                      <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                        <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                        Warning
                      </span>
                    )}
                    {issue.severity === 'info' && (
                      <span className="inline-flex items-center gap-1 font-semibold text-blue-700">
                        <Info className="w-3.5 h-3.5" aria-hidden="true" />
                        Advisory
                      </span>
                    )}
                    <span aria-hidden="true" className="text-slate-300">·</span>
                    <span className="font-medium text-slate-700">{issue.category}</span>
                    <span aria-hidden="true" className="text-slate-300">·</span>
                    <span className="font-mono text-slate-600">{issue.column}</span>
                  </div>
                  <h3 className="text-sm font-semibold text-slate-900">{issue.title}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{issue.detail}</p>
                </div>

                <div className="md:w-80 shrink-0 text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2.5">
                  <span className="font-semibold text-slate-900">Recommended Fix: </span>
                  {issue.recommendation}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Gemini Preprocessing Pipeline */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">
            AI-Recommended Preprocessing Pipeline
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Ordered data preparation workflow tailored by Gemini to your dataset's missingness,
            scales, and candidate algorithms.
          </p>
        </div>

        {isAnalyzing && !geminiQuality ? (
          <div className="p-5 space-y-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-16 bg-slate-100 rounded-lg animate-pulse" />
            ))}
          </div>
        ) : geminiQuality ? (
          <div className="divide-y divide-slate-100">
            {geminiQuality.preprocessingPipeline.map((step) => (
              <div key={step.stepOrder} className="px-5 py-4 grid grid-cols-1 md:grid-cols-12 gap-4">
                <div className="md:col-span-3 flex items-start gap-3">
                  <span className="font-mono tabular-nums text-xs font-semibold text-slate-400 pt-0.5">
                    {String(step.stepOrder).padStart(2, '0')}
                  </span>
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">{step.stageName}</h3>
                    <p className="text-xs font-mono text-slate-500 mt-0.5 break-words">
                      {step.targetColumns.join(', ')}
                    </p>
                  </div>
                </div>

                <div className="md:col-span-4 text-xs font-medium text-blue-800">
                  {step.technique}
                </div>

                <div className="md:col-span-5 text-xs text-slate-600 leading-relaxed">
                  {step.rationale}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="px-5 py-8 text-sm text-slate-500">
            Run Gemini analysis to generate a custom preprocessing pipeline.
          </div>
        )}
      </section>
    </div>
  );
}
