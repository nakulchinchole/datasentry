"use client";

import { useMemo, useRef, useState } from "react";
import { GitCompare, UploadCloud } from "lucide-react";
import PlotlyChart from "./PlotlyChart";
import { parseUploadedFile } from "@/lib/datasentry/parser";
import type { AnalysisResult, ParsedDataset } from "@/lib/datasentry/types";

interface DriftTabProps {
  result: AnalysisResult;
  onReferenceLoaded: (ds: ParsedDataset) => void;
  onLoadDriftDemo: () => void;
}

export default function DriftTab({
  result,
  onReferenceLoaded,
  onLoadDriftDemo,
}: DriftTabProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [selectedCol, setSelectedCol] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const { drift } = result;

  const activeColResult = useMemo(() => {
    if (!drift || drift.columns.length === 0) return null;
    return drift.columns.find((c) => c.column === selectedCol) ?? drift.columns[0];
  }, [drift, selectedCol]);

  const overlayData = useMemo(() => {
    if (!activeColResult) return [];
    return [
      {
        type: "bar",
        name: "Baseline (Reference)",
        x: activeColResult.labels,
        y: activeColResult.referenceProportions.map((p) => Number((p * 100).toFixed(2))),
        marker: { color: "#64748b" },
        hovertemplate: "<b>%{x}</b><br>Baseline: %{y:.1f}%<extra></extra>",
      },
      {
        type: "bar",
        name: "Current",
        x: activeColResult.labels,
        y: activeColResult.currentProportions.map((p) => Number((p * 100).toFixed(2))),
        marker: {
          color:
            activeColResult.overallSeverity === "Significant"
              ? "#dc2626"
              : activeColResult.overallSeverity === "Moderate"
              ? "#d97706"
              : "#2563eb",
        },
        hovertemplate: "<b>%{x}</b><br>Current: %{y:.1f}%<extra></extra>",
      },
    ];
  }, [activeColResult]);

  if (!drift) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
          <GitCompare className="h-6 w-6" />
        </div>
        <h3 className="text-base font-semibold text-slate-900">
          Compare Against a Reference (Baseline) Dataset
        </h3>
        <p className="mx-auto mt-1.5 max-w-lg text-sm text-slate-500">
          Upload an older baseline CSV/XLSX file to detect distribution drift across every shared column using <strong>PSI</strong>, <strong>Kolmogorov-Smirnov (KS) test</strong>, and <strong>Jensen-Shannon Divergence (JSD)</strong>.
        </p>
        <input
          ref={inputRef}
          type="file"
          accept=".csv,.xlsx"
          className="hidden"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            setError(null);
            try {
              const ds = await parseUploadedFile(f);
              onReferenceLoaded(ds);
            } catch (err) {
              setError(err instanceof Error ? err.message : "Could not parse reference file.");
            }
            e.target.value = "";
          }}
        />
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          <button
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-brand-700"
          >
            <UploadCloud className="h-4 w-4" />
            Upload Baseline CSV / XLSX
          </button>
          <button
            onClick={onLoadDriftDemo}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <GitCompare className="h-4 w-4" />
            Load Demo Drift Pair
          </button>
        </div>
        {error && <p className="mt-3 text-xs font-medium text-red-600">{error}</p>}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Drift Summary KPIs */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Overall Drift
          </div>
          <div
            className={`mt-1.5 text-xl font-bold ${
              drift.overallStatus === "Significant"
                ? "text-red-600"
                : drift.overallStatus === "Moderate"
                ? "text-amber-600"
                : "text-emerald-600"
            }`}
          >
            {drift.overallStatus}
          </div>
          <p className="mt-0.5 truncate text-[11px] text-slate-500">
            vs. {drift.referenceFileName}
          </p>
        </div>
        <div className="rounded-2xl border border-red-200 bg-red-50/50 p-4">
          <div className="text-xs font-semibold uppercase tracking-wide text-red-700">
            Significant Drift
          </div>
          <div className="mt-1.5 text-2xl font-bold text-red-700">
            {drift.significantCount}
          </div>
          <p className="text-[11px] text-red-600">PSI &gt; 0.25 or strong shift</p>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-4">
          <div className="text-xs font-semibold uppercase tracking-wide text-amber-700">
            Moderate Drift
          </div>
          <div className="mt-1.5 text-2xl font-bold text-amber-700">
            {drift.moderateCount}
          </div>
          <p className="text-[11px] text-amber-600">0.10 ≤ PSI ≤ 0.25</p>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4">
          <div className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
            Stable Columns
          </div>
          <div className="mt-1.5 text-2xl font-bold text-emerald-700">
            {drift.stableCount}
          </div>
          <p className="text-[11px] text-emerald-600">PSI &lt; 0.10</p>
        </div>
      </div>

      {/* Drift Metrics Table */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <h3 className="text-sm font-semibold text-slate-900">
          Drift Metrics Across {drift.columns.length} Shared Columns
        </h3>
        <p className="mb-3 text-xs text-slate-500">
          Click a column row to inspect its Baseline vs. Current distribution overlay chart.
        </p>
        <div className="table-scroll overflow-x-auto rounded-xl border border-slate-200">
          <table className="min-w-full divide-y divide-slate-200 text-xs">
            <thead className="bg-slate-50">
              <tr>
                <th className="px-3 py-2.5 text-left font-semibold text-slate-700">Column</th>
                <th className="px-3 py-2.5 text-left font-semibold text-slate-700">Type</th>
                <th className="px-3 py-2.5 text-left font-semibold text-slate-700">Status</th>
                <th className="px-3 py-2.5 text-right font-semibold text-slate-700">PSI</th>
                <th className="px-3 py-2.5 text-right font-semibold text-slate-700">KS Stat (D)</th>
                <th className="px-3 py-2.5 text-right font-semibold text-slate-700">KS p-value</th>
                <th className="px-3 py-2.5 text-right font-semibold text-slate-700">JSD (base-2)</th>
                <th className="px-3 py-2.5 text-right font-semibold text-slate-700">JS Dist (√JSD)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {drift.columns.map((c) => {
                const isSelected = activeColResult?.column === c.column;
                return (
                  <tr
                    key={c.column}
                    onClick={() => setSelectedCol(c.column)}
                    className={`cursor-pointer transition ${
                      isSelected ? "bg-brand-50" : "hover:bg-slate-50"
                    }`}
                  >
                    <td className="px-3 py-2.5 font-mono font-semibold text-slate-900">
                      {c.column}
                    </td>
                    <td className="px-3 py-2.5 capitalize text-slate-600">{c.inferredType}</td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          c.overallSeverity === "Significant"
                            ? "bg-red-100 text-red-800"
                            : c.overallSeverity === "Moderate"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-emerald-100 text-emerald-800"
                        }`}
                      >
                        {c.overallSeverity}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono font-semibold text-slate-800">
                      {c.psi !== null ? c.psi.toFixed(3) : "—"}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-slate-700">
                      {c.ksStatistic !== null ? c.ksStatistic.toFixed(3) : "—"}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-slate-700">
                      {c.ksPValue !== null
                        ? c.ksPValue < 0.001
                          ? c.ksPValue.toExponential(2)
                          : c.ksPValue.toFixed(3)
                        : "—"}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-slate-700">
                      {c.jsDivergence !== null ? c.jsDivergence.toFixed(3) : "—"}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-slate-700">
                      {c.jsDistance !== null ? c.jsDistance.toFixed(3) : "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Distribution Comparison Chart */}
      {activeColResult && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Baseline vs. Current Distribution:{" "}
                <span className="font-mono text-brand-700">{activeColResult.column}</span>
              </h3>
              <p className="text-xs text-slate-500">{activeColResult.summary}</p>
            </div>
          </div>
          <PlotlyChart
            data={overlayData}
            layout={{
              barmode: "group",
              height: 320,
              xaxis: { title: activeColResult.column },
              yaxis: { title: "Share of rows (%)", rangemode: "tozero" },
              legend: { orientation: "h", y: 1.14 },
              margin: { l: 55, r: 20, t: 36, b: 64 },
            }}
          />
        </div>
      )}
    </div>
  );
}
