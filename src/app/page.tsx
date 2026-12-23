"use client";

import { useMemo, useState } from "react";
import {
  Activity,
  BarChart3,
  ClipboardCheck,
  FileSpreadsheet,
  GitCompare,
  LayoutDashboard,
  Lightbulb,
  ShieldCheck,
  Database,
  Menu,
  X,
} from "lucide-react";

import LandingPage from "@/components/landing/LandingPage";
import MountainBackground from "@/components/MountainBackground";

import AnomaliesTab from "@/components/AnomaliesTab";
import PythonMLResults from "@/components/PythonMLResults";
import DriftTab from "@/components/DriftTab";
import ProfilingTab from "@/components/ProfilingTab";
import QualityTab from "@/components/QualityTab";
import RecommendationsExportTab from "@/components/RecommendationsExportTab";
import ScoreOverviewTab from "@/components/ScoreOverviewTab";
import UploadPanel from "@/components/UploadPanel";

import {
  DEFAULT_DETECTION_CONFIG,
  runFullAnalysis,
} from "@/lib/datasentry/pipeline";

import {
  getEcommerceDriftDemoPair,
  getEmployeeWalkthroughDataset,
} from "@/lib/datasentry/sampleData";

import { DEFAULT_SCORING_WEIGHTS } from "@/lib/datasentry/scoring";

import type {
  DetectionConfig,
  ParsedDataset,
  ScoringWeights,
} from "@/lib/datasentry/types";

type TabId =
  | "overview"
  | "profiling"
  | "quality"
  | "anomalies"
  | "drift"
  | "recommendations";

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

const TABS: {
  id: TabId;
  label: string;
  description: string;
  icon: React.ReactNode;
}[] = [
  {
    id: "overview",
    label: "Overview",
    description: "Dataset health and score",
    icon: <LayoutDashboard size={19} />,
  },
  {
    id: "profiling",
    label: "Data Profiling",
    description: "Explore your dataset",
    icon: <BarChart3 size={19} />,
  },
  {
    id: "quality",
    label: "Quality Issues",
    description: "Missing and duplicate data",
    icon: <ClipboardCheck size={19} />,
  },
  {
    id: "anomalies",
    label: "Anomaly Detection",
    description: "Identify unusual records",
    icon: <Activity size={19} />,
  },
  {
    id: "drift",
    label: "Drift Detection",
    description: "Compare dataset changes",
    icon: <GitCompare size={19} />,
  },
  {
    id: "recommendations",
    label: "Tips & Reports",
    description: "Actions and exports",
    icon: <Lightbulb size={19} />,
  },
];

export default function HomePage() {
  const [showWorkspace, setShowWorkspace] = useState(false);

  const [currentDataset, setCurrentDataset] =
    useState<ParsedDataset | null>(null);

  const [referenceDataset, setReferenceDataset] =
    useState<ParsedDataset | null>(null);

  const [config, setConfig] =
    useState<DetectionConfig>(DEFAULT_DETECTION_CONFIG);

  const [weights, setWeights] =
    useState<ScoringWeights>(DEFAULT_SCORING_WEIGHTS);

  const [activeTab, setActiveTab] = useState<TabId>("overview");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [mlResult, setMlResult] = useState<MLAnalysisResult | null>(null);
  const [mlLoading, setMlLoading] = useState(false);
  const [mlError, setMlError] = useState<string | null>(null);

  const handleCurrentFileLoaded = async (file: File) => {
    setMlResult(null);
    setMlError(null);
    setMlLoading(true);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch("http://127.0.0.1:8000/analyze", {
        method: "POST",
        body: formData,
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.detail || "Python ML analysis failed.");
      }

      setMlResult(result);
    } catch (error) {
      setMlError(
        error instanceof Error
          ? error.message
          : "Could not connect to the Python ML engine."
      );
    } finally {
      setMlLoading(false);
    }
  };

  const analysis = useMemo(() => {
    if (!currentDataset) return null;

    return runFullAnalysis(
      currentDataset,
      referenceDataset,
      config,
      weights
    );
  }, [currentDataset, referenceDataset, config, weights]);

  const loadEmployeeDemo = () => {
    setMlResult(null);
    setMlError(null);
    setReferenceDataset(null);
    setCurrentDataset(getEmployeeWalkthroughDataset());
    setActiveTab("overview");
    setMobileMenuOpen(false);
  };

  const loadDriftDemo = () => {
    setMlResult(null);
    setMlError(null);

    const pair = getEcommerceDriftDemoPair();

    setReferenceDataset(pair.reference);
    setCurrentDataset(pair.current);
    setActiveTab("overview");
    setMobileMenuOpen(false);
  };

  const selectTab = (id: TabId) => {
    setActiveTab(id);
    setMobileMenuOpen(false);
  };

  const getBadge = (id: TabId) => {
    if (!analysis) return null;

    if (id === "quality") {
      const count =
        analysis.quality.missingCells +
        analysis.quality.duplicateRowCount +
        analysis.quality.invalidFormatCount;

      return count || null;
    }

    if (id === "anomalies") {
      const browserCount =
        analysis.anomalies.combinedFlaggedIndices.length;

      return mlResult
        ? mlResult.anomaly_count || browserCount || null
        : browserCount || null;
    }

    if (id === "drift" && analysis.drift) {
      const count =
        analysis.drift.significantCount +
        analysis.drift.moderateCount;

      return count || null;
    }

    if (id === "recommendations") {
      return analysis.recommendations.length || null;
    }

    return null;
  };

  const renderMLResults = () => (
    <PythonMLResults
      result={mlResult}
      loading={mlLoading}
      error={mlError}
    />
  );

  const renderActiveTab = () => {
    if (!analysis) return null;

    switch (activeTab) {
      case "overview":
        return (
          <ScoreOverviewTab
            result={analysis}
            weights={weights}
            onWeightsChange={setWeights}
          />
        );

      case "profiling":
        return <ProfilingTab result={analysis} />;

      case "quality":
        return <QualityTab result={analysis} />;

      case "anomalies":
        return (
          <>
            {renderMLResults()}
            <AnomaliesTab
              result={analysis}
              config={config}
              onConfigChange={setConfig}
            />
          </>
        );

      case "drift":
        return (
          <DriftTab
            result={analysis}
            onReferenceLoaded={(ds) => setReferenceDataset(ds)}
            onLoadDriftDemo={loadDriftDemo}
          />
        );

      case "recommendations":
        return <RecommendationsExportTab result={analysis} />;

      default:
        return null;
    }
  };

  if (!showWorkspace) {
    return (
      <LandingPage onExplore={() => setShowWorkspace(true)} />
    );
  }

  return (
    <div className="ds-app-background min-h-screen text-[var(--heading)]">
      {/* Mobile header */}
      <header className="ds-topbar sticky top-0 z-50 flex h-[68px] items-center justify-between px-5 lg:hidden">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EBD9B9] text-[#092B23]">
            <ShieldCheck size={21} />
          </div>

          <div>
            <h1 className="text-base font-bold tracking-tight">
              DataSentry
            </h1>
            <p className="text-[10px] text-[#C7C5B5]">
              Intelligent Data Quality
            </p>
          </div>
        </div>

        <button
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="ds-topbar-button rounded-xl p-2"
          aria-label="Toggle navigation"
        >
          {mobileMenuOpen ? <X size={21} /> : <Menu size={21} />}
        </button>
      </header>

      <div className="flex min-h-screen">
        {/* Sidebar */}
        <aside
          className={`ds-sidebar fixed inset-y-0 left-0 z-40 flex w-[265px] flex-col transition-transform duration-300 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
            mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          <div className="ds-sidebar-brand flex h-[88px] shrink-0 items-center gap-3 px-6">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#F3E7CE] text-[#092B23]">
              <ShieldCheck size={24} />
            </div>

            <div>
              <h1 className="text-xl font-bold tracking-tight">
                DataSentry
              </h1>
              <p className="mt-0.5 text-[10px] font-medium tracking-[0.12em] text-[#B8C5B4]">
                INTELLIGENT DATA QUALITY
              </p>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-4 py-7">
            <p className="ds-sidebar-label mb-4 px-3">
              Workspace
            </p>

            <nav className="space-y-1.5">
              {TABS.map((tab) => {
                const active = activeTab === tab.id;
                const badge = getBadge(tab.id);

                return (
                  <button
                    key={tab.id}
                    onClick={() => selectTab(tab.id)}
                    className={`ds-sidebar-link w-full ${
                      active ? "active" : ""
                    }`}
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg">
                      {tab.icon}
                    </span>

                    <span className="min-w-0 flex-1">
                      <span className="block text-[13px] font-semibold">
                        {tab.label}
                      </span>
                      <span className="mt-0.5 block text-[10px] opacity-70">
                        {tab.description}
                      </span>
                    </span>

                    {badge !== null && (
                      <span
                        className={`rounded-md px-2 py-1 text-[10px] font-bold ${
                          active
                            ? "bg-[#DCC9A8] text-[#26392C]"
                            : "bg-white/10 text-[#E8DCC5]"
                        }`}
                      >
                        {badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            {!analysis && (
              <div className="mt-10">
                <p className="ds-sidebar-label mb-4 px-3">
                  Get Started
                </p>

                <button
                  onClick={loadEmployeeDemo}
                  className="ds-sidebar-link w-full"
                >
                  <Database size={18} />
                  Employee Demo
                </button>

                <button
                  onClick={loadDriftDemo}
                  className="ds-sidebar-link w-full"
                >
                  <GitCompare size={18} />
                  Drift Demo
                </button>
              </div>
            )}
          </div>

          <div className="border-t border-white/10 p-5">
            <div className="rounded-xl border border-white/10 bg-white/5 p-4">
              <div className="flex items-center gap-2">
                <span
                  className={`h-2 w-2 rounded-full ${
                    mlError ? "bg-red-400" : "bg-[#79C5A2]"
                  }`}
                />
                <span className="text-xs font-semibold text-white">
                  {mlError
                    ? "Browser Engine Active"
                    : "Analysis Engine Active"}
                </span>
              </div>

              <p className="mt-2 text-[10px] leading-relaxed text-[#B8C9C2]">
                Browser analysis with Python-powered machine learning for uploaded files.
              </p>
            </div>

            <p className="mt-5 text-center text-[10px] text-[#9DB7AC]">
              DataSentry · Data Intelligence
            </p>
          </div>
        </aside>

        {mobileMenuOpen && (
          <button
            className="fixed inset-0 z-30 bg-black/40 lg:hidden"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation"
          />
        )}

        {/* Main workspace */}
        <main className="relative min-w-0 flex-1 overflow-hidden">
          <MountainBackground />

          {/* Desktop topbar */}
          <header className="ds-topbar sticky top-0 z-30 hidden h-[76px] items-center justify-between px-8 backdrop-blur lg:flex">
            <div>
              <p className="text-[10px] font-medium tracking-[0.14em] text-[#C5C4B3]">
                DATA INTELLIGENCE / WORKSPACE
              </p>

              <h2 className="mt-1 text-lg font-semibold tracking-tight text-[#F5EFE3]">
                {analysis
                  ? TABS.find((tab) => tab.id === activeTab)?.label
                  : "Welcome to DataSentry"}
              </h2>
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={() => setShowWorkspace(false)}
                className="ds-topbar-button rounded-xl px-3 py-2 text-xs font-semibold"
              >
                ← Home
              </button>

              <div className="mr-2 flex items-center gap-2 text-xs text-[#D5D3C5]">
                <span
                  className={`h-2 w-2 rounded-full ${
                    mlError ? "bg-amber-400" : "bg-[#79C5A2]"
                  }`}
                />
                {mlLoading
                  ? "Python ML processing"
                  : mlError
                    ? "Browser analysis active"
                    : "Engine operational"}
              </div>

              {analysis && (
                <UploadPanel
                  compact
                  currentDataset={currentDataset}
                  referenceDataset={referenceDataset}
                  onCurrentLoaded={(ds) => {
                    setCurrentDataset(ds);
                    setActiveTab("overview");
                  }}
                  onReferenceLoaded={(ds) => {
                    setReferenceDataset(ds);
                    if (ds) setActiveTab("drift");
                  }}
                  onCurrentFileLoaded={handleCurrentFileLoaded}
                  onLoadEmployeeDemo={loadEmployeeDemo}
                  onLoadDriftDemo={loadDriftDemo}
                />
              )}
            </div>
          </header>

          {/* Main content */}
          <div className="relative z-10 mx-auto w-full max-w-[1500px] px-5 py-7 sm:px-8 lg:px-10 lg:py-9">
            {!analysis ? (
              <div className="mx-auto max-w-5xl py-8 lg:py-14">
                <div className="mb-10 max-w-3xl">
                  <p className="ds-eyebrow mb-4">
                    Privacy-first data intelligence
                  </p>

                  <h1 className="ds-heading-serif text-4xl leading-tight text-[#F8F1E5] sm:text-5xl lg:text-6xl">
                    Turn messy data into{" "}
                    <span className="text-[#E5C99B]">
                      reliable intelligence.
                    </span>
                  </h1>

                  <p className="mt-5 max-w-2xl text-sm leading-7 text-[#F0E9D9] sm:text-base">
                    Upload your dataset and uncover data quality issues,
                    unusual patterns, and distribution changes with
                    intelligent analysis tools.
                  </p>
                </div>

                <div className="mb-10">
                  <UploadPanel
                    currentDataset={currentDataset}
                    referenceDataset={referenceDataset}
                    onCurrentLoaded={(ds) => {
                      setCurrentDataset(ds);
                      setActiveTab("overview");
                    }}
                    onReferenceLoaded={(ds) => setReferenceDataset(ds)}
                    onCurrentFileLoaded={handleCurrentFileLoaded}
                    onLoadEmployeeDemo={loadEmployeeDemo}
                    onLoadDriftDemo={loadDriftDemo}
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-7">
                {/* Compact dataset identity - replaces the large horizontal bar */}
                <div className="flex justify-end">
                  <div className="inline-flex max-w-full items-center gap-3 rounded-full border border-[#E5DAC7] bg-[#F8F3E9]/90 px-3 py-2 shadow-sm backdrop-blur-sm">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#E8E5DD] text-[#174C3D]">
                      <FileSpreadsheet size={14} />
                    </span>

                    <div className="min-w-0">
                      <p className="max-w-[220px] truncate text-xs font-semibold text-[#26392C]">
                        {analysis.dataset.fileName}
                      </p>
                      <p className="text-[10px] text-[#858579]">
                        {analysis.dataset.rowCount.toLocaleString()} rows
                        {" · "}
                        {analysis.dataset.columnCount} columns
                      </p>
                    </div>

                    <button
                      onClick={() => {
                        setCurrentDataset(null);
                        setReferenceDataset(null);
                        setMlResult(null);
                        setMlError(null);
                      }}
                      aria-label="Close dataset"
                      title="Close dataset"
                      className="ml-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[#858579] transition hover:bg-[#F0E3D8] hover:text-[#A94F43]"
                    >
                      <X size={15} />
                    </button>
                  </div>
                </div>

                <div className="lg:hidden">
                  <UploadPanel
                    compact
                    currentDataset={currentDataset}
                    referenceDataset={referenceDataset}
                    onCurrentLoaded={(ds) => {
                      setCurrentDataset(ds);
                      setActiveTab("overview");
                    }}
                    onReferenceLoaded={(ds) => {
                      setReferenceDataset(ds);
                      if (ds) setActiveTab("drift");
                    }}
                    onCurrentFileLoaded={handleCurrentFileLoaded}
                    onLoadEmployeeDemo={loadEmployeeDemo}
                    onLoadDriftDemo={loadDriftDemo}
                  />
                </div>

                {/* Section heading */}
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <p className="ds-eyebrow">
                      Dataset analysis
                    </p>

                    <h1 className="ds-heading-serif mt-1 text-3xl text-[#25251F] sm:text-4xl">
                      {TABS.find((tab) => tab.id === activeTab)?.label}
                    </h1>

                    <p className="mt-2 text-xs text-[#77776D]">
                      Insights and diagnostics for your uploaded dataset.
                    </p>
                  </div>

                  <div className="flex items-center gap-2 rounded-lg bg-[#E5EBDD] px-3 py-2 text-xs font-semibold text-[#345B42]">
                    <span className="h-2 w-2 rounded-full bg-[#54805C]" />
                    Analysis complete
                  </div>
                </div>

                <section className="min-w-0">
                  {renderActiveTab()}
                </section>
              </div>
            )}
          </div>

          <footer className="relative z-10 border-t border-[#E5DAC7] bg-[#F8F3E9]/90 px-6 py-5 text-center text-[11px] text-[#77776D]">
            DataSentry
            <span className="mx-2 text-[#B69B75]">·</span>
            Intelligent Data Quality & Anomaly Detection
            <span className="mx-2 text-[#B69B75]">·</span>
            Browser Analysis + Python ML
          </footer>
        </main>
      </div>
    </div>
  );
}