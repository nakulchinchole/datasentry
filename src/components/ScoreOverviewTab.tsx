"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Database,
  FileWarning,
  SlidersHorizontal,
  ArrowUpRight,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

import PlotlyChart from "./PlotlyChart";

import type {
  AnalysisResult,
  ScoringWeights,
} from "@/lib/datasentry/types";

interface ScoreOverviewTabProps {
  result: AnalysisResult;
  weights: ScoringWeights;
  onWeightsChange: (w: ScoringWeights) => void;
}

export default function ScoreOverviewTab({
  result,
  weights,
  onWeightsChange,
}: ScoreOverviewTabProps) {
  const [showWeightEditor, setShowWeightEditor] = useState(false);

  const { dataset, quality, score, anomalies } = result;

  const scoreColor =
    score.overall >= 90
      ? "#C5A477"
      : score.overall >= 75
        ? "#E2B879"
        : "#D98D7D";

  const radius = 58;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - score.overall / 100);

  const missingChartData = useMemo(() => {
    const entries = Object.entries(quality.missingByColumn)
      .sort((a, b) => b[1] - a[1]);

    return [
      {
        type: "bar",
        x: entries.map(([col]) => col),
        y: entries.map(([, count]) => count),
        marker: {
          color: "#B69B75",
          cornerradius: 5,
        },
        hovertemplate:
          "<b>%{x}</b><br>Missing: %{y} rows<extra></extra>",
      },
    ];
  }, [quality.missingByColumn]);

  const dimensionChartData = useMemo(
    () => [
      {
        type: "bar",
        orientation: "h" as const,
        y: score.dimensions.map((d) => d.label).reverse(),
        x: score.dimensions.map((d) => d.rawPct).reverse(),
        marker: {
          color: "#315F4D",
          cornerradius: 5,
        },
        text: score.dimensions
          .map((d) => `${d.rawPct.toFixed(1)}%`)
          .reverse(),
        textposition: "auto",
        hovertemplate: "<b>%{y}</b>: %{x:.2f}%<extra></extra>",
      },
    ],
    [score.dimensions]
  );

  const dupSet = useMemo(
    () => new Set(quality.duplicateRowIndices),
    [quality.duplicateRowIndices]
  );

  const anomSet = useMemo(
    () => new Set(anomalies.combinedFlaggedIndices),
    [anomalies.combinedFlaggedIndices]
  );

  const invalidCellSet = useMemo(() => {
    const set = new Set<string>();

    for (const iss of quality.invalidFormatIssues) {
      set.add(`${iss.rowIndex}:${iss.column}`);
    }

    return set;
  }, [quality.invalidFormatIssues]);

  const previewRows = dataset.rows.slice(0, 20);

  const totalWeight =
    weights.completeness +
    weights.uniqueness +
    weights.validity +
    weights.anomalyFree;

  const issueTotal =
    quality.missingCells +
    quality.duplicateRowCount +
    quality.invalidFormatCount +
    anomalies.combinedFlaggedIndices.length;

  return (
    <div className="space-y-8">

      {/* DASHBOARD INTRODUCTION */}
      <section className="relative overflow-hidden rounded-[4px]">
        <div className="relative z-10 flex flex-wrap items-end justify-between gap-5 py-3">
          <div>
            <div className="mb-3 flex items-center gap-3">
              <span className="h-px w-8 bg-[#B69B75]" />
              <span className="text-[10px] font-semibold uppercase tracking-[0.24em] text-[#947A58]">
                Intelligence summary
              </span>
            </div>

            <h1 className="font-serif text-3xl font-medium tracking-tight text-[#202A23] sm:text-4xl lg:text-[42px]">
              Dataset Health Overview
            </h1>

            <p className="mt-3 max-w-xl text-sm leading-6 text-[#77776D]">
              A comprehensive view of your dataset&apos;s quality,
              consistency and statistical health.
            </p>
          </div>

          <div className="inline-flex items-center gap-2 rounded-full border border-[#D9DFD3] bg-[#F4F3E9] px-3 py-2">
            <span className="h-2 w-2 rounded-full bg-[#527B60]" />
            <span className="text-[10px] font-semibold tracking-wide text-[#48644F]">
              ANALYSIS COMPLETED
            </span>
          </div>
        </div>
      </section>

      {/* MAIN SCORE AND METRICS */}
      <section className="grid gap-5 xl:grid-cols-[0.88fr_1.5fr]">

        {/* DARK QUALITY SCORE CARD */}
        <div className="relative min-h-[390px] overflow-hidden rounded-[5px] bg-[#10372B] p-6 text-[#F7F1E5] sm:p-8">

          <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full border border-white/[0.08]" />
          <div className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full border border-white/[0.08]" />
          <div className="pointer-events-none absolute -bottom-28 -left-20 h-64 w-64 rounded-full border border-[#B69B75]/10" />

          <div className="relative z-10 flex items-start justify-between">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#C5BDAA]">
                Overall quality
              </p>
              <p className="mt-2 text-xs text-[#AAB9AC]">
                Composite health index
              </p>
            </div>

            <div className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 text-[#C9AD7F]">
              <ShieldCheck size={20} />
            </div>
          </div>

          <div className="relative z-10 mt-7 flex flex-col items-center">

            <div className="relative h-48 w-48">
              <svg
                viewBox="0 0 144 144"
                className="h-full w-full -rotate-90"
              >
                <circle
                  cx="72"
                  cy="72"
                  r={radius}
                  fill="none"
                  stroke="rgba(255,255,255,0.12)"
                  strokeWidth="7"
                />

                <circle
                  cx="72"
                  cy="72"
                  r={radius}
                  fill="none"
                  stroke={scoreColor}
                  strokeWidth="7"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                  className="transition-all duration-1000"
                />
              </svg>

              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span
                  className="font-serif text-[46px] font-medium tracking-tight"
                  style={{ color: scoreColor }}
                >
                  {score.overall.toFixed(1)}
                </span>
                <span className="mt-1 text-[9px] font-medium tracking-[0.2em] text-[#B8C2B7]">
                  OUT OF 100
                </span>
              </div>
            </div>

            <div className="mt-2 flex items-center gap-3">
              <span className="border border-[#B69B75]/50 bg-[#B69B75]/15 px-3 py-1.5 text-[10px] font-bold tracking-wider text-[#D9C29D]">
                GRADE {score.grade}
              </span>

              <span className="text-sm font-medium text-[#F4EFE4]">
                {score.statusLabel}
              </span>
            </div>

            <button
              onClick={() => setShowWeightEditor((v) => !v)}
              className="mt-7 inline-flex items-center gap-2 border border-white/20 px-4 py-2.5 text-[10px] font-semibold tracking-wide text-[#F1EBDD] transition hover:border-[#C5A477] hover:bg-white/[0.06]"
            >
              <SlidersHorizontal size={14} />
              {showWeightEditor
                ? "CLOSE SCORE SETTINGS"
                : "CONFIGURE SCORE WEIGHTS"}
            </button>
          </div>

          <div className="relative z-10 mt-7 border-t border-white/10 pt-4 text-center">
            <p className="text-[9px] uppercase tracking-[0.2em] text-[#9EAEA1]">
              Powered by DataSentry Intelligence
            </p>
          </div>
        </div>

        {/* METRIC CARDS */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

          <KpiCard
            icon={<Database size={19} />}
            label="Dataset dimensions"
            value={`${dataset.rowCount.toLocaleString()} × ${dataset.columnCount}`}
            sub={`${quality.totalCells.toLocaleString()} total data cells`}
            tone="neutral"
            index="01"
          />

          <KpiCard
            icon={<FileWarning size={19} />}
            label="Missing values"
            value={quality.missingCells.toLocaleString()}
            sub={`${quality.missingPct.toFixed(1)}% of all cells`}
            tone={quality.missingCells > 0 ? "warn" : "ok"}
            index="02"
          />

          <KpiCard
            icon={<Copy size={19} />}
            label="Duplicate records"
            value={quality.duplicateRowCount.toLocaleString()}
            sub={`${(
              (quality.duplicateRowCount /
                Math.max(1, dataset.rowCount)) *
              100
            ).toFixed(1)}% exact repeats`}
            tone={quality.duplicateRowCount > 0 ? "warn" : "ok"}
            index="03"
          />

          <KpiCard
            icon={<AlertTriangle size={19} />}
            label="Anomalous records"
            value={anomalies.combinedFlaggedIndices.length.toLocaleString()}
            sub={`Invalid format cells: ${quality.invalidFormatCount}`}
            tone={
              anomalies.combinedFlaggedIndices.length > 0 ||
              quality.invalidFormatCount > 0
                ? "bad"
                : "ok"
            }
            index="04"
          />

        </div>
      </section>

      {/* WEIGHT EDITOR */}
      {showWeightEditor && (
        <section className="border border-[#DDD4C2] bg-[#F8F3E9] p-5 sm:p-6">

          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center bg-[#E9E3D5] text-[#315F4D]">
                <SlidersHorizontal size={18} />
              </div>

              <div>
                <h3 className="font-serif text-lg text-[#25362C]">
                  Scoring configuration
                </h3>
                <p className="mt-1 text-xs text-[#77776D]">
                  Adjust the contribution of each quality dimension.
                </p>
              </div>
            </div>

            <button
              onClick={() =>
                onWeightsChange({
                  completeness: 30,
                  uniqueness: 25,
                  validity: 25,
                  anomalyFree: 20,
                })
              }
              className="border border-[#D7CCB8] bg-[#FCF9F1] px-3 py-2 text-xs font-semibold text-[#315F4D] transition hover:bg-white"
            >
              Reset defaults
            </button>
          </div>

          <p className="mb-4 text-[11px] text-[#77776D]">
            Current weight total: {totalWeight}%. Weights are normalized
            automatically during scoring.
          </p>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {(
              [
                ["completeness", "Completeness"],
                ["uniqueness", "Uniqueness"],
                ["validity", "Validity"],
                ["anomalyFree", "Anomaly-free"],
              ] as const
            ).map(([key, label]) => (
              <label
                key={key}
                className="border border-[#E4DCCB] bg-[#FCF9F1] p-4"
              >
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#4C5750]">
                    {label}
                  </span>
                  <span className="text-sm font-bold text-[#315F4D]">
                    {weights[key]}%
                  </span>
                </div>

                <input
                  type="range"
                  min={0}
                  max={60}
                  value={weights[key]}
                  onChange={(e) =>
                    onWeightsChange({
                      ...weights,
                      [key]: Number(e.target.value),
                    })
                  }
                  className="w-full accent-[#315F4D]"
                />
              </label>
            ))}
          </div>
        </section>
      )}

      {/* QUALITY PILLARS */}
      <section>
        <div className="mb-5 flex items-end justify-between">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#947A58]">
              Quality breakdown
            </p>
            <h3 className="mt-2 font-serif text-2xl text-[#202A23]">
              The four quality pillars
            </h3>
          </div>
          <Sparkles size={19} className="text-[#B69B75]" />
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {score.dimensions.map((d, index) => {
            const color =
              d.rawPct >= 95
                ? "#527B60"
                : d.rawPct >= 85
                  ? "#B69B75"
                  : "#B65D51";

            return (
              <div
                key={d.key}
                className="border border-[#E5DCCB] bg-[#F8F3E9] p-5 transition duration-300 hover:-translate-y-1 hover:shadow-lg hover:shadow-[#173B3A]/5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#77776D]">
                    {d.label}
                  </span>

                  <span className="bg-[#EDE7DA] px-2 py-1 text-[9px] font-semibold text-[#6D705F]">
                    {d.weightPct.toFixed(0)}% weight
                  </span>
                </div>

                <div className="mt-6 flex items-end justify-between">
                  <span className="font-serif text-[34px] text-[#25362C]">
                    {d.rawPct.toFixed(2)}
                    <span className="ml-0.5 text-base text-[#898879]">%</span>
                  </span>

                  <span
                    className="mb-1 flex items-center gap-1 text-[10px] font-semibold"
                    style={{ color }}
                  >
                    <ArrowUpRight size={13} />
                    {d.weightedPoints.toFixed(2)} pts
                  </span>
                </div>

                <p className="mt-2 text-[11px] text-[#898879]">
                  {d.numerator.toLocaleString()} /{" "}
                  {d.denominator.toLocaleString()} clean
                </p>

                <div className="mt-5 h-[4px] overflow-hidden bg-[#E8E2D5]">
                  <div
                    className="h-full transition-all duration-700"
                    style={{
                      width: `${Math.min(100, d.rawPct)}%`,
                      backgroundColor: color,
                    }}
                  />
                </div>

                <div className="mt-3 flex items-center justify-between text-[9px] uppercase tracking-wider text-[#999383]">
                  <span>Dimension 0{index + 1}</span>
                  <span>
                    {d.rawPct >= 95
                      ? "Strong"
                      : d.rawPct >= 85
                        ? "Moderate"
                        : "Needs attention"}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* ANALYTICAL CHARTS */}
      <section>
        <div className="mb-5">
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#947A58]">
            Analytical insights
          </p>
          <h3 className="mt-2 font-serif text-2xl text-[#202A23]">
            Understand your dataset
          </h3>
        </div>

        <div className="grid gap-5 xl:grid-cols-2">

          <div className="min-w-0 border border-[#E5DCCB] bg-[#F8F3E9] p-5 sm:p-6">
            <div className="mb-2 flex items-start justify-between">
              <div>
                <h3 className="font-serif text-lg text-[#25362C]">
                  Quality dimensions
                </h3>
                <p className="mt-1 text-[11px] text-[#898879]">
                  Performance across each quality pillar
                </p>
              </div>

              <span className="border border-[#D8DDCE] px-2 py-1 text-[9px] font-semibold tracking-wider text-[#527B60]">
                SCORE
              </span>
            </div>

            <PlotlyChart
              data={dimensionChartData}
              layout={{
                height: 270,
                paper_bgcolor: "rgba(0,0,0,0)",
                plot_bgcolor: "rgba(0,0,0,0)",
                font: {
                  family: "DM Sans, sans-serif",
                  color: "#77776D",
                  size: 11,
                },
                xaxis: {
                  range: [0, 105],
                  title: "Score (%)",
                  gridcolor: "#E8E1D5",
                  zeroline: false,
                },
                yaxis: {
                  gridcolor: "rgba(0,0,0,0)",
                },
                margin: {
                  l: 120,
                  r: 25,
                  t: 15,
                  b: 45,
                },
                showlegend: false,
              }}
            />
          </div>

          <div className="min-w-0 border border-[#E5DCCB] bg-[#F8F3E9] p-5 sm:p-6">
            <div className="mb-2 flex items-start justify-between">
              <div>
                <h3 className="font-serif text-lg text-[#25362C]">
                  Missing values by column
                </h3>
                <p className="mt-1 text-[11px] text-[#898879]">
                  Distribution of incomplete records
                </p>
              </div>

              <span className="border border-[#E6D8C4] px-2 py-1 text-[9px] font-semibold tracking-wider text-[#A17C4D]">
                MISSING DATA
              </span>
            </div>

            <PlotlyChart
              data={missingChartData}
              layout={{
                height: 270,
                paper_bgcolor: "rgba(0,0,0,0)",
                plot_bgcolor: "rgba(0,0,0,0)",
                font: {
                  family: "DM Sans, sans-serif",
                  color: "#77776D",
                  size: 11,
                },
                yaxis: {
                  title: "Missing rows",
                  rangemode: "tozero",
                  gridcolor: "#E8E1D5",
                  zeroline: false,
                },
                xaxis: {
                  gridcolor: "rgba(0,0,0,0)",
                },
                margin: {
                  l: 48,
                  r: 20,
                  t: 15,
                  b: 65,
                },
                showlegend: false,
              }}
            />
          </div>
        </div>
      </section>

      {/* DATASET PREVIEW */}
      <section className="overflow-hidden border border-[#E5DCCB] bg-[#F8F3E9]">

        <div className="border-b border-[#E5DCCB] p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#947A58]">
                Raw data inspection
              </p>

              <h3 className="mt-2 font-serif text-2xl text-[#202A23]">
                Dataset preview
              </h3>

              <p className="mt-1 text-[11px] text-[#898879]">
                Showing {previewRows.length} of{" "}
                {dataset.rowCount.toLocaleString()} records
              </p>
            </div>

            <div className="flex flex-wrap gap-2 text-[9px] font-semibold">
              <span className="bg-[#F1E7CF] px-2 py-1 text-[#986F2D]">
                Missing
              </span>
              <span className="bg-[#F3E2DC] px-2 py-1 text-[#A84F47]">
                Invalid
              </span>
              <span className="bg-[#EAE3EF] px-2 py-1 text-[#77558D]">
                Duplicate
              </span>
              <span className="bg-[#F4E2DF] px-2 py-1 text-[#B94B45]">
                Anomaly
              </span>
            </div>
          </div>
        </div>

        <div className="table-scroll overflow-x-auto">
          <table className="min-w-full divide-y divide-[#E5DCCB] text-xs">
            <thead className="bg-[#EFE9DC]">
              <tr>
                <th className="px-4 py-3 text-left text-[9px] font-semibold uppercase tracking-wider text-[#77776D]">
                  Row
                </th>

                <th className="px-4 py-3 text-left text-[9px] font-semibold uppercase tracking-wider text-[#77776D]">
                  Status
                </th>

                {dataset.columns.map((col) => (
                  <th
                    key={col}
                    className="whitespace-nowrap px-4 py-3 text-left text-[9px] font-semibold uppercase tracking-wider text-[#526057]"
                  >
                    {col}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody className="divide-y divide-[#EAE3D7]">
              {previewRows.map((row, rIdx) => {
                const isDup = dupSet.has(rIdx);
                const isAnom = anomSet.has(rIdx);

                return (
                  <tr
                    key={rIdx}
                    className={`transition hover:bg-[#F0EBDD] ${
                      isAnom
                        ? "bg-[#F9EFEB]"
                        : isDup
                          ? "bg-[#F1ECF4]"
                          : "bg-[#F8F3E9]"
                    }`}
                  >
                    <td className="px-4 py-3 font-mono text-[#898879]">
                      {String(rIdx + 1).padStart(2, "0")}
                    </td>

                    <td className="whitespace-nowrap px-4 py-3">
                      {!isDup && !isAnom ? (
                        <span className="inline-flex items-center gap-1.5 text-[#527B60]">
                          <CheckCircle2 size={13} />
                          <span className="text-[10px] font-semibold">
                            Clean
                          </span>
                        </span>
                      ) : (
                        <div className="flex gap-1">
                          {isDup && (
                            <span className="bg-[#EAE3EF] px-1.5 py-1 text-[9px] font-bold text-[#77558D]">
                              DUP
                            </span>
                          )}

                          {isAnom && (
                            <span className="bg-[#F4E2DF] px-1.5 py-1 text-[9px] font-bold text-[#B94B45]">
                              ANOM
                            </span>
                          )}
                        </div>
                      )}
                    </td>

                    {dataset.columns.map((col) => {
                      const val = row[col];
                      const isMissing =
                        val === null || val === undefined;

                      const isInvalid = invalidCellSet.has(
                        `${rIdx}:${col}`
                      );

                      return (
                        <td
                          key={col}
                          className={`whitespace-nowrap px-4 py-3 font-mono text-[11px] ${
                            isMissing
                              ? "bg-[#F1E7CF] font-semibold italic text-[#986F2D]"
                              : isInvalid
                                ? "bg-[#F3E2DC] font-semibold text-[#A84F47]"
                                : "text-[#526057]"
                          }`}
                        >
                          {isMissing
                            ? "MISSING"
                            : dataset.rawRows[rIdx][col]}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="border-t border-[#E5DCCB] bg-[#F2ECDF] px-5 py-3">
          <p className="text-[10px] text-[#898879]">
            Data preview · Problematic records and cells are highlighted automatically.
          </p>
        </div>
      </section>

      {/* SUMMARY FOOTNOTE */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#DED5C5] pt-5">
        <p className="text-[10px] tracking-wide text-[#898879]">
          DATASET: {dataset.fileName}
        </p>
        <p className="text-[10px] tracking-wide text-[#898879]">
          {issueTotal.toLocaleString()} detected issue indicators
        </p>
      </div>

    </div>
  );
}


/* METRIC CARD */

function KpiCard({
  icon,
  label,
  value,
  sub,
  tone = "neutral",
  index,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub: string;
  tone?: "neutral" | "ok" | "warn" | "bad";
  index: string;
}) {
  const styles = {
    neutral: {
      icon: "bg-[#EAE8DC] text-[#315F4D]",
      dot: "bg-[#315F4D]",
      border: "border-[#E5DCCB]",
    },
    ok: {
      icon: "bg-[#E7EDE2] text-[#527B60]",
      dot: "bg-[#527B60]",
      border: "border-[#DCE2D5]",
    },
    warn: {
      icon: "bg-[#F1E8D7] text-[#A17C4D]",
      dot: "bg-[#B69B75]",
      border: "border-[#E8DDC9]",
    },
    bad: {
      icon: "bg-[#F2E4DE] text-[#B65D51]",
      dot: "bg-[#B65D51]",
      border: "border-[#EAD8D1]",
    },
  };

  const current = styles[tone];

  return (
    <div
      className={`flex min-h-[180px] flex-col justify-between border bg-[#F8F3E9] p-5 transition duration-300 hover:-translate-y-1 hover:shadow-lg hover:shadow-[#173B3A]/5 ${current.border}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.13em] text-[#77776D]">
            {label}
          </p>
          <p className="mt-2 text-[9px] tracking-wider text-[#A09A89]">
            DATA INDICATOR
          </p>
        </div>

        <div className={`flex h-10 w-10 shrink-0 items-center justify-center ${current.icon}`}>
          {icon}
        </div>
      </div>

      <div>
        <div className="flex items-center gap-2">
          <span className="font-serif text-[34px] text-[#25362C]">
            {value}
          </span>
          <span className={`h-1.5 w-1.5 rounded-full ${current.dot}`} />
        </div>

        <p className="mt-1 text-[11px] text-[#898879]">
          {sub}
        </p>

        <div className="mt-4 flex items-center justify-between border-t border-[#E9E2D5] pt-3">
          <span className="text-[9px] font-semibold tracking-wider text-[#A09A89]">
            METRIC {index}
          </span>
          <span className="text-[9px] font-semibold tracking-wide text-[#77776D]">
            LIVE ANALYSIS
          </span>
        </div>
      </div>
    </div>
  );
}