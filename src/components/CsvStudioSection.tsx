import React, { useEffect, useMemo, useState } from 'react';
import { parseCsv, serializeCsv } from '../engine/csvParser';
import { scanText, PRESET_CATEGORIES } from '../engine/detector';
import { redactText } from '../engine/redactor';
import type { CompliancePreset, CustomRule, RedactionMode } from '../engine/types';
import { DownloadIcon, ShieldCheckIcon, TableIcon } from './Icons';

interface CsvStudioSectionProps {
  rawText: string;
  preset: CompliancePreset;
  mode: RedactionMode;
  customRules: CustomRule[];
  onLoadCsvSample: () => void;
  onNotify: (tone: 'success' | 'danger' | 'info', title: string, detail?: string) => void;
}

export const CsvStudioSection: React.FC<CsvStudioSectionProps> = ({
  rawText,
  preset,
  mode,
  customRules,
  onLoadCsvSample,
  onNotify,
}) => {
  const parsed = useMemo(() => parseCsv(rawText), [rawText]);
  const isTabular = parsed.headers.length >= 2 && parsed.rows.length >= 1;

  // Per-column toggle map (columnIndex -> sanitize boolean)
  const [columnEnabled, setColumnEnabled] = useState<Record<number, boolean>>({});

  // Reset intelligent defaults whenever the CSV header structure changes
  useEffect(() => {
    const next: Record<number, boolean> = {};
    parsed.headers.forEach((header, idx) => {
      const lower = header.toLowerCase();
      // Preserve explicit ID columns like Order_ID / Record_ID by default while sanitizing PII/Notes
      const isExplicitIdCol =
        lower === 'order_id' || lower === 'record_id' || lower === 'id' || lower === 'txn_id';
      next[idx] = !isExplicitIdCol;
    });
    setColumnEnabled(next);
  }, [parsed.headers]);

  const enabledCategories = useMemo(() => new Set(PRESET_CATEGORIES[preset]), [preset]);

  // Compute sanitized table cells + per-column PII counters using a single shared pseudonym map across the CSV
  const sanitizedTable = useMemo(() => {
    if (!isTabular) {
      return { rows: [] as string[][], colHits: [] as number[], totalCellsMasked: 0 };
    }

    const sharedSeed = new Map<string, string>();
    const colHits = new Array<number>(parsed.headers.length).fill(0);
    let totalCellsMasked = 0;

    const sanitizedRows = parsed.rows.map((row) =>
      row.map((cell, colIdx) => {
        const scan = scanText(cell, { enabledCategories, customRules });
        if (scan.detections.length > 0) {
          colHits[colIdx] += scan.detections.length;
        }
        if (!columnEnabled[colIdx]) {
          return cell;
        }
        if (scan.detections.length === 0) {
          return cell;
        }
        totalCellsMasked += scan.detections.length;
        const result = redactText(cell, scan.detections, mode, {
          seedForwardMap: mode === 'PSEUDONYMIZE' ? sharedSeed : undefined,
        });
        if (mode === 'PSEUDONYMIZE') {
          for (const [k, v] of result.tokenMap.entries()) {
            sharedSeed.set(k, v);
          }
        }
        return result.sanitizedText;
      }),
    );

    return { rows: sanitizedRows, colHits, totalCellsMasked };
  }, [isTabular, parsed.headers.length, parsed.rows, enabledCategories, customRules, columnEnabled, mode]);

  const handleToggleColumn = (idx: number) => {
    setColumnEnabled((prev) => ({
      ...prev,
      [idx]: !prev[idx],
    }));
  };

  const handleExportCsv = () => {
    if (!isTabular) return;
    const csvString = serializeCsv(parsed.headers, sanitizedTable.rows);
    const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sentryzero-sanitized-columns.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onNotify(
      'success',
      'Exported sentryzero-sanitized-columns.csv',
      `RFC-4180 CSV generated with ${sanitizedTable.totalCellsMasked} redacted entities.`,
    );
  };

  return (
    <section id="csv-studio" className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono-telemetry text-xs font-semibold tracking-widest text-[#00E599] uppercase">
            02 / RFC-4180 Tabular Privacy
          </p>
          <h2 className="mt-1 text-2xl font-extrabold tracking-[-0.03em] text-white sm:text-3xl">
            CSV Column Studio
          </h2>
          <p className="mt-1 text-sm text-[#8E93A4]">
            Toggle sanitization per column header while preserving quoted commas, escaped quotes, and
            embedded line breaks.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onLoadCsvSample}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#0C0D12] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:border-white/30 hover:bg-white/[0.06]"
          >
            <TableIcon className="h-4 w-4 text-[#00E599]" />
            <span>Load Clinical CSV Sample</span>
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={!isTabular}
            className="inline-flex items-center gap-1.5 rounded-lg bg-white px-4 py-2 text-xs font-bold text-[#050507] transition-colors hover:bg-neutral-200 disabled:opacity-40"
          >
            <DownloadIcon className="h-3.5 w-3.5" />
            <span>Export Sanitized .CSV</span>
          </button>
        </div>
      </div>

      <div className="surface-card overflow-hidden rounded-2xl">
        {!isTabular ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <TableIcon className="h-9 w-9 text-[#8E93A4]" />
            <h3 className="mt-3 text-base font-bold text-white">
              No Multi-Column CSV Loaded in Workbench
            </h3>
            <p className="mt-1 max-w-md text-xs text-[#8E93A4]">
              Drop a <code className="text-white">.csv</code> file into the Workbench above or click
              &ldquo;Load Clinical CSV Sample&rdquo; to inspect and selectively mask individual
              columns.
            </p>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] bg-[#090A0F] px-4 py-3">
              <div className="flex items-center gap-3 font-mono-telemetry text-xs">
                <span className="text-white">
                  {parsed.rows.length} rows × {parsed.headers.length} columns
                </span>
                <span className="text-[#8E93A4]">•</span>
                <span className="text-[#00E599]">
                  {sanitizedTable.totalCellsMasked} PII entities masked in active columns
                </span>
              </div>
              <span className="inline-flex items-center gap-1.5 font-mono-telemetry text-[11px] text-[#8E93A4]">
                <ShieldCheckIcon className="h-3.5 w-3.5 text-[#00E599]" />
                RFC-4180 Parser Active
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-white/[0.08] bg-[#08090D]">
                    {parsed.headers.map((header, idx) => {
                      const active = !!columnEnabled[idx];
                      const hits = sanitizedTable.colHits[idx] ?? 0;
                      return (
                        <th
                          key={`${header}-${idx}`}
                          className="min-w-[165px] border-r border-white/[0.06] px-3.5 py-3 align-top last:border-r-0"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono-telemetry text-xs font-bold text-white">
                              {header}
                            </span>
                            <button
                              type="button"
                              role="switch"
                              aria-checked={active}
                              aria-label={`Toggle sanitization for ${header}`}
                              onClick={() => handleToggleColumn(idx)}
                              className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border transition-colors ${
                                active
                                  ? 'border-[#00E599]/50 bg-[#00E599]/25'
                                  : 'border-white/15 bg-white/[0.06]'
                              }`}
                            >
                              <span
                                className={`inline-block h-3.5 w-3.5 transform rounded-full transition-transform ${
                                  active
                                    ? 'translate-x-4 bg-[#00E599]'
                                    : 'translate-x-0.5 bg-[#8E93A4]'
                                }`}
                              />
                            </button>
                          </div>

                          <div className="mt-1.5 flex items-center justify-between font-mono-telemetry text-[10px]">
                            <span className={active ? 'text-[#00E599]' : 'text-[#8E93A4]'}>
                              {active ? 'REDACT ON' : 'SKIPPED'}
                            </span>
                            {hits > 0 && (
                              <span className="rounded bg-white/[0.06] px-1.5 py-0.5 text-white">
                                {hits} PII
                              </span>
                            )}
                          </div>
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {sanitizedTable.rows.map((row, rowIdx) => (
                    <tr key={rowIdx} className="hover:bg-white/[0.02]">
                      {row.map((cell, colIdx) => {
                        const origCell = parsed.rows[rowIdx]?.[colIdx] ?? '';
                        const wasChanged = cell !== origCell;
                        return (
                          <td
                            key={colIdx}
                            className={`font-mono-telemetry border-r border-white/[0.05] px-3.5 py-2.5 align-top text-xs whitespace-pre-wrap last:border-r-0 ${
                              wasChanged
                                ? 'bg-[#00E599]/[0.04] text-[#00E599]'
                                : columnEnabled[colIdx]
                                  ? 'text-[#D7DBE7]'
                                  : 'text-[#8E93A4]'
                            }`}
                          >
                            {cell}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </section>
  );
};
