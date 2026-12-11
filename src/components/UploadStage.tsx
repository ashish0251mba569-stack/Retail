import React, { useState } from 'react';
import { ArrowRight, FileSpreadsheet, Upload } from 'lucide-react';
import { SAMPLE_DATASETS, type SampleDatasetDefinition } from '../data/sampleDatasets';

interface UploadStageProps {
  onFileSelected: (file: File) => void;
  onLoadSample: (sample: SampleDatasetDefinition) => void;
  isParsing: boolean;
  errorMessage: string | null;
}

export function UploadStage({
  onFileSelected,
  onLoadSample,
  isParsing,
  errorMessage,
}: UploadStageProps) {
  const [isDragActive, setIsDragActive] = useState(false);

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) onFileSelected(file);
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragActive) setIsDragActive(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragActive(false);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onFileSelected(file);
      e.target.value = '';
    }
  };

  return (
    <main className="max-w-[1200px] mx-auto px-6 py-12 space-y-14">
      {/* Hero + Upload Split */}
      <section id="upload-dropzone" className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
        <div className="lg:col-span-6 flex flex-col justify-center space-y-5">
          <p className="text-xs font-semibold tracking-wide text-blue-700">
            AI-Powered Data Analytics Advisor
          </p>
          <h1 className="text-3xl sm:text-4xl lg:text-[2.65rem] font-bold tracking-tight text-slate-900 leading-[1.12]">
            Turn any raw dataset into a rigorous machine learning blueprint.
          </h1>
          <p className="text-base text-slate-600 leading-relaxed max-w-xl">
            Upload a CSV or Excel workbook to automatically profile column types, inspect missingness
            and statistical distributions, and receive dynamic Gemini recommendations tailored to
            your exact schema.
          </p>
          <div className="pt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
            <span>CSV, XLSX, and XLS supported</span>
            <span aria-hidden="true">·</span>
            <span>Multi-sheet Excel detection</span>
            <span aria-hidden="true">·</span>
            <span>Unrestricted algorithm ranking</span>
          </div>
        </div>

        <div className="lg:col-span-6 flex">
          <div
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            className={`w-full rounded-xl border-2 border-dashed p-8 flex flex-col items-center justify-center text-center transition-colors ${
              isDragActive
                ? 'border-blue-600 bg-blue-50/50'
                : 'border-slate-300 bg-white hover:border-slate-400'
            }`}
          >
            <div className="w-12 h-12 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-700 mb-4">
              <FileSpreadsheet className="w-6 h-6" aria-hidden="true" />
            </div>

            <h2 className="text-base font-semibold text-slate-900 mb-1.5">
              {isParsing ? 'Parsing and profiling dataset...' : 'Drop your CSV or Excel file here'}
            </h2>
            <p className="text-sm text-slate-500 mb-6 max-w-sm">
              Columns, distributions, and quality issues are computed locally before Gemini generates
              dynamic modeling advice.
            </p>

            <label className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors cursor-pointer whitespace-nowrap">
              <Upload className="w-4 h-4" aria-hidden="true" />
              <span>{isParsing ? 'Processing...' : 'Select Dataset File'}</span>
              <input
                type="file"
                accept=".csv,.tsv,.xlsx,.xls,.ods"
                onChange={handleInputChange}
                disabled={isParsing}
                className="sr-only"
              />
            </label>

            <p className="mt-4 text-xs text-slate-400">
              Accepted formats: .csv, .tsv, .xlsx, .xls
            </p>

            {errorMessage && (
              <div
                role="alert"
                className="mt-5 w-full rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-left text-xs text-red-800"
              >
                <span className="font-semibold">Upload Error: </span>
                {errorMessage}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Sample Datasets Section */}
      <section id="sample-datasets" className="pt-8 border-t border-slate-200 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              Explore with Benchmark Datasets
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Load any sample dataset to observe how schema profiling and Gemini recommendations adapt
              across classification, time-series forecasting, and anomaly detection.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {SAMPLE_DATASETS.map((sample) => (
            <div
              key={sample.id}
              className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-5"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                  <span className="font-medium text-blue-700">{sample.domain}</span>
                  <span className="font-mono tabular-nums">{sample.rowLabel}</span>
                </div>
                <h3 className="text-base font-semibold text-slate-900">{sample.title}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{sample.summary}</p>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                <span className="text-xs font-mono text-slate-500 truncate">{sample.fileName}</span>
                <button
                  type="button"
                  onClick={() => onLoadSample(sample)}
                  disabled={isParsing}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Load &amp; Analyze</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Advisory Pipeline */}
      <section id="capabilities" className="pt-8 border-t border-slate-200 space-y-6">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Advisory Pipeline</h2>
          <p className="text-sm text-slate-600 mt-1">
            Every uploaded dataset passes through four deterministic and AI-synthesized inspection stages.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="space-y-2">
            <p className="text-xs font-mono font-semibold text-slate-400">01</p>
            <h3 className="text-sm font-semibold text-slate-900">Structural &amp; Type Profiling</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Automatically infers continuous, discrete, categorical, datetime, boolean, text, and
              identifier columns alongside quartiles, skewness, and correlations.
            </p>
          </div>
          <div className="space-y-2">
            <p className="text-xs font-mono font-semibold text-slate-400">02</p>
            <h3 className="text-sm font-semibold text-slate-900">Quality &amp; Preprocessing Audit</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Flags missingness, duplicates, constant columns, IQR outliers, formatted numeric strings,
              and class imbalance with concrete remediation steps.
            </p>
          </div>
          <div className="space-y-2">
            <p className="text-xs font-mono font-semibold text-slate-400">03</p>
            <h3 className="text-sm font-semibold text-slate-900">Objective &amp; Variable Mapping</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Identifies supervised targets, unsupervised opportunities, predictive inputs, and leakage
              risks—plus the single best algorithm per objective.
            </p>
          </div>
          <div className="space-y-2">
            <p className="text-xs font-mono font-semibold text-slate-400">04</p>
            <h3 className="text-sm font-semibold text-slate-900">Ranked ML &amp; Business Brief</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Ranks unrestricted ML algorithms and statistical tests dynamically via Gemini, paired
              with business applications, outcomes, and limitations.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
