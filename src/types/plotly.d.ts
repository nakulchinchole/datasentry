declare module "plotly.js-dist-min" {
  export interface PlotlyTrace {
    type?: string;
    mode?: string;
    x?: (number | string | null)[];
    y?: (number | string | null)[];
    z?: number[][];
    name?: string;
    marker?: Record<string, unknown>;
    line?: Record<string, unknown>;
    text?: string[];
    hovertemplate?: string;
    boxpoints?: string | boolean;
    jitter?: number;
    orientation?: "h" | "v";
    fillcolor?: string;
    opacity?: number;
    [key: string]: unknown;
  }

  export interface PlotlyLayout {
    title?: string | Record<string, unknown>;
    xaxis?: Record<string, unknown>;
    yaxis?: Record<string, unknown>;
    barmode?: string;
    margin?: { l?: number; r?: number; t?: number; b?: number };
    height?: number;
    paper_bgcolor?: string;
    plot_bgcolor?: string;
    font?: Record<string, unknown>;
    legend?: Record<string, unknown>;
    showlegend?: boolean;
    shapes?: Record<string, unknown>[];
    annotations?: Record<string, unknown>[];
    [key: string]: unknown;
  }

  export interface PlotlyConfig {
    responsive?: boolean;
    displayModeBar?: boolean | "hover";
    displaylogo?: boolean;
    modeBarButtonsToRemove?: string[];
  }

  const Plotly: {
    react: (
      root: HTMLElement,
      data: PlotlyTrace[],
      layout?: PlotlyLayout,
      config?: PlotlyConfig
    ) => Promise<HTMLElement>;
    purge: (root: HTMLElement) => void;
    Plots: {
      resize: (root: HTMLElement) => void;
    };
  };
  export default Plotly;
}
