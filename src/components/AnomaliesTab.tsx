"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, Info, SlidersHorizontal } from "lucide-react";
import PlotlyChart from "./PlotlyChart";
import type { AnalysisResult, DetectionConfig } from "@/lib/datasentry/types";

interface AnomaliesTabProps {
  result: AnalysisResult;
  config: DetectionConfig;
  onConfigChange: (c: DetectionConfig) => void;
}

export default function AnomaliesTab({
  result,
  config,
  onConfigChange,
}: AnomaliesTabProps) {
  const { anomalies, dataset } = result;
  const cols = anomalies.numericColumnsUsed;
  const [selectedCol, setSelectedCol] = useState<string>(cols[0] ?? "");
  const [xCol, setXCol] = useState<string>(cols[0] ?? "");
  const [yCol, setYCol] = useState<string>(cols[1] ?? cols[0] ?? "");

  const activeCol = cols.includes(selectedCol) ? selectedCol : cols[0] ?? "";
  const activeX = cols.includes(xCol) ? xCol : cols[0] ?? "";
  const activeY = cols.includes(yCol) ? yCol : cols[1] ?? cols[0] ?? "";

  const boxData = useMemo(() => {
    if (!activeCol) return [];
    const values: number[] = [];
    for (const r of dataset.rows) {
      const v = r[activeCol];
      if (typeof v === "number") values.push(v);
    }
    return [
      {
        type: "box",
        y: values,
        name: activeCol,
        boxpoints: "all",
        jitter: 0.35,
        marker: { color: "#2563eb", size: 6, opacity: 0.75 },
        line: { color: "#1e3a8a" },
      },
    ];
  }, [activeCol, dataset.rows]);

  const scatterData = useMemo(() => {
    if (!activeX || !activeY) return [];
    const anomSet = new Set(anomalies.combinedFlaggedIndices);
    const nx: number[] = [];
    const ny: number[] = [];
    const nt: string[] = [];
    const ax: number[] = [];
    const ay: number[] = [];
    const at: string[] = [];

    for (let i = 0; i < dataset.rowCount; i++) {
      const vx = dataset.rows[i][activeX];
      const vy = dataset.rows[i][activeY];
      if (typeof vx !== "number" || typeof vy !== "number") continue;
      const iso = anomalies.isolationScores[i]?.toFixed(3) ?? "—";
      if (anomSet.has(i)) {
        ax.push(vx);
        ay.push(vy);
        at.push(`Row #${i + 1} (ANOMALY)<br>Isolation score: ${iso}`);
      } else {
        nx.push(vx);
        ny.push(vy);
        nt.push(`Row #${i + 1} (Normal)<br>Isolation score: ${iso}`);
      }
    }

    return [
      {
        type: "scatter",
        mode: "markers",
        name: "Normal",
        x: nx,
        y: ny,
        text: nt,
        marker: { color: "#64748b", size: 7, opacity: 0.65 },
        hovertemplate: "%{text}<br>" + activeX + ": %{x}<br>" + activeY + ": %{y}<extra></extra>",
      },
      {
        type: "scatter",
        mode: "markers",
        name: "Flagged Anomaly",
        x: ax,
        y: ay,
        text: at,
        marker: {
          color: "#dc2626",
          size: 11,
          symbol: "diamond",
          line: { color: "#7f1d1d", width: 1 },
        },
        hovertemplate: "%{text}<br>" + activeX + ": %{x}<br>" + activeY + ": %{y}<extra></extra>",
      },
    ];
  }, [activeX, activeY, anomalies, dataset]);

  if (cols.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
        <Info className="mx-auto mb-2 h-8 w-8 text-slate-400" />
        <h3 className="text-sm font-semibold text-slate-900">
          No Suitable Numerical Columns Found
        </h3>
        <p className="mt-1 text-xs text-slate-500">
          Z-score, IQR, and Isolation Forest require non-ID numerical columns with at least 4 valid numbers.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Detector Controls */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-brand-600" />
            <h3 className="text-sm font-semibold text-slate-900">
              Detector Hyperparameters
            </h3>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-600">
            <input
              type="checkbox"
              checked={config.deduplicateBeforeStats}
              onChange={(e) =>
                onConfigChange({
                  ...config,
                  deduplicateBeforeStats: e.target.checked,
                })
              }
              className="rounded accent-brand-600"
            />
            Deduplicate before fitting Z-score & IQR
          </label>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl bg-slate-50 p-3">
            <div className="mb-1 flex justify-between text-xs font-semibold text-slate-700">
              <span>Z-score Threshold</span>
              <span className="font-mono">{config.zScoreThreshold.toFixed(1)}</span>
            </div>
            <input
              type="range"
              min={1.5}
              max={4.5}
              step={0.1}
              value={config.zScoreThreshold}
              onChange={(e) =>
                onConfigChange({ ...config, zScoreThreshold: Number(e.target.value) })
              }
              className="w-full accent-brand-600"
            />
          </div>

          <div className="rounded-xl bg-slate-50 p-3">
            <div className="mb-1 flex justify-between text-xs font-semibold text-slate-700">
              <span>IQR Multiplier</span>
              <span className="font-mono">{config.iqrMultiplier.toFixed(1)}×</span>
            </div>
            <input
              type="range"
              min={1.0}
              max={3.0}
              step={0.1}
              value={config.iqrMultiplier}
              onChange={(e) =>
                onConfigChange({ ...config, iqrMultiplier: Number(e.target.value) })
              }
              className="w-full accent-brand-600"
            />
          </div>

          <div className="rounded-xl bg-slate-50 p-3">
            <div className="mb-1 flex justify-between text-xs font-semibold text-slate-700">
              <span>Isolation Trees</span>
              <span className="font-mono">{config.isolationTrees}</span>
            </div>
            <input
              type="range"
              min={25}
              max={200}
              step={25}
              value={config.isolationTrees}
              onChange={(e) =>
                onConfigChange({ ...config, isolationTrees: Number(e.target.value) })
              }
              className="w-full accent-brand-600"
            />
          </div>

          <div className="rounded-xl bg-slate-50 p-3">
            <div className="mb-1 flex items-center justify-between text-xs font-semibold text-slate-700">
              <span>Contamination</span>
              <label className="inline-flex cursor-pointer items-center gap-1 font-normal text-slate-500">
                <input
                  type="checkbox"
                  checked={config.isolationUseAuto}
                  onChange={(e) =>
                    onConfigChange({ ...config, isolationUseAuto: e.target.checked })
                  }
                  className="accent-brand-600"
                />
                Auto
              </label>
            </div>
            <input
              type="range"
              min={0.02}
              max={0.25}
              step={0.01}
              disabled={config.isolationUseAuto}
              value={config.isolationContamination}
              onChange={(e) =>
                onConfigChange({
                  ...config,
                  isolationContamination: Number(e.target.value),
                })
              }
              className="w-full accent-brand-600 disabled:opacity-40"
            />
            <div className="mt-0.5 text-[10px] text-slate-500">
              {config.isolationUseAuto
                ? `Auto cutoff: score ≥ ${anomalies.isolationThresholdUsed.toFixed(2)}`
                : `Top ${(config.isolationContamination * 100).toFixed(0)}% flagged`}
            </div>
          </div>
        </div>
      </div>

      {/* Method Comparison Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <MethodCard
          label="Z-score"
          count={anomalies.zScoreFlaggedIndices.length}
          sub={`|z| > ${config.zScoreThreshold.toFixed(1)} (univariate)`}
        />
        <MethodCard
          label="IQR Fences"
          count={anomalies.iqrFlaggedIndices.length}
          sub={`${config.iqrMultiplier.toFixed(1)}× IQR rule (robust)`}
        />
        <MethodCard
          label="Isolation Forest"
          count={anomalies.isolationFlaggedIndices.length}
          sub={
            anomalies.isolationSkippedReason
              ? "Skipped (too few rows)"
              : `${config.isolationTrees} trees (multivariate)`
          }
        />
        <MethodCard
          label="Combined Unique"
          count={anomalies.combinedFlaggedIndices.length}
          sub="Union across all detectors"
          highlight
        />
      </div>

      {/* Statistical Comparison Table (shows Z-score masking clearly!) */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <h3 className="text-sm font-semibold text-slate-900">
          Per-Column Z-score vs. IQR Comparison
        </h3>
        <p className="mb-3 text-xs text-slate-500">
          Notice when extreme outliers inflate the mean & std dev (Z-score masking) while IQR remains robust.
        </p>
        <div className="table-scroll overflow-x-auto rounded-xl border border-slate-200">
          <table className="min-w-full divide-y divide-slate-200 text-xs">
            <thead className="bg-slate-50">
              <tr>
                <th className="px-3 py-2 text-left font-semibold text-slate-700">Column</th>
                <th className="px-3 py-2 text-right font-semibold text-slate-700">Mean / Std (ddof=1)</th>
                <th className="px-3 py-2 text-right font-semibold text-slate-700">Max |Z-score|</th>
                <th className="px-3 py-2 text-right font-semibold text-slate-700">Z Hits</th>
                <th className="px-3 py-2 text-right font-semibold text-slate-700">IQR Fences</th>
                <th className="px-3 py-2 text-right font-semibold text-slate-700">IQR Hits</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {anomalies.columnSummaries.map((s) => {
                const masked =
                  s.iqrFlaggedIndices.length > 0 && s.zScoreFlaggedIndices.length === 0;
                return (
                  <tr key={s.column} className={masked ? "bg-amber-50/40" : ""}>
                    <td className="px-3 py-2 font-mono font-semibold text-slate-900">
                      {s.column}
                      {masked && (
                        <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 font-sans text-[10px] font-semibold text-amber-800">
                          Masking
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 text-right font-mono text-slate-600">
                      {fmt(s.mean)} / {fmt(s.stdSample)}
                    </td>
                    <td className="px-3 py-2 text-right font-mono font-semibold text-slate-800">
                      {s.maxAbsZScore.toFixed(2)}
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-slate-700">
                      {s.zScoreFlaggedIndices.length}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 text-right font-mono text-slate-600">
                      [{fmt(s.lowerFence)}, {fmt(s.upperFence)}]
                    </td>
                    <td className="px-3 py-2 text-right font-mono font-semibold text-red-700">
                      {s.iqrFlaggedIndices.length}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Charts */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="mb-2 flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Box Plot (IQR View)</h3>
              <p className="text-xs text-slate-500">All values plotted against quartiles & fences.</p>
            </div>
            <select
              value={activeCol}
              onChange={(e) => setSelectedCol(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700"
            >
              {cols.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <PlotlyChart
            data={boxData}
            layout={{ height: 300, margin: { l: 58, r: 20, t: 16, b: 36 } }}
          />
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Anomaly Scatter Plot</h3>
              <p className="text-xs text-slate-500">Red diamonds are rows flagged by any detector.</p>
            </div>
            <div className="flex gap-1.5">
              <select
                value={activeX}
                onChange={(e) => setXCol(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs text-slate-700"
              >
                {cols.map((c) => (
                  <option key={c} value={c}>X: {c}</option>
                ))}
              </select>
              <select
                value={activeY}
                onChange={(e) => setYCol(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs text-slate-700"
              >
                {cols.map((c) => (
                  <option key={c} value={c}>Y: {c}</option>
                ))}
              </select>
            </div>
          </div>
          <PlotlyChart
            data={scatterData}
            layout={{
              height: 300,
              xaxis: { title: activeX },
              yaxis: { title: activeY },
              legend: { orientation: "h", y: 1.14 },
              margin: { l: 58, r: 20, t: 32, b: 48 },
            }}
          />
        </div>
      </div>

      {/* Flagged Rows Table */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="mb-3 flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-red-600" />
          <h3 className="text-sm font-semibold text-slate-900">
            Flagged Anomalous Rows ({anomalies.flaggedRows.length})
          </h3>
        </div>
        {anomalies.flaggedRows.length === 0 ? (
          <p className="text-xs text-slate-500">
            No anomalies detected under the current thresholds. Try lowering the Z-score or IQR sliders above.
          </p>
        ) : (
          <div className="table-scroll overflow-x-auto rounded-xl border border-slate-200">
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="bg-slate-50">
                <tr>
                  <th className="px-3 py-2 text-left font-semibold text-slate-700">Row #</th>
                  <th className="px-3 py-2 text-left font-semibold text-slate-700">Detected By</th>
                  <th className="px-3 py-2 text-right font-semibold text-slate-700">Isolation Score</th>
                  <th className="px-3 py-2 text-left font-semibold text-slate-700">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {anomalies.flaggedRows.slice(0, 100).map((row) => (
                  <tr key={row.rowIndex} className="hover:bg-red-50/30">
                    <td className="px-3 py-2 font-mono font-semibold text-slate-900">
                      #{row.rowIndex + 1}
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex flex-wrap gap-1">
                        {row.methods.map((m) => (
                          <span
                            key={m}
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              m === "Isolation Forest"
                                ? "bg-indigo-100 text-indigo-800"
                                : m === "IQR"
                                ? "bg-red-100 text-red-800"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {m}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-slate-700">
                      {row.isolationScore !== undefined
                        ? row.isolationScore.toFixed(3)
                        : "—"}
                    </td>
                    <td className="px-3 py-2 text-slate-600">
                      {row.details.join(" • ")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function MethodCard({
  label,
  count,
  sub,
  highlight = false,
}: {
  label: string;
  count: number;
  sub: string;
  highlight?: boolean;
}) {
  return (
    <div
      className={`rounded-2xl border p-4 ${
        highlight
          ? "border-red-200 bg-red-50/60"
          : "border-slate-200 bg-white"
      }`}
    >
      <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
        {label}
      </div>
      <div
        className={`mt-1.5 text-2xl font-bold ${
          highlight ? "text-red-700" : "text-slate-900"
        }`}
      >
        {count}
      </div>
      <p className="mt-0.5 text-xs text-slate-500">{sub}</p>
    </div>
  );
}

function fmt(n: number): string {
  if (!Number.isFinite(n)) return "—";
  if (Math.abs(n) >= 1000) return n.toLocaleString("en-US", { maximumFractionDigits: 1 });
  return n.toFixed(2).replace(/\.00$/, "");
}
