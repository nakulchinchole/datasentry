"use client";

import { useMemo, useState } from "react";
import PlotlyChart from "./PlotlyChart";
import type { AnalysisResult } from "@/lib/datasentry/types";

export default function ProfilingTab({ result }: { result: AnalysisResult }) {
  const { profiles, dataset } = result;
  const [selectedCol, setSelectedCol] = useState<string>(profiles[0]?.name ?? "");

  const activeProfile =
    profiles.find((p) => p.name === selectedCol) ?? profiles[0];

  const chartData = useMemo(() => {
    if (!activeProfile) return [];
    if (activeProfile.inferredType === "numeric") {
      const nums: number[] = [];
      for (const row of dataset.rows) {
        const v = row[activeProfile.name];
        if (typeof v === "number") nums.push(v);
      }
      return [
        {
          type: "histogram",
          x: nums,
          marker: { color: "#2563eb", line: { color: "#1d4ed8", width: 1 } },
          opacity: 0.85,
          hovertemplate: "Range: %{x}<br>Count: %{y}<extra></extra>",
        },
      ];
    }
    const top = activeProfile.topValues ?? [];
    return [
      {
        type: "bar",
        x: top.map((t) => t.value),
        y: top.map((t) => t.count),
        marker: { color: "#0f766e" },
        hovertemplate: "<b>%{x}</b><br>Count: %{y}<extra></extra>",
      },
    ];
  }, [activeProfile, dataset.rows]);

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <h3 className="text-sm font-semibold text-slate-900">
          Automated Column Profiles ({profiles.length} columns)
        </h3>
        <p className="mb-3 text-xs text-slate-500">
          Click any row to inspect its distribution chart and summary statistics below.
        </p>
        <div className="table-scroll overflow-x-auto rounded-xl border border-slate-200">
          <table className="min-w-full divide-y divide-slate-200 text-xs">
            <thead className="bg-slate-50">
              <tr>
                <th className="px-3 py-2.5 text-left font-semibold text-slate-700">Column</th>
                <th className="px-3 py-2.5 text-left font-semibold text-slate-700">Type</th>
                <th className="px-3 py-2.5 text-right font-semibold text-slate-700">Missing</th>
                <th className="px-3 py-2.5 text-right font-semibold text-slate-700">Unique</th>
                <th className="px-3 py-2.5 text-right font-semibold text-slate-700">Mean / Range</th>
                <th className="px-3 py-2.5 text-right font-semibold text-slate-700">Median</th>
                <th className="px-3 py-2.5 text-right font-semibold text-slate-700">Std Dev</th>
                <th className="px-3 py-2.5 text-right font-semibold text-slate-700">Min → Max</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {profiles.map((p) => {
                const isSelected = activeProfile?.name === p.name;
                return (
                  <tr
                    key={p.name}
                    onClick={() => setSelectedCol(p.name)}
                    className={`cursor-pointer transition ${
                      isSelected ? "bg-brand-50" : "hover:bg-slate-50"
                    }`}
                  >
                    <td className="px-3 py-2.5 font-semibold text-slate-900">
                      {p.name}
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                          p.inferredType === "numeric"
                            ? "bg-blue-100 text-blue-800"
                            : p.inferredType === "date"
                            ? "bg-indigo-100 text-indigo-800"
                            : p.inferredType === "boolean"
                            ? "bg-purple-100 text-purple-800"
                            : "bg-teal-100 text-teal-800"
                        }`}
                      >
                        {p.inferredType}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono">
                      <span className={p.missingCount > 0 ? "font-semibold text-amber-700" : "text-slate-600"}>
                        {p.missingCount} ({p.missingPct.toFixed(1)}%)
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-slate-700">
                      {p.uniqueCount}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-slate-700">
                      {p.mean !== undefined
                        ? fmt(p.mean)
                        : p.minDate && p.maxDate
                        ? `${p.minDate}`
                        : "—"}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-slate-700">
                      {p.median !== undefined ? fmt(p.median) : "—"}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-slate-700">
                      {p.std !== undefined ? fmt(p.std) : "—"}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono text-slate-700">
                      {p.min !== undefined && p.max !== undefined
                        ? `${fmt(p.min)} → ${fmt(p.max)}`
                        : p.minDate && p.maxDate
                        ? `${p.minDate} → ${p.maxDate}`
                        : "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {activeProfile && (
        <div className="grid gap-4 lg:grid-cols-12">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-8">
            <h3 className="text-sm font-semibold text-slate-900">
              Distribution: <span className="font-mono text-brand-700">{activeProfile.name}</span>
            </h3>
            <p className="text-xs text-slate-500">
              {activeProfile.inferredType === "numeric"
                ? "Histogram of non-missing numeric values."
                : "Top frequent values observed in this column."}
            </p>
            <PlotlyChart
              data={chartData}
              layout={{
                height: 300,
                xaxis: { title: activeProfile.name },
                yaxis: { title: "Frequency", rangemode: "tozero" },
                margin: { l: 50, r: 20, t: 16, b: 60 },
              }}
            />
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-4">
            <h3 className="mb-3 text-sm font-semibold text-slate-900">
              Key Statistics
            </h3>
            <dl className="space-y-2 text-xs">
              <StatRow label="Inferred Type" value={activeProfile.inferredType} />
              <StatRow label="Non-missing Count" value={`${activeProfile.nonMissingCount} / ${activeProfile.totalCount}`} />
              <StatRow label="Unique Values" value={`${activeProfile.uniqueCount} (${activeProfile.uniquePct.toFixed(1)}%)`} />
              {activeProfile.inferredType === "numeric" && (
                <>
                  <StatRow label="Q1 (25th %)" value={fmt(activeProfile.q1)} />
                  <StatRow label="Median (Q2)" value={fmt(activeProfile.median)} />
                  <StatRow label="Q3 (75th %)" value={fmt(activeProfile.q3)} />
                  <StatRow label="IQR (Q3 - Q1)" value={fmt(activeProfile.iqr)} />
                  <StatRow label="Skewness" value={activeProfile.skewness?.toFixed(2) ?? "—"} />
                </>
              )}
              {activeProfile.inferredType === "date" && (
                <>
                  <StatRow label="Earliest Valid Date" value={activeProfile.minDate ?? "—"} />
                  <StatRow label="Latest Valid Date" value={activeProfile.maxDate ?? "—"} />
                </>
              )}
            </dl>
            <div className="mt-4 border-t border-slate-100 pt-3">
              <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Sample Values
              </p>
              <div className="flex flex-wrap gap-1.5">
                {activeProfile.sampleValues.map((v, i) => (
                  <span
                    key={i}
                    className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-700"
                  >
                    {v}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function StatRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
      <dt className="text-slate-500">{label}</dt>
      <dd className="font-mono font-semibold text-slate-800">{value}</dd>
    </div>
  );
}

function fmt(n?: number): string {
  if (n === undefined || !Number.isFinite(n)) return "—";
  if (Math.abs(n) >= 1000) return n.toLocaleString("en-US", { maximumFractionDigits: 1 });
  return n.toFixed(2).replace(/\.00$/, "");
}
