"use client";

import { useState } from "react";
import {
  Download,
  FileCode2,
  FileJson,
  FileSpreadsheet,
  FileText,
  Lightbulb,
} from "lucide-react";
import {
  downloadExcelReport,
  downloadFlaggedCsv,
  downloadHtmlReport,
  downloadJsonReport,
} from "@/lib/datasentry/reports";
import type { AnalysisResult, Recommendation } from "@/lib/datasentry/types";

export default function RecommendationsExportTab({
  result,
}: {
  result: AnalysisResult;
}) {
  const [filter, setFilter] = useState<"All" | Recommendation["priority"]>("All");
  const [exportingExcel, setExportingExcel] = useState(false);

  const visibleRecs =
    filter === "All"
      ? result.recommendations
      : result.recommendations.filter((r) => r.priority === filter);

  const counts = {
    All: result.recommendations.length,
    Critical: result.recommendations.filter((r) => r.priority === "Critical").length,
    Warning: result.recommendations.filter((r) => r.priority === "Warning").length,
    Info: result.recommendations.filter((r) => r.priority === "Info").length,
  };

  return (
    <div className="space-y-6">
      {/* Downloadable Reports Panel */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="mb-4 flex items-center gap-2">
          <Download className="h-4 w-4 text-brand-600" />
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Downloadable Quality & Anomaly Reports
            </h3>
            <p className="text-xs text-slate-500">
              Export your complete DataSentry findings directly from the browser.
            </p>
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <button
            onClick={async () => {
              setExportingExcel(true);
              try {
                await downloadExcelReport(result);
              } finally {
                setExportingExcel(false);
              }
            }}
            disabled={exportingExcel}
            className="flex flex-col items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 text-left transition hover:bg-emerald-100/70 disabled:opacity-60"
          >
            <FileSpreadsheet className="h-5 w-5 text-emerald-700" />
            <div>
              <div className="text-xs font-bold text-emerald-900">
                {exportingExcel ? "Building .xlsx..." : "Excel Workbook (.xlsx)"}
              </div>
              <p className="mt-0.5 text-[11px] text-emerald-700">
                Multi-sheet report with styled headers (Overview, Profile, Anomalies, Drift, Tips).
              </p>
            </div>
          </button>

          <button
            onClick={() => downloadHtmlReport(result)}
            className="flex flex-col items-start gap-2 rounded-xl border border-brand-200 bg-brand-50/60 p-4 text-left transition hover:bg-brand-100/70"
          >
            <FileCode2 className="h-5 w-5 text-brand-700" />
            <div>
              <div className="text-xs font-bold text-brand-900">
                Executive Report (.html)
              </div>
              <p className="mt-0.5 text-[11px] text-brand-700">
                Standalone printable HTML report you can share or save as PDF from any browser.
              </p>
            </div>
          </button>

          <button
            onClick={() => downloadFlaggedCsv(result)}
            className="flex flex-col items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/60 p-4 text-left transition hover:bg-amber-100/70"
          >
            <FileText className="h-5 w-5 text-amber-700" />
            <div>
              <div className="text-xs font-bold text-amber-900">
                Flagged Rows (.csv)
              </div>
              <p className="mt-0.5 text-[11px] text-amber-700">
                Only rows with missing, duplicate, invalid, or anomaly tags plus exact reasons.
              </p>
            </div>
          </button>

          <button
            onClick={() => downloadJsonReport(result)}
            className="flex flex-col items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-left transition hover:bg-slate-100"
          >
            <FileJson className="h-5 w-5 text-slate-700" />
            <div>
              <div className="text-xs font-bold text-slate-900">
                Full Payload (.json)
              </div>
              <p className="mt-0.5 text-[11px] text-slate-600">
                Machine-readable metrics, scores, profiles, and drift stats for pipelines.
              </p>
            </div>
          </button>
        </div>
      </section>

      {/* Intelligent Recommendations */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Lightbulb className="h-4 w-4 text-amber-500" />
            <h3 className="text-sm font-semibold text-slate-900">
              Intelligent Recommendations ({visibleRecs.length})
            </h3>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(["All", "Critical", "Warning", "Info"] as const).map((lvl) => (
              <button
                key={lvl}
                onClick={() => setFilter(lvl)}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                  filter === lvl
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {lvl} ({counts[lvl]})
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-3">
          {visibleRecs.map((rec) => {
            const borderColor =
              rec.priority === "Critical"
                ? "border-l-red-600 bg-red-50/30"
                : rec.priority === "Warning"
                ? "border-l-amber-500 bg-amber-50/30"
                : "border-l-brand-500 bg-brand-50/20";
            const badgeColor =
              rec.priority === "Critical"
                ? "bg-red-100 text-red-800"
                : rec.priority === "Warning"
                ? "bg-amber-100 text-amber-800"
                : "bg-brand-100 text-brand-800";
            return (
              <div
                key={rec.id}
                className={`rounded-xl border border-slate-200 border-l-4 p-4 ${borderColor}`}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${badgeColor}`}
                  >
                    {rec.priority}
                  </span>
                  <span className="rounded bg-slate-200/70 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                    {rec.category}
                  </span>
                  <h4 className="text-sm font-semibold text-slate-900">
                    {rec.title}
                  </h4>
                </div>
                <p className="mt-1.5 text-xs text-slate-600">{rec.detail}</p>
                <p className="mt-2 rounded-lg bg-white/80 px-3 py-2 text-xs text-slate-800">
                  <strong className="text-slate-900">Recommended Action:</strong>{" "}
                  {rec.action}
                </p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
