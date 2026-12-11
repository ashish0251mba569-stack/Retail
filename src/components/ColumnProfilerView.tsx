import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import type { ColumnProfile, CorrelationPair } from '../types/analytics';

interface ColumnProfilerViewProps {
  columns: ColumnProfile[];
  topCorrelations: CorrelationPair[];
}

function formatNum(n: number): string {
  if (!Number.isFinite(n)) return '—';
  if (Math.abs(n) >= 10000) return n.toLocaleString('en-US', { maximumFractionDigits: 1 });
  if (Number.isInteger(n)) return n.toLocaleString('en-US');
  return n.toLocaleString('en-US', { maximumFractionDigits: 2 });
}

export function ColumnProfilerView({ columns, topCorrelations }: ColumnProfilerViewProps) {
  const [selectedColName, setSelectedColName] = useState<string>(columns[0]?.name ?? '');
  const [typeFilter, setTypeFilter] = useState<string>('ALL');
  const [searchTerm, setSearchTerm] = useState('');

  const filteredColumns = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return columns.filter((c) => {
      const matchesSearch = !q || c.name.toLowerCase().includes(q);
      const matchesType =
        typeFilter === 'ALL' ||
        (typeFilter === 'Numeric' && c.semanticType.startsWith('Numeric')) ||
        (typeFilter === 'Categorical' &&
          (c.semanticType.startsWith('Categorical') || c.semanticType === 'Boolean')) ||
        (typeFilter === 'Datetime' && c.semanticType === 'Datetime') ||
        (typeFilter === 'Issues' &&
          (c.missingPct > 0 ||
            c.isConstant ||
            c.hasStringEncodedNumeric ||
            c.hasWhitespaceOrCaseNoise));
      return matchesSearch && matchesType;
    });
  }, [columns, searchTerm, typeFilter]);

  const activeColumn = useMemo(() => {
    return (
      columns.find((c) => c.name === selectedColName) ??
      filteredColumns[0] ??
      columns[0]
    );
  }, [columns, filteredColumns, selectedColName]);

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Schema & Column Table */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Column Schema &amp; Type Inference
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Select any column to inspect statistical moments, frequency distribution, and
                  formatting flags.
                </p>
              </div>
              <div className="relative">
                <Search
                  className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Find column..."
                  aria-label="Find column"
                  className="pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-2 focus:outline-blue-600 w-44"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
              {[
                { id: 'ALL', label: `All (${columns.length})` },
                { id: 'Numeric', label: 'Numeric' },
                { id: 'Categorical', label: 'Categorical / Bool' },
                { id: 'Datetime', label: 'Datetime' },
                { id: 'Issues', label: 'With Flags' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setTypeFilter(tab.id)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    typeFilter === tab.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500">
                  <th className="px-4 py-2.5">Column Name</th>
                  <th className="px-3 py-2.5">Inferred Type</th>
                  <th className="px-3 py-2.5 text-right">Missing</th>
                  <th className="px-3 py-2.5 text-right">Unique</th>
                  <th className="px-4 py-2.5">Quick Range / Top</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredColumns.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                      No columns match the current filter.
                    </td>
                  </tr>
                ) : (
                  filteredColumns.map((col) => {
                    const isSelected = activeColumn?.name === col.name;
                    const quickSummary = col.numericStats
                      ? `${formatNum(col.numericStats.min)} to ${formatNum(col.numericStats.max)}`
                      : col.datetimeStats
                        ? `${col.datetimeStats.minDate} – ${col.datetimeStats.maxDate}`
                        : col.topCategories?.[0]
                          ? `${col.topCategories[0].value} (${col.topCategories[0].pct}%)`
                          : '—';

                    return (
                      <tr
                        key={col.name}
                        onClick={() => setSelectedColName(col.name)}
                        className={`cursor-pointer transition-colors ${
                          isSelected ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="px-4 py-2.5 font-medium text-slate-900 max-w-[180px] truncate">
                          {col.name}
                        </td>
                        <td className="px-3 py-2.5 text-slate-600 whitespace-nowrap">
                          {col.semanticType}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                          <span
                            className={
                              col.missingPct >= 20
                                ? 'text-red-700 font-semibold'
                                : col.missingPct > 0
                                  ? 'text-amber-700'
                                  : 'text-slate-500'
                            }
                          >
                            {col.missingPct.toFixed(1)}%
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-700">
                          {col.uniqueCount.toLocaleString()}
                        </td>
                        <td className="px-4 py-2.5 text-slate-600 font-mono text-[11px] max-w-[180px] truncate">
                          {quickSummary}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Right: Detailed Column Inspector */}
        <aside className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-5">
          {activeColumn ? (
            <>
              <div className="pb-4 border-b border-slate-200 space-y-1">
                <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                  <span className="font-medium text-blue-700">{activeColumn.semanticType}</span>
                  <span aria-hidden="true">·</span>
                  <span>Raw: {activeColumn.rawPrimitive}</span>
                  {activeColumn.isConstant && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-amber-700">Zero Variance</span>
                    </>
                  )}
                </div>
                <h3 className="text-lg font-bold text-slate-900 break-words">
                  {activeColumn.name}
                </h3>
              </div>

              {/* Counts Grid */}
              <div className="grid grid-cols-3 gap-4 pb-4 border-b border-slate-100">
                <div>
                  <p className="text-xs text-slate-500">Valid Rows</p>
                  <p className="text-sm font-semibold font-mono tabular-nums text-slate-900 mt-0.5">
                    {activeColumn.nonNullCount.toLocaleString()}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Missing</p>
                  <p className="text-sm font-semibold font-mono tabular-nums text-slate-900 mt-0.5">
                    {activeColumn.missingCount.toLocaleString()} ({activeColumn.missingPct}%)
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Distinct</p>
                  <p className="text-sm font-semibold font-mono tabular-nums text-slate-900 mt-0.5">
                    {activeColumn.uniqueCount.toLocaleString()} ({activeColumn.uniquePct}%)
                  </p>
                </div>
              </div>

              {/* Numeric Statistics & Histogram */}
              {activeColumn.numericStats && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-x-6 gap-y-2.5 text-xs">
                    <div className="flex justify-between py-1 border-b border-slate-100">
                      <span className="text-slate-500">Mean</span>
                      <span className="font-mono tabular-nums font-medium text-slate-900">
                        {formatNum(activeColumn.numericStats.mean)}
                      </span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-100">
                      <span className="text-slate-500">Std Dev</span>
                      <span className="font-mono tabular-nums font-medium text-slate-900">
                        {formatNum(activeColumn.numericStats.stdDev)}
                      </span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-100">
                      <span className="text-slate-500">Min / Q1</span>
                      <span className="font-mono tabular-nums font-medium text-slate-900">
                        {formatNum(activeColumn.numericStats.min)} /{' '}
                        {formatNum(activeColumn.numericStats.q1)}
                      </span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-100">
                      <span className="text-slate-500">Median</span>
                      <span className="font-mono tabular-nums font-medium text-slate-900">
                        {formatNum(activeColumn.numericStats.median)}
                      </span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-100">
                      <span className="text-slate-500">Q3 / Max</span>
                      <span className="font-mono tabular-nums font-medium text-slate-900">
                        {formatNum(activeColumn.numericStats.q3)} /{' '}
                        {formatNum(activeColumn.numericStats.max)}
                      </span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-100">
                      <span className="text-slate-500">Skewness</span>
                      <span className="font-mono tabular-nums font-medium text-slate-900">
                        {activeColumn.numericStats.skewness.toFixed(2)}
                      </span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-100">
                      <span className="text-slate-500">IQR Outliers</span>
                      <span
                        className={`font-mono tabular-nums font-medium ${
                          activeColumn.numericStats.outlierCount > 0
                            ? 'text-amber-700'
                            : 'text-slate-900'
                        }`}
                      >
                        {activeColumn.numericStats.outlierCount} (
                        {activeColumn.numericStats.outlierPct}%)
                      </span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-100">
                      <span className="text-slate-500">Zeros / Neg</span>
                      <span className="font-mono tabular-nums font-medium text-slate-900">
                        {activeColumn.numericStats.zeroCount} /{' '}
                        {activeColumn.numericStats.negativeCount}
                      </span>
                    </div>
                  </div>

                  {/* Histogram */}
                  <div className="space-y-2 pt-1">
                    <p className="text-xs font-semibold text-slate-700">Value Distribution</p>
                    <div className="h-24 flex items-end gap-1.5 pt-2">
                      {activeColumn.numericStats.histogram.map((bin, i) => {
                        const maxPct = Math.max(
                          ...activeColumn.numericStats!.histogram.map((b) => b.pct),
                          1
                        );
                        const heightPct = Math.max(6, Math.round((bin.pct / maxPct) * 100));
                        return (
                          <div
                            key={`${bin.label}-${i}`}
                            className="flex-1 flex flex-col items-center justify-end h-full group"
                            title={`${bin.label}: ${bin.count} rows (${bin.pct}%)`}
                          >
                            <div
                              className="w-full bg-blue-600/85 hover:bg-blue-700 rounded-t-xs transition-colors"
                              style={{ height: `${heightPct}%` }}
                            />
                          </div>
                        );
                      })}
                    </div>
                    <div className="flex justify-between text-[10px] font-mono text-slate-400">
                      <span>{formatNum(activeColumn.numericStats.min)}</span>
                      <span>Median {formatNum(activeColumn.numericStats.median)}</span>
                      <span>{formatNum(activeColumn.numericStats.max)}</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Categorical / Boolean Frequencies */}
              {activeColumn.topCategories && activeColumn.topCategories.length > 0 && (
                <div className="space-y-2.5">
                  <p className="text-xs font-semibold text-slate-700">Top Category Frequencies</p>
                  <div className="space-y-2">
                    {activeColumn.topCategories.map((cat) => (
                      <div key={cat.value} className="space-y-1 text-xs">
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-700 truncate font-medium">{cat.value}</span>
                          <span className="font-mono tabular-nums text-slate-500 shrink-0">
                            {cat.count} ({cat.pct}%)
                          </span>
                        </div>
                        <div className="h-1.5 w-full bg-slate-100 rounded-xs overflow-hidden">
                          <div
                            className="h-full bg-slate-700"
                            style={{ width: `${Math.min(100, cat.pct)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Datetime stats */}
              {activeColumn.datetimeStats && (
                <div className="grid grid-cols-3 gap-3 text-xs bg-slate-50 border border-slate-200 rounded-lg p-3">
                  <div>
                    <p className="text-slate-500">Earliest</p>
                    <p className="font-mono tabular-nums font-medium text-slate-900 mt-0.5">
                      {activeColumn.datetimeStats.minDate}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Latest</p>
                    <p className="font-mono tabular-nums font-medium text-slate-900 mt-0.5">
                      {activeColumn.datetimeStats.maxDate}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Span</p>
                    <p className="font-mono tabular-nums font-medium text-slate-900 mt-0.5">
                      {activeColumn.datetimeStats.spanDays} days
                    </p>
                  </div>
                </div>
              )}

              {/* Format Flags & Samples */}
              <div className="space-y-2 pt-2 border-t border-slate-100">
                <p className="text-xs font-semibold text-slate-700">Sample Values</p>
                <p className="text-xs font-mono text-slate-600 break-all">
                  {activeColumn.sampleValues.length > 0
                    ? activeColumn.sampleValues.join('  ·  ')
                    : 'No non-null values'}
                </p>
                {(activeColumn.hasStringEncodedNumeric ||
                  activeColumn.hasWhitespaceOrCaseNoise) && (
                  <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-3 py-2">
                    {activeColumn.hasStringEncodedNumeric
                      ? 'Contains currency/comma/% formatting inside numeric values. '
                      : ''}
                    {activeColumn.hasWhitespaceOrCaseNoise
                      ? 'Contains inconsistent casing or whitespace variants.'
                      : ''}
                  </p>
                )}
              </div>
            </>
          ) : (
            <p className="text-sm text-slate-500">Select a column to inspect its profile.</p>
          )}
        </aside>
      </div>

      {/* Pairwise Correlation Highlights */}
      {topCorrelations.length > 0 && (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="text-base font-semibold text-slate-900">
              Notable Numeric Pairwise Correlations (|r| &ge; 0.45)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              High linear correlation signals predictive relationships as well as potential
              multicollinearity for linear models.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500">
                  <th className="px-5 py-2.5">Feature A</th>
                  <th className="px-4 py-2.5">Feature B</th>
                  <th className="px-4 py-2.5 text-right">Pearson r</th>
                  <th className="px-5 py-2.5">Signal Strength</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {topCorrelations.map((pair) => (
                  <tr key={`${pair.colA}-${pair.colB}`} className="hover:bg-slate-50">
                    <td className="px-5 py-2.5 font-medium text-slate-900">{pair.colA}</td>
                    <td className="px-4 py-2.5 font-medium text-slate-900">{pair.colB}</td>
                    <td
                      className={`px-4 py-2.5 text-right font-mono tabular-nums font-semibold ${
                        pair.pearsonR >= 0 ? 'text-blue-700' : 'text-amber-700'
                      }`}
                    >
                      {pair.pearsonR > 0 ? `+${pair.pearsonR.toFixed(3)}` : pair.pearsonR.toFixed(3)}
                    </td>
                    <td className="px-5 py-2.5 text-slate-600">
                      {pair.strength} {pair.pearsonR >= 0 ? 'Positive' : 'Inverse'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
