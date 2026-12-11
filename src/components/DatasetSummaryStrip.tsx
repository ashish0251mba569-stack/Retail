import { RefreshCw, Upload } from 'lucide-react';
import type { DatasetProfile } from '../types/analytics';

interface DatasetSummaryStripProps {
  profile: DatasetProfile;
  inferredDomain?: string;
  readinessAssessment?: string;
  selectedSheet: string;
  onSelectSheet: (sheetName: string) => void;
  onTriggerUpload: () => void;
  onRerunAnalysis: () => void;
  isAnalyzing: boolean;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function DatasetSummaryStrip({
  profile,
  inferredDomain,
  readinessAssessment,
  selectedSheet,
  onSelectSheet,
  onTriggerUpload,
  onRerunAnalysis,
  isAnalyzing,
}: DatasetSummaryStripProps) {
  return (
    <div className="bg-white border-b border-slate-200">
      <div className="max-w-[1400px] mx-auto px-6 py-5 space-y-5">
        {/* Top Row: File metadata & workspace actions */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500">
              <span className="font-semibold text-slate-700">{profile.fileFormat}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{formatBytes(profile.fileSizeBytes)}</span>
              {inferredDomain && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-medium text-blue-700">{inferredDomain}</span>
                </>
              )}
              {readinessAssessment && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    Readiness:{' '}
                    <strong
                      className={
                        readinessAssessment === 'High'
                          ? 'text-emerald-700'
                          : readinessAssessment === 'Moderate'
                            ? 'text-amber-700'
                            : 'text-red-700'
                      }
                    >
                      {readinessAssessment}
                    </strong>
                  </span>
                </>
              )}
            </div>
            <h1 className="text-xl font-bold text-slate-900 truncate">{profile.fileName}</h1>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {profile.availableSheets.length > 1 && (
              <label className="inline-flex items-center gap-2 text-xs text-slate-600">
                <span className="font-medium">Sheet:</span>
                <select
                  value={selectedSheet}
                  onChange={(e) => onSelectSheet(e.target.value)}
                  disabled={isAnalyzing}
                  className="px-2.5 py-1.5 text-xs font-medium text-slate-900 bg-slate-50 border border-slate-300 rounded-md focus-visible:outline-2 focus-visible:outline-blue-600"
                >
                  {profile.availableSheets.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <button
              type="button"
              onClick={onTriggerUpload}
              disabled={isAnalyzing}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Replace File</span>
            </button>

            <button
              type="button"
              onClick={onRerunAnalysis}
              disabled={isAnalyzing}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isAnalyzing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>{isAnalyzing ? 'Analyzing with Gemini...' : 'Refresh Gemini Advice'}</span>
            </button>
          </div>
        </div>

        {/* 5-Column Quantitative Metrics Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 border border-slate-200 rounded-lg divide-y sm:divide-y-0 sm:divide-x divide-slate-200 bg-slate-50/50">
          <div className="px-4 py-3">
            <p className="text-xs text-slate-500">Observations</p>
            <p className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-0.5">
              {profile.rowCount.toLocaleString()}
            </p>
          </div>
          <div className="px-4 py-3">
            <p className="text-xs text-slate-500">Features / Columns</p>
            <p className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-0.5">
              {profile.columnCount.toLocaleString()}
            </p>
          </div>
          <div className="px-4 py-3">
            <p className="text-xs text-slate-500">Data Completeness</p>
            <p className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-0.5">
              {profile.completenessPct.toFixed(1)}%
            </p>
          </div>
          <div className="px-4 py-3">
            <p className="text-xs text-slate-500">Duplicate Rows</p>
            <p className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-0.5">
              {profile.duplicateRowCount.toLocaleString()}{' '}
              <span className="text-xs font-normal text-slate-500">
                ({profile.duplicateRowPct}%)
              </span>
            </p>
          </div>
          <div className="px-4 py-3 col-span-2 sm:col-span-1">
            <p className="text-xs text-slate-500">Schema Mix (Num / Cat / Date)</p>
            <p className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-0.5">
              {profile.typeBreakdown.numeric} / {profile.typeBreakdown.categorical} /{' '}
              {profile.typeBreakdown.datetime}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
