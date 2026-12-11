import type { GeminiAnalyticalObjective } from '../types/analytics';

interface ObjectivesAndVariablesViewProps {
  objectives: GeminiAnalyticalObjective[] | null;
  isAnalyzing: boolean;
}

export function ObjectivesAndVariablesView({
  objectives,
  isAnalyzing,
}: ObjectivesAndVariablesViewProps) {
  if (isAnalyzing && !objectives) {
    return (
      <div className="space-y-4">
        {[1, 2].map((n) => (
          <div key={n} className="h-52 bg-white border border-slate-200 rounded-xl animate-pulse" />
        ))}
      </div>
    );
  }

  if (!objectives || objectives.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
        No analytical objectives generated yet.
      </div>
    );
  }

  return (
    <section className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-slate-900">
          Analytical Objectives, Variables &amp; Best-Suited Algorithm per Objective
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Dynamically inferred modeling goals mapped to target variables, predictive features,
          excluded columns, and the single best-suited algorithm with technical justification.
        </p>
      </div>

      <div className="space-y-6">
        {objectives.map((obj, idx) => (
          <article
            key={obj.objectiveId || obj.title}
            className="bg-white border border-slate-200 rounded-xl overflow-hidden"
          >
            {/* Header Row */}
            <div className="px-6 py-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-x-2.5 text-xs text-slate-500">
                  <span className="font-mono font-semibold text-slate-400">
                    Objective {String(idx + 1).padStart(2, '0')}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-medium text-blue-700">{obj.problemType}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Target:{' '}
                    <strong className="font-mono text-slate-800">{obj.targetVariable}</strong>
                  </span>
                </div>
                <h3 className="text-base font-bold text-slate-900">{obj.title}</h3>
              </div>

              <div className="shrink-0 text-left lg:text-right">
                <p className="text-[11px] font-medium text-slate-500">Best-Suited Algorithm</p>
                <p className="text-sm font-bold text-slate-900 mt-0.5">
                  {obj.bestSuitedAlgorithm}
                </p>
              </div>
            </div>

            {/* Justification & Variables */}
            <div className="p-6 space-y-6">
              <div className="space-y-1.5">
                <h4 className="text-xs font-semibold text-slate-700">
                  Selection Justification
                </h4>
                <p className="text-sm text-slate-700 leading-relaxed">
                  {obj.bestAlgorithmJustification}
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-4 border-t border-slate-100">
                {/* Input Variables */}
                <div className="lg:col-span-8 space-y-2.5">
                  <h4 className="text-xs font-semibold text-slate-700">
                    Relevant Input Variables ({obj.relevantInputVariables.length})
                  </h4>
                  <div className="overflow-x-auto border border-slate-200 rounded-lg">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500">
                          <th className="px-3.5 py-2">Variable</th>
                          <th className="px-3.5 py-2">Role</th>
                          <th className="px-3.5 py-2">Rationale</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {obj.relevantInputVariables.map((v) => (
                          <tr key={v.columnName}>
                            <td className="px-3.5 py-2 font-mono font-medium text-slate-900 whitespace-nowrap">
                              {v.columnName}
                            </td>
                            <td className="px-3.5 py-2 text-slate-600 whitespace-nowrap">
                              {v.role}
                            </td>
                            <td className="px-3.5 py-2 text-slate-600">{v.rationale}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Excluded Variables */}
                <div className="lg:col-span-4 space-y-2.5">
                  <h4 className="text-xs font-semibold text-slate-700">
                    Excluded / Caution Variables ({obj.excludedVariables.length})
                  </h4>
                  {obj.excludedVariables.length === 0 ? (
                    <p className="text-xs text-slate-500 py-2">
                      No columns require strict exclusion for this objective.
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg bg-slate-50/50">
                      {obj.excludedVariables.map((ex) => (
                        <div key={ex.columnName} className="px-3.5 py-2.5 text-xs space-y-0.5">
                          <p className="font-mono font-semibold text-slate-800">{ex.columnName}</p>
                          <p className="text-slate-600">{ex.reason}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
