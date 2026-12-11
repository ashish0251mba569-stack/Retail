import { Download, Upload } from 'lucide-react';

export type WorkspaceSection =
  | 'overview'
  | 'profiling'
  | 'quality'
  | 'advisor'
  | 'business';

interface TopBarProps {
  hasDataset: boolean;
  hasAnalysis: boolean;
  activeSection: WorkspaceSection;
  onSelectSection: (section: WorkspaceSection) => void;
  onTriggerUpload: () => void;
  onExportReport: () => void;
  onResetHome: () => void;
}

const DATASET_NAV_ITEMS: { id: WorkspaceSection; label: string }[] = [
  { id: 'overview', label: 'Preview' },
  { id: 'profiling', label: 'Column Profile' },
  { id: 'quality', label: 'Quality Audit' },
  { id: 'advisor', label: 'ML Advisor' },
  { id: 'business', label: 'Business Impact' },
];

export function TopBar({
  hasDataset,
  hasAnalysis,
  activeSection,
  onSelectSection,
  onTriggerUpload,
  onExportReport,
  onResetHome,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200">
      <div className="max-w-[1400px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={onResetHome}
          className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer hover:text-blue-700 transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-600"
        >
          StrataML
        </button>

        {/* Zone 2: Concise single-line navigation links */}
        {hasDataset ? (
          <nav
            aria-label="Workspace sections"
            className="hidden md:flex items-center gap-6 text-sm font-medium"
          >
            {DATASET_NAV_ITEMS.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectSection(item.id)}
                  className={`py-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors border-b-2 ${
                    isActive
                      ? 'text-slate-900 border-blue-600 font-semibold'
                      : 'text-slate-500 border-transparent hover:text-slate-900 hover:border-slate-300'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>
        ) : (
          <nav
            aria-label="Overview navigation"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-500"
          >
            <a
              href="#upload-dropzone"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Upload Dataset
            </a>
            <a
              href="#sample-datasets"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Sample Datasets
            </a>
            <a
              href="#capabilities"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Advisory Pipeline
            </a>
          </nav>
        )}

        {/* Zone 3: Single primary action button */}
        <div className="flex items-center shrink-0">
          {hasDataset && hasAnalysis ? (
            <button
              type="button"
              onClick={onExportReport}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Export Report</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onTriggerUpload}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
            >
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Upload Dataset</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
