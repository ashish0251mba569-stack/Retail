import { useMemo, useState } from 'react';
import type { GeminiRankedAlgorithm } from '../types/analytics';

interface RankedAlgorithmsViewProps {
  algorithms: GeminiRankedAlgorithm[] | null;
  isAnalyzing: boolean;
}

export function RankedAlgorithmsView({
  algorithms,
  isAnalyzing,
}: RankedAlgorithmsViewProps) {
  const [objectiveFilter, setObjectiveFilter] = useState<string>('ALL');

  const objectives = useMemo(() => {
    if (!algorithms) return [];
    return Array.from(new Set(algorithms.map((a) => a.mappedObjective)));
  }, [algorithms]);

  const filtered = useMemo(() => {
    if (!algorithms) return [];
    const sorted = [...algorithms].sort((a, b) => a.rank - b.rank);
    if (objectiveFilter === 'ALL') return sorted;
    return sorted.filter((a) => a.mappedObjective === objectiveFilter);
  }, [algorithms, objectiveFilter]);

  if (isAnalyzing && !algorithms) {
    return (
      <div className="space-y-3">
        {[1, 2, 3, 4].map((n) => (
          <div key={n} className="h-32 bg-white border border-slate-200 rounded-xl animate-pulse" />
        ))}
      </div>
    );
  }

  if (!algorithms || algorithms.length === 0) {
    return null;
  }

  return (
    <section className="space-y-5">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            Ranked Machine Learning Algorithm Recommendations
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Unrestricted algorithm ranking dynamically matched to sample scale, feature types,
            missingness, and predictive objectives.
          </p>
        </div>

        {objectives.length > 1 && (
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
            <button
              type="button"
              onClick={() => setObjectiveFilter('ALL')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                objectiveFilter === 'ALL'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All ({algorithms.length})
            </button>
            {objectives.map((obj) => (
              <button
                key={obj}
                type="button"
                onClick={() => setObjectiveFilter(obj)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors max-w-[200px] truncate cursor-pointer ${
                  objectiveFilter === obj
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
                title={obj}
              >
                {obj}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
        {filtered.map((alg) => (
          <div key={`${alg.rank}-${alg.algorithmName}`} className="p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
              <div className="flex items-baseline gap-3">
                <span className="text-sm font-mono font-bold tabular-nums text-blue-700">
                  #{String(alg.rank).padStart(2, '0')}
                </span>
                <h3 className="text-base font-bold text-slate-900">{alg.algorithmName}</h3>
              </div>

              <div className="flex flex-wrap items-center gap-x-2.5 text-xs text-slate-500">
                <span className="font-medium text-slate-700">{alg.family}</span>
                <span aria-hidden="true">·</span>
                <span>{alg.mappedObjective}</span>
                <span aria-hidden="true">·</span>
                <span
                  className={`font-semibold ${
                    alg.rank === 1 ? 'text-emerald-700' : 'text-blue-700'
                  }`}
                >
                  {alg.suitabilityLabel}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 text-xs leading-relaxed">
              <div className="lg:col-span-5 space-y-1">
                <p className="font-semibold text-slate-700">Why It Fits This Dataset</p>
                <p className="text-slate-600">{alg.whyItFitsDataset}</p>
              </div>

              <div className="lg:col-span-4 space-y-1">
                <p className="font-semibold text-slate-700">Configuration &amp; Tuning Notes</p>
                <ul className="space-y-1 text-slate-600">
                  {alg.keyHyperparametersOrConfig.map((item) => (
                    <li key={item} className="font-mono text-[11px] text-slate-700">
                      • {item}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="lg:col-span-3 space-y-1">
                <p className="font-semibold text-slate-700">Trade-offs &amp; Caveats</p>
                <p className="text-slate-600">{alg.tradeoffsAndCaveats}</p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
