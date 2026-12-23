import { detectAnomalies } from "./anomaly";
import { detectDataDrift } from "./drift";
import { profileDataset } from "./profiling";
import { assessDataQuality } from "./quality";
import { generateRecommendations } from "./recommendations";
import { calculateQualityScore, DEFAULT_SCORING_WEIGHTS } from "./scoring";
import type {
  AnalysisResult,
  DetectionConfig,
  ParsedDataset,
  ScoringWeights,
} from "./types";

export const DEFAULT_DETECTION_CONFIG: DetectionConfig = {
  zScoreThreshold: 3.0,
  iqrMultiplier: 1.5,
  isolationTrees: 100,
  isolationContamination: 0.05,
  isolationUseAuto: true,
  driftBins: 8,
  psiModerate: 0.1,
  psiSignificant: 0.25,
  ksAlpha: 0.05,
  deduplicateBeforeStats: false,
};

export function runFullAnalysis(
  dataset: ParsedDataset,
  referenceDataset: ParsedDataset | null = null,
  config: DetectionConfig = DEFAULT_DETECTION_CONFIG,
  weights: ScoringWeights = DEFAULT_SCORING_WEIGHTS
): AnalysisResult {
  const profiles = profileDataset(dataset);
  const quality = assessDataQuality(dataset, profiles);
  const anomalies = detectAnomalies(
    dataset,
    profiles,
    config,
    quality.duplicateRowIndices
  );
  const score = calculateQualityScore(dataset, quality, anomalies, weights);
  const drift = referenceDataset
    ? detectDataDrift(referenceDataset, dataset, profiles, config)
    : null;
  const recommendations = generateRecommendations(
    dataset,
    profiles,
    quality,
    anomalies,
    drift
  );

  return {
    dataset,
    profiles,
    quality,
    score,
    anomalies,
    drift,
    recommendations,
    config,
    weights,
    generatedAt: new Date().toISOString(),
  };
}
