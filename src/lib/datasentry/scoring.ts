import type {
  AnomalyDetectionResult,
  ParsedDataset,
  QualityAssessment,
  QualityDimension,
  QualityScore,
  ScoringWeights,
} from "./types";

export const DEFAULT_SCORING_WEIGHTS: ScoringWeights = {
  completeness: 30,
  uniqueness: 25,
  validity: 25,
  anomalyFree: 20,
};

function getGrade(score: number): {
  grade: QualityScore["grade"];
  statusLabel: string;
} {
  if (score >= 95) return { grade: "A+", statusLabel: "Excellent" };
  if (score >= 90) return { grade: "A", statusLabel: "Good — minor fixes recommended" };
  if (score >= 80) return { grade: "B", statusLabel: "Fair — review flagged issues" };
  if (score >= 70) return { grade: "C", statusLabel: "Needs cleaning before modeling" };
  if (score >= 55) return { grade: "D", statusLabel: "Poor — significant issues found" };
  return { grade: "F", statusLabel: "Critical — do not use without remediation" };
}

export function calculateQualityScore(
  dataset: ParsedDataset,
  quality: QualityAssessment,
  anomalies: AnomalyDetectionResult,
  weights: ScoringWeights = DEFAULT_SCORING_WEIGHTS
): QualityScore {
  const totalWeight =
    weights.completeness +
    weights.uniqueness +
    weights.validity +
    weights.anomalyFree;

  const norm = totalWeight > 0 ? totalWeight : 100;
  const wComp = (weights.completeness / norm) * 100;
  const wUniq = (weights.uniqueness / norm) * 100;
  const wVal = (weights.validity / norm) * 100;
  const wAnom = (weights.anomalyFree / norm) * 100;

  const compRaw =
    quality.totalCells > 0
      ? (quality.nonMissingCells / quality.totalCells) * 100
      : 100;

  const uniqueRows = Math.max(0, dataset.rowCount - quality.duplicateRowCount);
  const uniqRaw =
    dataset.rowCount > 0 ? (uniqueRows / dataset.rowCount) * 100 : 100;

  const validCells = Math.max(
    0,
    quality.nonMissingCells - quality.invalidFormatCount
  );
  const valRaw =
    quality.nonMissingCells > 0
      ? (validCells / quality.nonMissingCells) * 100
      : 100;

  const anomalyFreeRows = Math.max(
    0,
    dataset.rowCount - anomalies.combinedFlaggedIndices.length
  );
  const anomRaw =
    dataset.rowCount > 0 ? (anomalyFreeRows / dataset.rowCount) * 100 : 100;

  const dimensions: QualityDimension[] = [
    {
      key: "completeness",
      label: "Completeness",
      rawPct: round2(compRaw),
      weightPct: round2(wComp),
      weightedPoints: round2((compRaw * wComp) / 100),
      numerator: quality.nonMissingCells,
      denominator: quality.totalCells,
      description: "Percentage of cells containing non-missing values.",
    },
    {
      key: "uniqueness",
      label: "Uniqueness",
      rawPct: round2(uniqRaw),
      weightPct: round2(wUniq),
      weightedPoints: round2((uniqRaw * wUniq) / 100),
      numerator: uniqueRows,
      denominator: dataset.rowCount,
      description: "Percentage of rows that are not exact duplicates.",
    },
    {
      key: "validity",
      label: "Validity",
      rawPct: round2(valRaw),
      weightPct: round2(wVal),
      weightedPoints: round2((valRaw * wVal) / 100),
      numerator: validCells,
      denominator: quality.nonMissingCells,
      description: "Percentage of non-missing cells matching inferred formats.",
    },
    {
      key: "anomalyFree",
      label: "Anomaly-Free Rate",
      rawPct: round2(anomRaw),
      weightPct: round2(wAnom),
      weightedPoints: round2((anomRaw * wAnom) / 100),
      numerator: anomalyFreeRows,
      denominator: dataset.rowCount,
      description: "Percentage of rows not flagged by anomaly detectors.",
    },
  ];

  const overall = round2(
    dimensions.reduce((acc, d) => acc + d.weightedPoints, 0)
  );
  const { grade, statusLabel } = getGrade(overall);

  return {
    overall: Math.max(0, Math.min(100, overall)),
    grade,
    statusLabel,
    dimensions,
  };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
