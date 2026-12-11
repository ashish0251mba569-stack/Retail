import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import type { ColumnProfile } from '../types/analytics';

interface DataPreviewTableProps {
  headers: string[];
  rows: Record<string, string>[];
  columns: ColumnProfile[];
}

const PAGE_SIZE = 20;

export function DataPreviewTable({ headers, rows, columns }: DataPreviewTableProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(0);

  const columnMap = useMemo(() => {
    const map = new Map<string, ColumnProfile>();
    for (const c of columns) map.set(c.name, c);
    return map;
  }, [columns]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((row) =>
      headers.some((h) => (row[h] ?? '').toLowerCase().includes(q))
    );
  }, [rows, headers, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const visibleRows = filteredRows.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);

  return (
    <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Raw Dataset Preview</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Showing{' '}
            <span className="font-mono tabular-nums">
              {filteredRows.length === 0 ? 0 : safePage * PAGE_SIZE + 1}–
              {Math.min((safePage + 1) * PAGE_SIZE, filteredRows.length)}
            </span>{' '}
            of <span className="font-mono tabular-nums">{filteredRows.length.toLocaleString()}</span>{' '}
            records
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="relative">
            <Search
              className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(0);
              }}
              placeholder="Filter rows..."
              aria-label="Filter preview rows"
              className="pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-2 focus:outline-blue-600 w-48 sm:w-60"
            />
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              disabled={safePage === 0}
              aria-label="Previous page"
              className="p-1.5 rounded-md border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-2 text-xs font-mono tabular-nums text-slate-600">
              {safePage + 1} / {totalPages}
            </span>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
              disabled={safePage >= totalPages - 1}
              aria-label="Next page"
              className="p-1.5 rounded-md border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200">
              <th className="px-3 py-2.5 text-[11px] font-mono font-medium text-slate-400 w-12 border-r border-slate-200">
                #
              </th>
              {headers.map((header) => {
                const col = columnMap.get(header);
                const isNum = col?.semanticType.startsWith('Numeric');
                return (
                  <th
                    key={header}
                    className={`px-3.5 py-2.5 border-r border-slate-200 last:border-r-0 min-w-[130px] ${
                      isNum ? 'text-right' : 'text-left'
                    }`}
                  >
                    <div className="text-xs font-semibold text-slate-800 truncate max-w-[200px]">
                      {header}
                    </div>
                    <div className="text-[11px] font-normal text-slate-500 mt-0.5">
                      {col?.semanticType ?? 'Text'}
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-xs">
            {visibleRows.length === 0 ? (
              <tr>
                <td
                  colSpan={headers.length + 1}
                  className="px-4 py-10 text-center text-slate-500"
                >
                  No records match "{searchQuery}".
                </td>
              </tr>
            ) : (
              visibleRows.map((row, rowIdx) => {
                const absoluteIdx = safePage * PAGE_SIZE + rowIdx + 1;
                return (
                  <tr key={absoluteIdx} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-3 py-2 font-mono tabular-nums text-[11px] text-slate-400 border-r border-slate-100">
                      {absoluteIdx}
                    </td>
                    {headers.map((header) => {
                      const val = row[header] ?? '';
                      const col = columnMap.get(header);
                      const isNum = col?.semanticType.startsWith('Numeric');
                      const isEmpty =
                        val === '' ||
                        ['na', 'n/a', 'null', 'none', 'nan', '-'].includes(val.toLowerCase());
                      return (
                        <td
                          key={header}
                          className={`px-3.5 py-2 border-r border-slate-100 last:border-r-0 max-w-[240px] truncate ${
                            isNum ? 'text-right font-mono tabular-nums' : 'text-left'
                          } ${isEmpty ? 'text-slate-400 italic' : 'text-slate-700'}`}
                          title={val}
                        >
                          {isEmpty ? 'missing' : val}
                        </td>
                      );
                    })}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
