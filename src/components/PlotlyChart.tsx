"use client";

import { useEffect, useRef } from "react";
import type { PlotlyConfig, PlotlyLayout, PlotlyTrace } from "plotly.js-dist-min";

interface PlotlyChartProps {
  data: PlotlyTrace[];
  layout?: PlotlyLayout;
  config?: PlotlyConfig;
  className?: string;
}

export default function PlotlyChart({
  data,
  layout,
  config,
  className = "w-full",
}: PlotlyChartProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let active = true;
    let resizeObserver: ResizeObserver | null = null;
    let plotlyLib: typeof import("plotly.js-dist-min").default | null = null;
    const node = containerRef.current;
    if (!node) return;

    (async () => {
      const mod = await import("plotly.js-dist-min");
      if (!active || !containerRef.current) return;
      plotlyLib = mod.default;

      const mergedLayout: PlotlyLayout = {
        paper_bgcolor: "rgba(0,0,0,0)",
        plot_bgcolor: "rgba(0,0,0,0)",
        font: { family: "Inter, system-ui, sans-serif", color: "#334155", size: 12 },
        margin: { l: 48, r: 20, t: 36, b: 48 },
        ...layout,
      };

      const mergedConfig: PlotlyConfig = {
        responsive: true,
        displaylogo: false,
        modeBarButtonsToRemove: ["lasso2d", "select2d", "autoScale2d"],
        ...config,
      };

      await plotlyLib.react(containerRef.current, data, mergedLayout, mergedConfig);

      if (typeof ResizeObserver !== "undefined" && containerRef.current) {
        resizeObserver = new ResizeObserver(() => {
          if (containerRef.current && plotlyLib) {
            plotlyLib.Plots.resize(containerRef.current);
          }
        });
        resizeObserver.observe(containerRef.current);
      }
    })();

    return () => {
      active = false;
      if (resizeObserver) resizeObserver.disconnect();
      if (node && plotlyLib) {
        plotlyLib.purge(node);
      }
    };
  }, [data, layout, config]);

  return <div ref={containerRef} className={className} />;
}
