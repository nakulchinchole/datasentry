export type CellValue = string | number | boolean | null;

export type RawRow = Record<string, CellValue>;

export type InferredColumnType = "numeric" | "date" | "boolean" | "categorical";

export interface ParsedDataset {
  fileName: string;
  fileSizeBytes: number;
  rowCount: number;
  columnCount: number;
  columns: string[];
  rows: RawRow[];
  rawRows: Record<string, string>[];
}

export interface ScoringWeights {
  completeness: number; // e.g., 30
  uniqueness: number; // e.g., 25
  validity: number; // e.g., 25
  anomalyFree: number; // e.g., 20
}

export interface DetectionConfig {
  zScoreThreshold: number; // default 3.0
  iqrMultiplier: number; // default 1.5
  isolationTrees: number; // default 100
  isolationContamination: number; // 0.01 - 0.3, default 0.05 (auto-clamped)
  isolationUseAuto: boolean;
  driftBins: number; // default 10
  psiModerate: number; // default 0.1
  psiSignificant: number; // default 0.25
  ksAlpha: number; // default 0.05
  deduplicateBeforeStats: boolean;
}

export interface ColumnProfile {
  name: string;
  inferredType: InferredColumnType;
  totalCount: number;
  nonMissingCount: number;
  missingCount: number;
  missingPct: number;
  uniqueCount: number;
  uniquePct: number;
  sampleValues: string[];
  // Numeric stats (when inferredType === 'numeric')
  mean?: number;
  median?: number;
  std?: number;
  min?: number;
  max?: number;
  q1?: number;
  q3?: number;
  iqr?: number;
  skewness?: number;
  histogram?: { edges: number[]; counts: number[] };
  // Categorical stats
  topValues?: { value: string; count: number; pct: number }[];
  // Date stats
  minDate?: string;
  maxDate?: string;
}

export interface InvalidFormatIssue {
  rowIndex: number; // 0-based
  column: string;
  rawValue: string;
  expectedType: InferredColumnType;
  reason: string;
}

export interface QualityAssessment {
  totalCells: number;
  missingCells: number;
  nonMissingCells: number;
  missingPct: number;
  missingByColumn: Record<string, number>;
  missingRowIndices: number[];
  duplicateRowCount: number;
  duplicateRowIndices: number[]; // indices of duplicate copies (not first occurrence)
  duplicateGroups: { originalIndex: number; duplicateIndices: number[] }[];
  invalidFormatCount: number;
  invalidFormatIssues: InvalidFormatIssue[];
  invalidByColumn: Record<string, number>;
  constantColumns: string[];
  highCardinalityColumns: string[];
  highMissingColumns: string[];
  negativeNumericColumns: { column: string; count: number; min: number }[];
}

export interface QualityDimension {
  key: keyof ScoringWeights;
  label: string;
  rawPct: number;
  weightPct: number;
  weightedPoints: number;
  numerator: number;
  denominator: number;
  description: string;
}

export interface QualityScore {
  overall: number;
  grade: "A+" | "A" | "B" | "C" | "D" | "F";
  statusLabel: string;
  dimensions: QualityDimension[];
}

export interface NumericAnomalyColumnSummary {
  column: string;
  count: number;
  mean: number;
  stdSample: number;
  stdPopulation: number;
  q1: number;
  q3: number;
  iqr: number;
  lowerFence: number;
  upperFence: number;
  zScoreFlaggedIndices: number[];
  iqrFlaggedIndices: number[];
  maxAbsZScore: number;
  maxAbsZScoreRowIndex: number | null;
  maxAbsZScoreValue: number | null;
  zScoreThreshold: number;
  iqrMultiplier: number;
}

export interface FlaggedAnomalyRow {
  rowIndex: number;
  methods: ("Z-score" | "IQR" | "Isolation Forest")[];
  details: string[];
  isolationScore?: number;
  zScoreHits: { column: string; value: number; zScore: number }[];
  iqrHits: { column: string; value: number; fence: string }[];
  rowData: RawRow;
}

export interface AnomalyDetectionResult {
  numericColumnsUsed: string[];
  columnSummaries: NumericAnomalyColumnSummary[];
  isolationScores: number[]; // aligned with dataset.rows
  isolationFlaggedIndices: number[];
  isolationThresholdUsed: number;
  isolationSkippedReason?: string;
  zScoreFlaggedIndices: number[];
  iqrFlaggedIndices: number[];
  combinedFlaggedIndices: number[];
  flaggedRows: FlaggedAnomalyRow[];
}

export type DriftSeverity = "None" | "Moderate" | "Significant";

export interface ColumnDriftResult {
  column: string;
  inferredType: InferredColumnType;
  referenceCount: number;
  currentCount: number;
  psi: number | null;
  psiSeverity: DriftSeverity;
  ksStatistic: number | null;
  ksPValue: number | null;
  ksDrifted: boolean;
  jsDivergence: number | null; // base-2 bounded [0, 1]
  jsDistance: number | null; // sqrt(JSD) matching scipy.spatial.distance.jensenshannon
  overallSeverity: DriftSeverity;
  labels: string[];
  referenceProportions: number[];
  currentProportions: number[];
  summary: string;
}

export interface DriftReport {
  referenceFileName: string;
  currentFileName: string;
  commonColumns: string[];
  referenceOnlyColumns: string[];
  currentOnlyColumns: string[];
  significantCount: number;
  moderateCount: number;
  stableCount: number;
  overallStatus: DriftSeverity;
  columns: ColumnDriftResult[];
}

export interface Recommendation {
  id: string;
  priority: "Critical" | "Warning" | "Info";
  category:
    | "Completeness"
    | "Uniqueness"
    | "Validity"
    | "Anomalies"
    | "Drift"
    | "Schema";
  title: string;
  detail: string;
  action: string;
  affectedColumn?: string;
}

export interface AnalysisResult {
  dataset: ParsedDataset;
  profiles: ColumnProfile[];
  quality: QualityAssessment;
  score: QualityScore;
  anomalies: AnomalyDetectionResult;
  drift: DriftReport | null;
  recommendations: Recommendation[];
  config: DetectionConfig;
  weights: ScoringWeights;
  generatedAt: string;
}
