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
      ? "#39866B"
      : score.overall >= 75
      ? "#C17B55"
      : "#B94B45";

  const radius = 57;
  const circumference = 2 * Math.PI * radius;
  const dashOffset =
    circumference * (1 - score.overall / 100);

  const missingChartData = useMemo(() => {
    const entries = Object.entries(
      quality.missingByColumn
    ).sort((a, b) => b[1] - a[1]);

    return [
      {
        type: "bar",
        x: entries.map(([col]) => col),
        y: entries.map(([, count]) => count),
        marker: {
          color: entries.map(([, count]) =>
            count > 0 ? "#C17B55" : "#DCE5DE"
          ),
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
          color: score.dimensions
            .map((d) =>
              d.rawPct >= 95
                ? "#39866B"
                : d.rawPct >= 85
                ? "#C17B55"
                : "#B94B45"
            )
            .reverse(),
          cornerradius: 5,
        },
        text: score.dimensions
          .map((d) => `${d.rawPct.toFixed(1)}%`)
          .reverse(),
        textposition: "auto",
        hovertemplate:
          "<b>%{y}</b>: %{x:.2f}%<extra></extra>",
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

  return (
    <div className="space-y-7">

      {/* INTRODUCTION */}
      <div className="flex flex-wrap items-end justify-between gap-4">

        <div>
          <div className="mb-2 flex items-center gap-2">
            <span className="h-px w-7 bg-[#C17B55]" />
            <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#A66C4C]">
              Intelligence summary
            </span>
          </div>

          <h2 className="text-2xl font-bold tracking-tight text-[#252B29] sm:text-3xl">
            Dataset health overview
          </h2>

          <p className="mt-2 max-w-xl text-sm leading-6 text-[#777F79]">
            A consolidated view of your dataset&apos;s quality,
            consistency and statistical health.
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-full border border-[#DCE8DE] bg-[#EDF4EE] px-3 py-2">
          <ShieldCheck size={15} className="text-[#39866B]" />
          <span className="text-[11px] font-semibold text-[#326B55]">
            Analysis completed
          </span>
        </div>

      </div>

      {/* SCORE AND KPI SECTION */}
      <section className="grid gap-5 xl:grid-cols-[0.85fr_1.65fr]">

        {/* MAIN SCORE PANEL */}
        <div className="relative overflow-hidden rounded-[24px] border border-[#DFE5DC] bg-white p-6 sm:p-8">

          <div className="absolute -right-12 -top-12 h-40 w-40 rounded-full border border-[#E8EEE8]" />
          <div className="absolute -right-5 -top-5 h-28 w-28 rounded-full border border-[#EDF1EB]" />

          <div className="relative">

            <div className="flex items-center justify-between">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#777F79]">
                  Overall quality
                </p>

                <p className="mt-1 text-xs text-[#A0A79F]">
                  Composite health index
                </p>
              </div>

              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EDF4EE] text-[#39866B]">
                <ShieldCheck size={20} />
              </div>
            </div>

            <div className="mt-8 flex flex-col items-center">

              <div className="relative h-44 w-44">

                <svg
                  viewBox="0 0 144 144"
                  className="h-full w-full -rotate-90"
                >
                  <circle
                    cx="72"
                    cy="72"
                    r={radius}
                    fill="none"
                    stroke="#EDF0EB"
                    strokeWidth="8"
                  />

                  <circle
                    cx="72"
                    cy="72"
                    r={radius}
                    fill="none"
                    stroke={scoreColor}
                    strokeWidth="8"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={dashOffset}
                    className="transition-all duration-700"
                  />
                </svg>

                <div className="absolute inset-0 flex flex-col items-center justify-center">

                  <span
                    className="text-[42px] font-bold tracking-[-0.06em]"
                    style={{ color: scoreColor }}
                  >
                    {score.overall.toFixed(1)}
                  </span>

                  <span className="mt-[-3px] text-[11px] font-medium text-[#929A92]">
                    OUT OF 100
                  </span>

                </div>

              </div>

              <div className="mt-4 flex items-center gap-2">

                <span className="rounded-md bg-[#173B3A] px-3 py-1 text-[11px] font-bold text-white">
                  GRADE {score.grade}
                </span>

                <span className="text-sm font-semibold text-[#252B29]">
                  {score.statusLabel}
                </span>

              </div>

              <button
                onClick={() =>
                  setShowWeightEditor((v) => !v)
                }
                className="mt-6 inline-flex items-center gap-2 rounded-lg border border-[#E3E6DF] px-4 py-2.5 text-xs font-semibold text-[#24635B] transition hover:border-[#AFC9B8] hover:bg-[#F3F7F2]"
              >
                <SlidersHorizontal size={14} />

                {showWeightEditor
                  ? "Close score settings"
                  : "Configure score weights"}
              </button>

            </div>

          </div>
        </div>

        {/* KPI GRID */}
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

      {/* SCORE WEIGHT EDITOR */}
      {showWeightEditor && (
        <section className="rounded-2xl border border-[#DCE6DC] bg-[#EDF3EC] p-5 sm:p-6">

          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">

            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#24635B]">
                <SlidersHorizontal size={18} />
              </div>

              <div>
                <h3 className="text-sm font-bold text-[#252B29]">
                  Scoring configuration
                </h3>

                <p className="mt-1 text-xs text-[#777F79]">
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
              className="rounded-lg border border-[#C9D9CA] bg-white px-3 py-2 text-xs font-semibold text-[#24635B] hover:bg-[#F7FAF6]"
            >
              Reset defaults
            </button>

          </div>

          <p className="mb-4 text-[11px] text-[#777F79]">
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
                className="rounded-xl border border-[#E3E6DF] bg-white p-4"
              >

                <div className="mb-3 flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#4C5750]">
                    {label}
                  </span>

                  <span className="text-sm font-bold text-[#24635B]">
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
                  className="w-full accent-[#24635B]"
                />

              </label>

            ))}

          </div>

        </section>
      )}

      {/* QUALITY DIMENSIONS */}
      <section>

        <div className="mb-4 flex items-end justify-between">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#A66C4C]">
              Quality breakdown
            </p>

            <h3 className="mt-1 text-lg font-bold text-[#252B29]">
              The four quality pillars
            </h3>
          </div>

          <Sparkles size={18} className="text-[#C17B55]" />
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">

          {score.dimensions.map((d, index) => {

            const color =
              d.rawPct >= 95
                ? "#39866B"
                : d.rawPct >= 85
                ? "#C17B55"
                : "#B94B45";

            return (
              <div
                key={d.key}
                className="group rounded-2xl border border-[#E3E6DF] bg-white p-5 transition duration-200 hover:-translate-y-0.5 hover:border-[#C9D9CA] hover:shadow-md hover:shadow-[#173B3A]/5"
              >

                <div className="flex items-center justify-between">

                  <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#777F79]">
                    {d.label}
                  </span>

                  <span className="rounded-md bg-[#F2F4F0] px-2 py-1 text-[10px] font-semibold text-[#68736B]">
                    {d.weightPct.toFixed(0)}% weight
                  </span>

                </div>

                <div className="mt-5 flex items-end justify-between">

                  <span className="text-[30px] font-bold tracking-[-0.05em] text-[#252B29]">
                    {d.rawPct.toFixed(2)}
                    <span className="ml-0.5 text-base font-medium text-[#929A92]">
                      %
                    </span>
                  </span>

                  <span
                    className="mb-1 flex items-center gap-1 text-[10px] font-bold"
                    style={{ color }}
                  >
                    <ArrowUpRight size={13} />
                    +{d.weightedPoints.toFixed(2)} pts
                  </span>

                </div>

                <p className="mt-2 text-[11px] text-[#929A92]">
                  {d.numerator.toLocaleString()} /{" "}
                  {d.denominator.toLocaleString()} clean
                </p>

                <div className="mt-5 h-[5px] overflow-hidden rounded-full bg-[#EEF1EC]">

                  <div
                    className="h-full rounded-full transition-all duration-700"
                    style={{
                      width: `${Math.min(100, d.rawPct)}%`,
                      backgroundColor: color,
                    }}
                  />

                </div>

                <div className="mt-3 flex items-center justify-between text-[10px] text-[#A0A79F]">
                  <span>DIMENSION 0{index + 1}</span>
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

      {/* CHARTS */}
      <section>

        <div className="mb-4">
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#A66C4C]">
            Analytical insights
          </p>

          <h3 className="mt-1 text-lg font-bold text-[#252B29]">
            Understand your dataset
          </h3>
        </div>

        <div className="grid gap-5 xl:grid-cols-2">

          <div className="min-w-0 rounded-2xl border border-[#E3E6DF] bg-white p-5 sm:p-6">

            <div className="mb-2 flex items-start justify-between">
              <div>
                <h3 className="text-sm font-bold text-[#252B29]">
                  Quality dimensions
                </h3>

                <p className="mt-1 text-[11px] text-[#929A92]">
                  Performance across each quality pillar
                </p>
              </div>

              <span className="rounded-md bg-[#EDF4EE] px-2 py-1 text-[10px] font-bold text-[#39866B]">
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
                  color: "#777F79",
                  size: 11,
                },
                xaxis: {
                  range: [0, 105],
                  title: "Score (%)",
                  gridcolor: "#EDF0EB",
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

          <div className="min-w-0 rounded-2xl border border-[#E3E6DF] bg-white p-5 sm:p-6">

            <div className="mb-2 flex items-start justify-between">
              <div>
                <h3 className="text-sm font-bold text-[#252B29]">
                  Missing values by column
                </h3>

                <p className="mt-1 text-[11px] text-[#929A92]">
                  Distribution of incomplete records
                </p>
              </div>

              <span className="rounded-md bg-[#F8EFE8] px-2 py-1 text-[10px] font-bold text-[#A66C4C]">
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
                  color: "#777F79",
                  size: 11,
                },
                yaxis: {
                  title: "Missing rows",
                  rangemode: "tozero",
                  gridcolor: "#EDF0EB",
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

      {/* DATA PREVIEW */}
      <section className="overflow-hidden rounded-2xl border border-[#E3E6DF] bg-white">

        <div className="border-b border-[#E9ECE6] p-5 sm:p-6">

          <div className="flex flex-wrap items-center justify-between gap-4">

            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#A66C4C]">
                Raw data inspection
              </p>

              <h3 className="mt-1 text-lg font-bold text-[#252B29]">
                Dataset preview
              </h3>

              <p className="mt-1 text-[11px] text-[#929A92]">
                Showing {previewRows.length} of{" "}
                {dataset.rowCount.toLocaleString()} records
              </p>
            </div>

            <div className="flex flex-wrap gap-2 text-[10px] font-semibold">

              <span className="rounded-md bg-[#F8F0DF] px-2 py-1 text-[#986F2D]">
                Missing
              </span>

              <span className="rounded-md bg-[#F9E9E7] px-2 py-1 text-[#A84F47]">
                Invalid
              </span>

              <span className="rounded-md bg-[#F0EAF5] px-2 py-1 text-[#77558D]">
                Duplicate
              </span>

              <span className="rounded-md bg-[#F8E8E7] px-2 py-1 text-[#B94B45]">
                Anomaly
              </span>

            </div>

          </div>

        </div>

        <div className="table-scroll overflow-x-auto">

          <table className="min-w-full divide-y divide-[#E9ECE6] text-xs">

            <thead className="bg-[#F6F7F3]">

              <tr>

                <th className="px-4 py-3 text-left text-[10px] font-bold uppercase tracking-wider text-[#777F79]">
                  Row
                </th>

                <th className="px-4 py-3 text-left text-[10px] font-bold uppercase tracking-wider text-[#777F79]">
                  Status
                </th>

                {dataset.columns.map((col) => (
                  <th
                    key={col}
                    className="whitespace-nowrap px-4 py-3 text-left text-[10px] font-bold uppercase tracking-wider text-[#526057]"
                  >
                    {col}
                  </th>
                ))}

              </tr>

            </thead>

            <tbody className="divide-y divide-[#F0F2ED]">

              {previewRows.map((row, rIdx) => {

                const isDup = dupSet.has(rIdx);
                const isAnom = anomSet.has(rIdx);

                return (
                  <tr
                    key={rIdx}
                    className={`transition hover:bg-[#F7F9F5] ${
                      isAnom
                        ? "bg-[#FCF3F1]"
                        : isDup
                        ? "bg-[#F7F3FA]"
                        : "bg-white"
                    }`}
                  >

                    <td className="px-4 py-3 font-mono text-[#929A92]">
                      {String(rIdx + 1).padStart(2, "0")}
                    </td>

                    <td className="whitespace-nowrap px-4 py-3">

                      {!isDup && !isAnom ? (

                        <span className="inline-flex items-center gap-1.5 text-[#39866B]">
                          <CheckCircle2 size={13} />
                          <span className="text-[10px] font-semibold">
                            Clean
                          </span>
                        </span>

                      ) : (

                        <div className="flex gap-1">

                          {isDup && (
                            <span className="rounded bg-[#F0EAF5] px-1.5 py-1 text-[9px] font-bold text-[#77558D]">
                              DUP
                            </span>
                          )}

                          {isAnom && (
                            <span className="rounded bg-[#F8E8E7] px-1.5 py-1 text-[9px] font-bold text-[#B94B45]">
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
                              ? "bg-[#F8F0DF] font-semibold italic text-[#986F2D]"
                              : isInvalid
                              ? "bg-[#F9E9E7] font-semibold text-[#A84F47]"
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

        <div className="border-t border-[#E9ECE6] bg-[#FAFBF8] px-5 py-3">
          <p className="text-[10px] text-[#929A92]">
            Data preview · Problematic records and cells are highlighted automatically.
          </p>
        </div>

      </section>

    </div>
  );
}


/* KPI CARD */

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
      border: "border-[#E3E6DF]",
      icon: "bg-[#EDF4EE] text-[#24635B]",
      dot: "bg-[#24635B]",
    },
    ok: {
      border: "border-[#D8E8DE]",
      icon: "bg-[#EDF4EE] text-[#39866B]",
      dot: "bg-[#39866B]",
    },
    warn: {
      border: "border-[#EEE1CD]",
      icon: "bg-[#F8F0DF] text-[#B27A36]",
      dot: "bg-[#C17B55]",
    },
    bad: {
      border: "border-[#EED9D6]",
      icon: "bg-[#F9E9E7] text-[#B94B45]",
      dot: "bg-[#B94B45]",
    },
  };

  const current = styles[tone];

  return (
    <div
      className={`flex min-h-[160px] flex-col justify-between rounded-2xl border bg-white p-5 transition duration-200 hover:-translate-y-0.5 hover:shadow-md hover:shadow-[#173B3A]/5 ${current.border}`}
    >

      <div className="flex items-start justify-between">

        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#777F79]">
            {label}
          </p>

          <p className="mt-1 text-[9px] text-[#A0A79F]">
            DATA INDICATOR
          </p>
        </div>

        <div
          className={`flex h-9 w-9 items-center justify-center rounded-xl ${current.icon}`}
        >
          {icon}
        </div>

      </div>

      <div>

        <div className="flex items-center gap-2">

          <span className="text-[29px] font-bold tracking-[-0.05em] text-[#252B29]">
            {value}
          </span>

          <span className={`h-1.5 w-1.5 rounded-full ${current.dot}`} />

        </div>

        <p className="mt-1 text-[11px] text-[#929A92]">
          {sub}
        </p>

        <div className="mt-4 flex items-center justify-between border-t border-[#F0F2ED] pt-3">
          <span className="text-[9px] font-bold tracking-wider text-[#A0A79F]">
            METRIC {index}
          </span>

          <span className="text-[9px] font-semibold text-[#777F79]">
            LIVE ANALYSIS
          </span>
        </div>

      </div>

    </div>
  );
}