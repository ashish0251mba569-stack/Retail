import type { GeminiAdvisorResponse } from '../types/analytics';

interface StatisticalAndBusinessViewProps {
  statisticalTechniques: GeminiAdvisorResponse['statisticalAndAnalyticalTechniques'] | null;
  businessImpact: GeminiAdvisorResponse['businessImpactAndLimitations'] | null;
  isAnalyzing: boolean;
}

export function StatisticalAndBusinessView({
  statisticalTechniques,
  businessImpact,
  isAnalyzing,
}: StatisticalAndBusinessViewProps) {
  if (isAnalyzing && !statisticalTechniques) {
    return (
      <div className="space-y-4">
        {[1, 2].map((n) => (
          <div key={n} className="h-44 bg-white border border-slate-200 rounded-xl animate-pulse" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-10">
      {/* Statistical & Analytical Techniques */}
      {statisticalTechniques && statisticalTechniques.length > 0 && (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h2 className="text-base font-bold text-slate-900">
              Recommended Statistical &amp; Analytical Techniques
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Inferential tests, collinearity checks, decomposition, and diagnostic methods tailored
              to your columns.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500">
                  <th className="px-6 py-2.5 w-60">Technique</th>
                  <th className="px-4 py-2.5 w-48">Category</th>
                  <th className="px-4 py-2.5 w-56">Applicable Columns</th>
                  <th className="px-6 py-2.5">Analytical Purpose &amp; Insight</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {statisticalTechniques.map((tech) => (
                  <tr key={tech.techniqueName} className="align-top hover:bg-slate-50/70">
                    <td className="px-6 py-3.5 font-semibold text-slate-900">
                      {tech.techniqueName}
                    </td>
                    <td className="px-4 py-3.5 text-blue-700 font-medium">{tech.category}</td>
                    <td className="px-4 py-3.5 font-mono text-[11px] text-slate-600">
                      {tech.applicableColumns.join(', ')}
                    </td>
                    <td className="px-6 py-3.5 text-slate-600 leading-relaxed">
                      {tech.purposeAndInsight}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Business Applications, Expected Outcomes, and Limitations */}
      {businessImpact && (
        <div className="space-y-8">
          {/* Business Applications */}
          <section className="space-y-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Potential Business Applications
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Operational decisions and workflows enabled by deploying these models.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {businessImpact.businessApplications.map((app) => (
                <div
                  key={app.useCaseTitle}
                  className="bg-white border border-slate-200 rounded-xl p-5 space-y-2.5"
                >
                  <div className="text-xs font-medium text-blue-700">
                    {app.departmentOrStakeholder}
                  </div>
                  <h3 className="text-sm font-bold text-slate-900">{app.useCaseTitle}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    <span className="font-semibold text-slate-800">Decision Supported: </span>
                    {app.decisionSupported}
                  </p>
                  <p className="text-xs text-slate-600 leading-relaxed pt-2 border-t border-slate-100">
                    <span className="font-semibold text-slate-800">Action: </span>
                    {app.implementationAction}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* Expected Outcomes & Limitations Split */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200">
                <h2 className="text-base font-bold text-slate-900">Expected Outcomes</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Measurable value mechanisms and realistic performance expectations.
                </p>
              </div>
              <div className="divide-y divide-slate-100">
                {businessImpact.expectedOutcomes.map((out) => (
                  <div key={out.outcomeMetric} className="px-5 py-4 space-y-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="text-sm font-semibold text-slate-900">
                        {out.outcomeMetric}
                      </h3>
                      <span className="text-[11px] font-medium text-emerald-700 shrink-0">
                        {out.baselineOrMechanism}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {out.realisticExpectation}
                    </p>
                  </div>
                ))}
              </div>
            </section>

            <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200">
                <h2 className="text-base font-bold text-slate-900">
                  Limitations, Biases &amp; Risks
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Methodological constraints and safeguards required before production use.
                </p>
              </div>
              <div className="divide-y divide-slate-100">
                {businessImpact.limitationsAndRisks.map((lim) => (
                  <div key={lim.limitationTitle} className="px-5 py-4 space-y-1.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="text-sm font-semibold text-slate-900">
                        {lim.limitationTitle}
                      </h3>
                      <span className="text-[11px] font-medium text-amber-700 shrink-0">
                        {lim.category}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">{lim.description}</p>
                    <p className="text-xs text-slate-700 pt-1">
                      <span className="font-semibold">Mitigation: </span>
                      {lim.mitigation}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
