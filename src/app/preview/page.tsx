"use client";

import dynamic from "next/dynamic";

const DataCore = dynamic(
  () => import("@/components/3d/DataCore"),
  { ssr: false }
);

export default function PreviewPage() {
  return (
    <main className="min-h-screen bg-[#F5F6F2] px-6 py-12">
      <div className="mx-auto max-w-6xl">
        <p className="text-sm font-semibold uppercase tracking-[0.25em] text-[#C17B55]">
          DataSentry Intelligence
        </p>

        <div className="mt-8 grid items-center gap-8 md:grid-cols-2">
          <section>
            <h1 className="text-5xl font-semibold leading-tight text-[#173B3A]">
              Turn messy data into reliable intelligence.
            </h1>

            <p className="mt-5 max-w-lg text-lg leading-8 text-[#777F79]">
              Discover data quality issues, detect anomalies and understand
              your data with intelligent analysis.
            </p>

            <p className="mt-8 text-sm font-medium text-[#24635B]">
              INTELLIGENCE STARTS WITH TRUSTED DATA
            </p>
          </section>

          <section className="rounded-3xl border border-[#E3E6DF] bg-white/70 shadow-xl">
            <DataCore />
          </section>
        </div>
      </div>
    </main>
  );
}