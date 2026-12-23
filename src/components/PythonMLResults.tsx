"use client";

import { useMemo, useState } from "react";
import {
  Brain,
  CheckCircle2,
  Search,
  AlertTriangle,
  ShieldCheck,
  Database,
} from "lucide-react";

interface MLAnalysisResult {
  success: boolean;
  filename: string;
  total_rows: number;
  total_columns: number;
  features_used: number;
  anomaly_count: number;
  normal_count: number;
  anomaly_percentage: number;
  model: string;
  records: Record<string, unknown>[];
}

interface PythonMLResultsProps {
  result: MLAnalysisResult | null;
  loading: boolean;
  error: string | null;
}

export default function PythonMLResults({
  result,
  loading,
  error,
}: PythonMLResultsProps) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");

  const filteredRecords = useMemo(() => {
    if (!result) return [];

    return result.records.filter((record) => {
      const status = String(record.anomaly ?? "Normal");

      const matchesFilter =
        filter === "All" ||
        (filter === "Anomalies" && status === "Anomaly") ||
        (filter === "Normal" && status === "Normal");

      const matchesSearch = Object.values(record)
        .join(" ")
        .toLowerCase()
        .includes(search.toLowerCase());

      return matchesFilter && matchesSearch;
    });
  }, [result, search, filter]);

  if (loading) {
    return (
      <div className="mb-6 rounded-2xl border border-[#D8E4DA] bg-white p-6">
        <p className="text-sm font-bold text-[#24635B]">
          Python ML analysis running...
        </p>
        <p className="mt-2 text-xs text-slate-500">
          Isolation Forest is analyzing your uploaded dataset.
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-5">
        <div className="flex items-center gap-2 text-sm font-bold text-red-700">
          <AlertTriangle size={18} />
          Python ML engine unavailable
        </div>
        <p className="mt-2 text-xs text-red-600">{error}</p>
        <p className="mt-2 text-xs text-red-600">
          Browser-based analysis remains available.
        </p>
      </div>
    );
  }

  if (!result) return null;

  return (
    <div className="mb-7 space-y-5">
      {/* Header */}
      <div className="rounded-2xl border border-[#D8E4DA] bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#EAF1EB] text-[#24635B]">
              <Brain size={25} />
            </div>

            <div>
              <h3 className="text-base font-bold text-[#252B29]">
                Python ML Analysis
              </h3>
              <p className="mt-1 text-xs text-[#777F79]">
                Powered by {result.model}
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EAF1EB] px-3 py-2 text-xs font-semibold text-[#24635B]">
            <CheckCircle2 size={14} />
            Analysis complete
          </span>
        </div>

        {/* Summary cards */}
        <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <SummaryCard
            label="Total Records"
            value={result.total_rows}
            icon={<Database size={17} />}
            color="neutral"
          />

          <SummaryCard
            label="Anomalies Found"
            value={result.anomaly_count}
            icon={<AlertTriangle size={17} />}
            color="red"
          />

          <SummaryCard
            label="Normal Records"
            value={result.normal_count}
            icon={<ShieldCheck size={17} />}
            color="green"
          />

          <SummaryCard
            label="Anomaly Rate"
            value={`${Number(result.anomaly_percentage).toFixed(1)}%`}
            icon={<Brain size={17} />}
            color="neutral"
          />
        </div>

        <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 border-t border-[#E3E6DF] pt-4 text-xs text-[#777F79]">
          <span>
            Features used:{" "}
            <strong className="text-[#252B29]">{result.features_used}</strong>
          </span>
          <span>
            Total columns:{" "}
            <strong className="text-[#252B29]">{result.total_columns}</strong>
          </span>
          <span>
            Model: <strong className="text-[#252B29]">{result.model}</strong>
          </span>
        </div>
      </div>

      {/* Results table */}
      <div className="overflow-hidden rounded-2xl border border-[#E3E6DF] bg-white">
        <div className="border-b border-[#E3E6DF] p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-[#252B29]">
                Record-Level ML Results
              </h3>
              <p className="mt-1 text-xs text-[#777F79]">
                Search, filter and inspect individual predictions.
              </p>
            </div>

            <span className="rounded-lg bg-[#EAF1EB] px-3 py-2 text-xs font-semibold text-[#24635B]">
              {filteredRecords.length} records
            </span>
          </div>

          <div className="mt-4 flex flex-col gap-3 sm:flex-row">
            <div className="relative min-w-0 flex-1">
              <Search
                size={16}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search records..."
                className="w-full rounded-xl border border-[#E3E6DF] bg-[#FAFBF8] py-2.5 pl-9 pr-3 text-xs outline-none focus:border-[#39866B]"
              />
            </div>

            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              className="rounded-xl border border-[#E3E6DF] bg-white px-3 py-2.5 text-xs font-medium text-[#39433D] outline-none"
            >
              <option value="All">All records</option>
              <option value="Anomalies">Anomalies only</option>
              <option value="Normal">Normal only</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-[#E3E6DF] text-xs">
            <thead className="bg-[#F5F6F2]">
              <tr>
                <th className="whitespace-nowrap px-4 py-3 text-left font-bold text-[#59645D]">
                  Record
                </th>
                <th className="whitespace-nowrap px-4 py-3 text-left font-bold text-[#59645D]">
                  Status
                </th>
                <th className="whitespace-nowrap px-4 py-3 text-right font-bold text-[#59645D]">
                  Anomaly Score
                </th>
                <th className="min-w-[240px] px-4 py-3 text-left font-bold text-[#59645D]">
                  Explanation
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-[#EDF0EA]">
              {filteredRecords.map((record, index) => {
                const isAnomaly = record.anomaly === "Anomaly";
                const score = Number(record.anomaly_score);
                const explanation = Array.isArray(record.explanation)
                  ? record.explanation.join(" · ")
                  : String(record.explanation ?? "No unusual pattern reported");

                const identifier =
                  record.transaction_id ??
                  record.id ??
                  record.customer_name ??
                  `Record ${index + 1}`;

                return (
                  <tr
                    key={`${String(identifier)}-${index}`}
                    className={
                      isAnomaly
                        ? "bg-red-50/50 hover:bg-red-50"
                        : "hover:bg-[#F8FAF6]"
                    }
                  >
                    <td className="whitespace-nowrap px-4 py-3 font-semibold text-[#252B29]">
                      {String(identifier)}
                    </td>

                    <td className="px-4 py-3">
                      {isAnomaly ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-1 font-semibold text-red-700">
                          <AlertTriangle size={12} />
                          Anomaly
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#EAF1EB] px-2.5 py-1 font-semibold text-[#24635B]">
                          <CheckCircle2 size={12} />
                          Normal
                        </span>
                      )}
                    </td>

                    <td className="whitespace-nowrap px-4 py-3 text-right font-mono font-semibold text-[#39433D]">
                      {Number.isFinite(score) ? score.toFixed(6) : "—"}
                    </td>

                    <td className="px-4 py-3 leading-5 text-[#68736B]">
                      {explanation || "No unusual pattern reported"}
                    </td>
                  </tr>
                );
              })}

              {filteredRecords.length === 0 && (
                <tr>
                  <td
                    colSpan={4}
                    className="px-4 py-10 text-center text-xs text-slate-500"
                  >
                    No matching records found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="border-t border-[#E3E6DF] bg-[#FAFBF8] px-5 py-3 text-[10px] leading-5 text-[#777F79]">
          Anomaly scores are model decision scores, not probabilities.
          The Isolation Forest classification depends on the configured
          contamination setting.
        </div>
      </div>
    </div>
  );
}

function SummaryCard({
  label,
  value,
  icon,
  color,
}: {
  label: string;
  value: string | number;
  icon: React.ReactNode;
  color: "neutral" | "red" | "green";
}) {
  const styles = {
    neutral: "bg-[#F5F6F2] text-[#252B29]",
    red: "bg-red-50 text-red-700",
    green: "bg-[#EAF1EB] text-[#24635B]",
  };

  return (
    <div className={`rounded-xl p-4 ${styles[color]}`}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium opacity-70">{label}</p>
        <span className="opacity-70">{icon}</span>
      </div>
      <p className="mt-3 text-2xl font-bold">{value}</p>
    </div>
  );
}