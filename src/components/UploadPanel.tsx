"use client";

import { useRef, useState } from "react";
import {
  FileSpreadsheet,
  GitCompare,
  Sparkles,
  UploadCloud,
  X,
} from "lucide-react";
import type { ParsedDataset } from "@/lib/datasentry/types";
import { parseUploadedFile } from "@/lib/datasentry/parser";

interface UploadPanelProps {
  currentDataset: ParsedDataset | null;
  referenceDataset: ParsedDataset | null;
  onCurrentLoaded: (ds: ParsedDataset) => void;
  onReferenceLoaded: (ds: ParsedDataset | null) => void;
  onCurrentFileLoaded: (file: File) => void;
  onLoadEmployeeDemo: () => void;
  onLoadDriftDemo: () => void;
  compact?: boolean;
}

export default function UploadPanel({
  currentDataset,
  referenceDataset,
  onCurrentLoaded,
  onReferenceLoaded,
  onCurrentFileLoaded,
  onLoadEmployeeDemo,
  onLoadDriftDemo,
  compact = false,
}: UploadPanelProps) {
  const currentInputRef = useRef<HTMLInputElement | null>(null);
  const refInputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState<"current" | "ref" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleFile = async (file: File, target: "current" | "ref") => {
    setError(null);
    setLoading(target);

    try {
      const ds = await parseUploadedFile(file);

      if (target === "current") {
        onCurrentLoaded(ds);
        onCurrentFileLoaded(file);
      } else {
        onReferenceLoaded(ds);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not read the uploaded file."
      );
    } finally {
      setLoading(null);
    }
  };

  if (compact) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={currentInputRef}
          type="file"
          accept=".csv,.xlsx"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleFile(f, "current");
            e.target.value = "";
          }}
        />

        <input
          ref={refInputRef}
          type="file"
          accept=".csv,.xlsx"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleFile(f, "ref");
            e.target.value = "";
          }}
        />

        <button
          onClick={() => currentInputRef.current?.click()}
          disabled={loading !== null}
          className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-brand-700 disabled:opacity-50"
        >
          <UploadCloud className="h-3.5 w-3.5" />
          {loading === "current" ? "Parsing..." : "Upload Dataset"}
        </button>

        <button
          onClick={() => refInputRef.current?.click()}
          disabled={loading !== null}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
        >
          <GitCompare className="h-3.5 w-3.5" />
          {referenceDataset ? "Replace Baseline" : "Add Baseline (Drift)"}
        </button>

        {referenceDataset && (
          <button
            onClick={() => onReferenceLoaded(null)}
            title="Remove baseline dataset"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 px-2 py-1.5 text-xs text-slate-600 hover:bg-slate-200"
          >
            <X className="h-3.5 w-3.5" />
            Clear Baseline
          </button>
        )}

        {error && (
          <span className="text-xs font-medium text-red-600">{error}</span>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const f = e.dataTransfer.files?.[0];
          if (f) handleFile(f, "current");
        }}
        onClick={() => currentInputRef.current?.click()}
        className={`cursor-pointer rounded-2xl border-2 border-dashed p-10 text-center transition ${
          dragging
            ? "border-brand-500 bg-brand-50"
            : "border-slate-300 bg-white hover:border-brand-400 hover:bg-slate-50/70"
        }`}
      >
        <input
          ref={currentInputRef}
          type="file"
          accept=".csv,.xlsx"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleFile(f, "current");
            e.target.value = "";
          }}
        />

        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
          <UploadCloud className="h-7 w-7" />
        </div>

        <h3 className="text-lg font-semibold text-slate-900">
          {loading === "current"
            ? "Parsing dataset..."
            : "Drop a CSV or Excel (.xlsx) dataset here"}
        </h3>

        <p className="mt-1.5 text-sm text-slate-500">
          Upload a dataset to analyze it using DataSentry's data quality tools
          and Python ML engine.
        </p>

        {currentDataset && (
          <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">
            <FileSpreadsheet className="h-3.5 w-3.5" />
            Loaded: {currentDataset.fileName}
          </p>
        )}
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h4 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Sparkles className="h-4 w-4 text-brand-600" />
              No file handy? Try a built-in demo dataset
            </h4>
            <p className="mt-0.5 text-xs text-slate-500">
              Explore DataSentry using curated sample datasets.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={onLoadEmployeeDemo}
              className="inline-flex items-center gap-1.5 rounded-lg border border-brand-200 bg-brand-50 px-3.5 py-2 text-xs font-semibold text-brand-700 transition hover:bg-brand-100"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              Employee Sample (10 rows)
            </button>

            <button
              onClick={onLoadDriftDemo}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
            >
              <GitCompare className="h-3.5 w-3.5" />
              E-commerce Drift Pair (140+ rows)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}