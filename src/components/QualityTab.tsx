"use client";

import { AlertCircle, CheckCircle2, Copy, FileWarning } from "lucide-react";
import type { AnalysisResult } from "@/lib/datasentry/types";

export default function QualityTab({ result }: { result: AnalysisResult }) {
  const { quality, dataset } = result;
  const missingEntries = Object.entries(quality.missingByColumn).filter(
    ([, c]) => c > 0
  );

  return (
    <div className="space-y-6">
      {/* Missing Values Section */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="mb-3 flex items-center gap-2">
          <FileWarning className="h-4 w-4 text-amber-600" />
          <h3 className="text-sm font-semibold text-slate-900">
            Missing Values ({quality.missingCells} cells across {quality.missingRowIndices.length} rows)
          </h3>
        </div>
        {missingEntries.length === 0 ? (
          <CleanBanner text="Zero missing cells found in this dataset." />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {missingEntries.map(([col, count]) => {
              const pct = (count / dataset.rowCount) * 100;
              return (
                <div
                  key={col}
                  className="rounded-xl border border-amber-200 bg-amber-50/50 p-3.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-semibold text-slate-900">
                      {col}
                    </span>
                    <span className="text-xs font-bold text-amber-700">
                      {pct.toFixed(1)}%
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600">
                    {count} blank / null-token cell{count === 1 ? "" : "s"}
                  </p>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-amber-100">
                    <div
                      className="h-full rounded-full bg-amber-500"
                      style={{ width: `${Math.min(100, pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Duplicates Section */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="mb-3 flex items-center gap-2">
          <Copy className="h-4 w-4 text-purple-600" />
          <h3 className="text-sm font-semibold text-slate-900">
            Exact Duplicate Records ({quality.duplicateRowCount} duplicate rows)
          </h3>
        </div>
        {quality.duplicateGroups.length === 0 ? (
          <CleanBanner text="No exact duplicate rows detected." />
        ) : (
          <div className="space-y-2.5">
            {quality.duplicateGroups.slice(0, 20).map((grp) => (
              <div
                key={grp.originalIndex}
                className="rounded-xl border border-purple-200 bg-purple-50/40 p-3 text-xs"
              >
                <div className="flex flex-wrap items-center gap-2 font-medium text-purple-900">
                  <span>Original Row #{grp.originalIndex + 1}</span>
                  <span className="text-purple-400">→</span>
                  <span>
                    Duplicated at Row{grp.duplicateIndices.length > 1 ? "s" : ""}{" "}
                    {grp.duplicateIndices.map((i) => `#${i + 1}`).join(", ")}
                  </span>
                </div>
                <p className="mt-1 truncate font-mono text-[11px] text-slate-600">
                  {dataset.columns
                    .map((c) => `${c}=${dataset.rawRows[grp.originalIndex][c] || "NULL"}`)
                    .join(" | ")}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Invalid Formats Section */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="mb-3 flex items-center gap-2">
          <AlertCircle className="h-4 w-4 text-rose-600" />
          <h3 className="text-sm font-semibold text-slate-900">
            Invalid Format Values ({quality.invalidFormatCount} issues)
          </h3>
        </div>
        {quality.invalidFormatIssues.length === 0 ? (
          <CleanBanner text="All non-missing values match their inferred column formats." />
        ) : (
          <div className="table-scroll overflow-x-auto rounded-xl border border-slate-200">
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="bg-slate-50">
                <tr>
                  <th className="px-3 py-2 text-left font-semibold text-slate-700">Row #</th>
                  <th className="px-3 py-2 text-left font-semibold text-slate-700">Column</th>
                  <th className="px-3 py-2 text-left font-semibold text-slate-700">Expected Type</th>
                  <th className="px-3 py-2 text-left font-semibold text-slate-700">Found Value</th>
                  <th className="px-3 py-2 text-left font-semibold text-slate-700">Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {quality.invalidFormatIssues.slice(0, 100).map((iss, idx) => (
                  <tr key={idx} className="hover:bg-rose-50/30">
                    <td className="px-3 py-2 font-mono text-slate-600">{iss.rowIndex + 1}</td>
                    <td className="px-3 py-2 font-mono font-semibold text-slate-900">
                      {iss.column}
                    </td>
                    <td className="px-3 py-2 uppercase text-slate-600">{iss.expectedType}</td>
                    <td className="px-3 py-2">
                      <span className="rounded bg-rose-100 px-1.5 py-0.5 font-mono font-semibold text-rose-800">
                        {iss.rawValue}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-slate-600">{iss.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Schema Observations */}
      {(quality.constantColumns.length > 0 ||
        quality.negativeNumericColumns.length > 0 ||
        quality.highCardinalityColumns.length > 0) && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <h3 className="mb-3 text-sm font-semibold text-slate-900">
            Additional Schema Observations
          </h3>
          <div className="space-y-2 text-xs text-slate-700">
            {quality.constantColumns.length > 0 && (
              <p>
                <strong>Constant columns (zero variance):</strong>{" "}
                <span className="font-mono">{quality.constantColumns.join(", ")}</span>
              </p>
            )}
            {quality.highCardinalityColumns.length > 0 && (
              <p>
                <strong>High-cardinality text columns (likely IDs):</strong>{" "}
                <span className="font-mono">{quality.highCardinalityColumns.join(", ")}</span>
              </p>
            )}
            {quality.negativeNumericColumns.map((neg) => (
              <p key={neg.column}>
                <strong>Negative values in</strong>{" "}
                <span className="font-mono">{neg.column}</span>: {neg.count} rows (min:{" "}
                <span className="font-mono">{neg.min}</span>)
              </p>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function CleanBanner({ text }: { text: string }) {
  return (
    <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
      {text}
    </div>
  );
}
