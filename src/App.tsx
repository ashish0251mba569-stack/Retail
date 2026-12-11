/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useRef, useState } from 'react';
import {
  AlertCircle,
  BarChart3,
  Briefcase,
  Cpu,
  Download,
  FileText,
  Layers,
  ShieldAlert,
  Sparkles,
  Table2,
} from 'lucide-react';
import { TopBar, type WorkspaceSection } from './components/TopBar';
import { UploadStage } from './components/UploadStage';
import { DatasetSummaryStrip } from './components/DatasetSummaryStrip';
import { DataPreviewTable } from './components/DataPreviewTable';
import { ColumnProfilerView } from './components/ColumnProfilerView';
import { QualityAuditView } from './components/QualityAuditView';
import { ObjectivesAndVariablesView } from './components/ObjectivesAndVariablesView';
import { RankedAlgorithmsView } from './components/RankedAlgorithmsView';
import { StatisticalAndBusinessView } from './components/StatisticalAndBusinessView';
import type { SampleDatasetDefinition } from './data/sampleDatasets';
import { analyzeDatasetWithGemini } from './services/advisorApi';
import type {
  DatasetProfile,
  GeminiAdvisorResponse,
  ParsedWorkbook,
} from './types/analytics';
import {
  buildDatasetProfile,
  parseCsvText,
  parseDatasetFile,
} from './utils/datasetProfiler';
import { buildMarkdownReport, triggerFileDownload } from './utils/reportExport';

interface WorkbookStore {
  fileName: string;
  fileFormat: 'CSV' | 'Excel';
  fileSizeBytes: number;
  sheetNames: string[];
  sheetsData: Record<string, { headers: string[]; rows: Record<string, string>[] }>;
}

const SIDEBAR_ITEMS: {
  id: WorkspaceSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'overview', label: '01. Overview & Preview', icon: Table2 },
  { id: 'profiling', label: '02. Column Profiling', icon: BarChart3 },
  { id: 'quality', label: '03. Quality & Prep', icon: ShieldAlert },
  { id: 'advisor', label: '04. Objectives & ML Rank', icon: Cpu },
  { id: 'business', label: '05. Stats & Business', icon: Briefcase },
];

export default function App() {
  const hiddenFileInputRef = useRef<HTMLInputElement>(null);

  const [workbookStore, setWorkbookStore] = useState<WorkbookStore | null>(null);
  const [parsedDataset, setParsedDataset] = useState<ParsedWorkbook | null>(null);
  const [activeSection, setActiveSection] = useState<WorkspaceSection>('overview');

  const [isParsing, setIsParsing] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);

  const [analysis, setAnalysis] = useState<GeminiAdvisorResponse | null>(null);
  const [modelUsed, setModelUsed] = useState<string>('gemini-4-hydrogen');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);

  const [targetOverride, setTargetOverride] = useState<string>('AUTO');
  const [businessContext, setBusinessContext] = useState<string>('');

  const runGeminiAnalysis = useCallback(
    async (
      profileToAnalyze: DatasetProfile,
      targetCol: string,
      contextText: string
    ) => {
      setIsAnalyzing(true);
      setAnalysisError(null);
      try {
        const res = await analyzeDatasetWithGemini({
          profile: profileToAnalyze,
          targetColumnOverride: targetCol,
          businessContext: contextText,
        });
        setAnalysis(res.analysis);
        setModelUsed(res.modelUsed);
      } catch (err: unknown) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Unable to retrieve dynamic recommendations from Gemini.';
        setAnalysisError(msg);
      } finally {
        setIsAnalyzing(false);
      }
    },
    []
  );

  const handleFileUpload = useCallback(
    async (file: File) => {
      setIsParsing(true);
      setParseError(null);
      setAnalysisError(null);
      try {
        const { workbookMeta, initialParsed } = await parseDatasetFile(file);
        setWorkbookStore(workbookMeta);
        setParsedDataset(initialParsed);
        setAnalysis(null);
        setTargetOverride('AUTO');
        setBusinessContext('');
        setActiveSection('overview');
        setIsParsing(false);
        void runGeminiAnalysis(initialParsed.profile, 'AUTO', '');
      } catch (err: unknown) {
        const msg =
          err instanceof Error ? err.message : 'Failed to parse the uploaded dataset.';
        setParseError(msg);
        setIsParsing(false);
      }
    },
    [runGeminiAnalysis]
  );

  const handleLoadSample = useCallback(
    (sample: SampleDatasetDefinition) => {
      setIsParsing(true);
      setParseError(null);
      setAnalysisError(null);
      try {
        const sizeBytes = new Blob([sample.csvContent]).size;
        const { workbookMeta, initialParsed } = parseCsvText(
          sample.fileName,
          sizeBytes,
          sample.csvContent
        );
        setWorkbookStore(workbookMeta);
        setParsedDataset(initialParsed);
        setAnalysis(null);
        setTargetOverride('AUTO');
        setBusinessContext('');
        setActiveSection('overview');
        setIsParsing(false);
        void runGeminiAnalysis(initialParsed.profile, 'AUTO', '');
      } catch (err: unknown) {
        const msg =
          err instanceof Error ? err.message : 'Failed to load sample dataset.';
        setParseError(msg);
        setIsParsing(false);
      }
    },
    [runGeminiAnalysis]
  );

  const handleSelectSheet = useCallback(
    (sheetName: string) => {
      if (!workbookStore) return;
      const sheet = workbookStore.sheetsData[sheetName];
      if (!sheet || sheet.headers.length === 0 || sheet.rows.length === 0) {
        setAnalysisError(`Sheet "${sheetName}" contains no valid tabular data.`);
        return;
      }

      const profile = buildDatasetProfile(
        workbookStore.fileName,
        workbookStore.fileFormat,
        workbookStore.fileSizeBytes,
        sheet.headers,
        sheet.rows,
        sheetName,
        workbookStore.sheetNames
      );

      setParsedDataset({
        fileName: workbookStore.fileName,
        fileFormat: workbookStore.fileFormat,
        fileSizeBytes: workbookStore.fileSizeBytes,
        sheetNames: workbookStore.sheetNames,
        selectedSheet: sheetName,
        headers: sheet.headers,
        rows: sheet.rows,
        profile,
      });
      setAnalysis(null);
      setTargetOverride('AUTO');
      void runGeminiAnalysis(profile, 'AUTO', businessContext);
    },
    [workbookStore, businessContext, runGeminiAnalysis]
  );

  const handleTriggerUpload = () => {
    hiddenFileInputRef.current?.click();
  };

  const handleHiddenInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void handleFileUpload(file);
      e.target.value = '';
    }
  };

  const handleExportMarkdown = () => {
    if (!parsedDataset || !analysis) return;
    const md = buildMarkdownReport(parsedDataset.profile, analysis, modelUsed);
    const baseName = parsedDataset.fileName.replace(/\.[^.]+$/, '');
    triggerFileDownload(`${baseName}_analytics_advisory.md`, md, 'text/markdown;charset=utf-8');
  };

  const handleExportJson = () => {
    if (!parsedDataset || !analysis) return;
    const payload = JSON.stringify(
      {
        datasetProfile: {
          ...parsedDataset.profile,
          sampleRows: parsedDataset.profile.sampleRows.slice(0, 5),
        },
        geminiAdvisory: analysis,
        modelUsed,
      },
      null,
      2
    );
    const baseName = parsedDataset.fileName.replace(/\.[^.]+$/, '');
    triggerFileDownload(`${baseName}_analytics_advisory.json`, payload, 'application/json');
  };

  const handleResetHome = () => {
    setWorkbookStore(null);
    setParsedDataset(null);
    setAnalysis(null);
    setParseError(null);
    setAnalysisError(null);
    setTargetOverride('AUTO');
    setBusinessContext('');
  };

  const handleCustomFocusSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!parsedDataset) return;
    void runGeminiAnalysis(parsedDataset.profile, targetOverride, businessContext);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <input
        ref={hiddenFileInputRef}
        type="file"
        accept=".csv,.tsv,.xlsx,.xls,.ods"
        onChange={handleHiddenInputChange}
        className="sr-only"
        aria-label="Upload dataset file"
      />

      <TopBar
        hasDataset={Boolean(parsedDataset)}
        hasAnalysis={Boolean(analysis)}
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        onTriggerUpload={handleTriggerUpload}
        onExportReport={handleExportMarkdown}
        onResetHome={handleResetHome}
      />

      {!parsedDataset ? (
        <UploadStage
          onFileSelected={(file) => void handleFileUpload(file)}
          onLoadSample={handleLoadSample}
          isParsing={isParsing}
          errorMessage={parseError}
        />
      ) : (
        <div className="flex-1 flex flex-col">
          <DatasetSummaryStrip
            profile={parsedDataset.profile}
            inferredDomain={analysis?.datasetOverview.inferredDomain}
            readinessAssessment={analysis?.datasetOverview.readinessAssessment}
            selectedSheet={parsedDataset.selectedSheet}
            onSelectSheet={handleSelectSheet}
            onTriggerUpload={handleTriggerUpload}
            onRerunAnalysis={() =>
              void runGeminiAnalysis(parsedDataset.profile, targetOverride, businessContext)
            }
            isAnalyzing={isAnalyzing}
          />

          <div className="flex-1 max-w-[1400px] w-full mx-auto px-6 py-7 flex flex-col lg:flex-row gap-8">
            {/* Workspace Sidebar (256px on desktop) */}
            <aside className="lg:w-64 shrink-0 space-y-6">
              <nav aria-label="Analysis sections" className="space-y-1">
                {SIDEBAR_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = activeSection === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveSection(item.id)}
                      className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer text-left ${
                        active
                          ? 'bg-slate-900 text-white font-semibold'
                          : 'text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </nav>

              {/* Analytical Focus Steering Form */}
              <form
                onSubmit={handleCustomFocusSubmit}
                className="bg-white border border-slate-200 rounded-xl p-4 space-y-3.5"
              >
                <div className="space-y-0.5">
                  <h2 className="text-xs font-bold text-slate-900">Analytical Focus</h2>
                  <p className="text-[11px] text-slate-500">
                    Steer Gemini toward a specific target column or business question.
                  </p>
                </div>

                <label className="block space-y-1">
                  <span className="text-[11px] font-medium text-slate-700">
                    Target Variable Override
                  </span>
                  <select
                    value={targetOverride}
                    onChange={(e) => setTargetOverride(e.target.value)}
                    disabled={isAnalyzing}
                    className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md text-slate-900 focus:bg-white focus:outline-2 focus:outline-blue-600"
                  >
                    <option value="AUTO">Auto-Detect Objectives</option>
                    {parsedDataset.profile.columns
                      .filter((c) => c.semanticType !== 'Empty')
                      .map((col) => (
                        <option key={col.name} value={col.name}>
                          {col.name} ({col.semanticType})
                        </option>
                      ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] font-medium text-slate-700">
                    Business Context (Optional)
                  </span>
                  <textarea
                    rows={3}
                    value={businessContext}
                    onChange={(e) => setBusinessContext(e.target.value)}
                    disabled={isAnalyzing}
                    placeholder="e.g., Prioritize interpretable models to explain churn drivers to account managers."
                    className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-2 focus:outline-blue-600 resize-none"
                  />
                </label>

                <button
                  type="submit"
                  disabled={isAnalyzing}
                  className="w-full px-3 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
                >
                  {isAnalyzing ? 'Running Gemini Analysis...' : 'Apply & Re-analyze'}
                </button>
              </form>

              {/* Export Controls */}
              {analysis && (
                <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2.5">
                  <h2 className="text-xs font-bold text-slate-900">Export Advisory Brief</h2>
                  <div className="flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={handleExportMarkdown}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Download Markdown (.md)</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleExportJson}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Download JSON (.json)</span>
                    </button>
                  </div>
                </div>
              )}
            </aside>

            {/* Main Viewport */}
            <main className="flex-1 min-w-0 space-y-7">
              {/* Error Banner if Gemini API fails */}
              {analysisError && (
                <div
                  role="alert"
                  className="bg-red-50 border border-red-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-3 text-xs text-red-900">
                    <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
                    <div className="space-y-0.5">
                      <p className="font-semibold">Gemini API Analysis Error</p>
                      <p className="text-red-800">{analysisError}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      void runGeminiAnalysis(
                        parsedDataset.profile,
                        targetOverride,
                        businessContext
                      )
                    }
                    className="px-3.5 py-1.5 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 rounded-md whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Retry Analysis
                  </button>
                </div>
              )}

              {/* Gemini Loading Banner */}
              {isAnalyzing && (
                <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <Sparkles className="w-5 h-5 text-blue-600 animate-spin" aria-hidden="true" />
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        Generating dynamic ML &amp; statistical recommendations with Gemini...
                      </p>
                      <p className="text-xs text-slate-500">
                        Evaluating {parsedDataset.profile.columnCount} columns, missingness
                        patterns, distributions, and pairwise correlations.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Section 01: Overview & Preview */}
              {activeSection === 'overview' && (
                <div className="space-y-7">
                  {analysis && (
                    <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
                      <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 pb-4 border-b border-slate-100">
                        <div>
                          <p className="text-xs font-medium text-blue-700">
                            {analysis.datasetOverview.inferredDomain}
                          </p>
                          <h2 className="text-lg font-bold text-slate-900 mt-0.5">
                            Executive Dataset Assessment
                          </h2>
                        </div>
                        <p className="text-xs text-slate-500">
                          Readiness:{' '}
                          <strong className="text-slate-900">
                            {analysis.datasetOverview.readinessAssessment}
                          </strong>
                        </p>
                      </div>

                      <p className="text-sm text-slate-700 leading-relaxed">
                        {analysis.datasetOverview.structuralSummary}
                      </p>

                      {/* Quick Highlights Row */}
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-3 border-t border-slate-100">
                        <div className="space-y-1">
                          <p className="text-xs text-slate-500">Primary Analytical Objective</p>
                          <p className="text-sm font-semibold text-slate-900">
                            {analysis.analyticalObjectives[0]?.title ?? '—'}
                          </p>
                          <p className="text-xs text-slate-600">
                            Target:{' '}
                            <span className="font-mono">
                              {analysis.analyticalObjectives[0]?.targetVariable ?? '—'}
                            </span>
                          </p>
                        </div>

                        <div className="space-y-1">
                          <p className="text-xs text-slate-500">Top Ranked Algorithm (#1)</p>
                          <p className="text-sm font-semibold text-slate-900">
                            {analysis.rankedAlgorithms[0]?.algorithmName ?? '—'}
                          </p>
                          <p className="text-xs text-slate-600">
                            {analysis.rankedAlgorithms[0]?.family ?? ''}
                          </p>
                        </div>

                        <div className="space-y-1">
                          <p className="text-xs text-slate-500">Detected Quality Signals</p>
                          <p className="text-sm font-semibold font-mono tabular-nums text-slate-900">
                            {parsedDataset.profile.qualityIssues.length} diagnostic flags
                          </p>
                          <button
                            type="button"
                            onClick={() => setActiveSection('advisor')}
                            className="text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
                          >
                            Open Full ML &amp; Algorithm Advisor &rarr;
                          </button>
                        </div>
                      </div>
                    </section>
                  )}

                  {/* Quick Type Composition Strip */}
                  <section className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4 text-xs">
                    <div className="flex items-center gap-2 font-semibold text-slate-800">
                      <Layers className="w-4 h-4 text-slate-500" aria-hidden="true" />
                      <span>Detected Column Types</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 font-mono tabular-nums text-slate-600">
                      <span>Numeric: {parsedDataset.profile.typeBreakdown.numeric}</span>
                      <span>Categorical: {parsedDataset.profile.typeBreakdown.categorical}</span>
                      <span>Datetime: {parsedDataset.profile.typeBreakdown.datetime}</span>
                      <span>Boolean: {parsedDataset.profile.typeBreakdown.boolean}</span>
                      <span>Identifier: {parsedDataset.profile.typeBreakdown.identifier}</span>
                      <span>Text: {parsedDataset.profile.typeBreakdown.text}</span>
                    </div>
                  </section>

                  <DataPreviewTable
                    headers={parsedDataset.headers}
                    rows={parsedDataset.rows}
                    columns={parsedDataset.profile.columns}
                  />
                </div>
              )}

              {/* Section 02: Column Profiling */}
              {activeSection === 'profiling' && (
                <ColumnProfilerView
                  columns={parsedDataset.profile.columns}
                  topCorrelations={parsedDataset.profile.topCorrelations}
                />
              )}

              {/* Section 03: Quality Audit & Preprocessing */}
              {activeSection === 'quality' && (
                <QualityAuditView
                  deterministicIssues={parsedDataset.profile.qualityIssues}
                  geminiQuality={analysis?.dataQualityAndPreprocessing ?? null}
                  isAnalyzing={isAnalyzing}
                />
              )}

              {/* Section 04: Objectives, Target/Inputs & Ranked ML Algorithms */}
              {activeSection === 'advisor' && (
                <div className="space-y-10">
                  <ObjectivesAndVariablesView
                    objectives={analysis?.analyticalObjectives ?? null}
                    isAnalyzing={isAnalyzing}
                  />
                  <RankedAlgorithmsView
                    algorithms={analysis?.rankedAlgorithms ?? null}
                    isAnalyzing={isAnalyzing}
                  />
                </div>
              )}

              {/* Section 05: Statistical Techniques & Business Impact */}
              {activeSection === 'business' && (
                <StatisticalAndBusinessView
                  statisticalTechniques={
                    analysis?.statisticalAndAnalyticalTechniques ?? null
                  }
                  businessImpact={analysis?.businessImpactAndLimitations ?? null}
                  isAnalyzing={isAnalyzing}
                />
              )}
            </main>
          </div>
        </div>
      )}
    </div>
  );
}
