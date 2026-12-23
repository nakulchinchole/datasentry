import type {
  AnomalyDetectionResult,
  ColumnProfile,
  DriftReport,
  ParsedDataset,
  QualityAssessment,
  Recommendation,
} from "./types";

export function generateRecommendations(
  dataset: ParsedDataset,
  profiles: ColumnProfile[],
  quality: QualityAssessment,
  anomalies: AnomalyDetectionResult,
  drift: DriftReport | null
): Recommendation[] {
  const recs: Recommendation[] = [];
  let counter = 1;
  const nextId = () => `rec-${counter++}`;

  // 1. Missing Values
  const profileMap = new Map(profiles.map((p) => [p.name, p]));
  const colsWithMissing = Object.entries(quality.missingByColumn)
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1]);

  if (colsWithMissing.length > 0) {
    for (const [col, count] of colsWithMissing) {
      const pct = (count / dataset.rowCount) * 100;
      const p = profileMap.get(col);
      const priority: Recommendation["priority"] =
        pct >= 25 ? "Critical" : pct >= 5 ? "Warning" : "Info";
      const strategy =
        p?.inferredType === "numeric"
          ? "Consider median imputation (robust to outliers) or verify if blank cells represent unknown values that should stay flagged."
          : p?.inferredType === "date"
          ? "Verify missing timestamps with the source system before running time-series or trend analysis."
          : "Impute with the mode (most frequent category) or a dedicated 'Unknown' label so missingness remains visible.";

      recs.push({
        id: nextId(),
        priority,
        category: "Completeness",
        title: `Missing values in "${col}" (${count} rows, ${pct.toFixed(1)}%)`,
        detail: `Column "${col}" has ${count} blank or null-token cells out of ${dataset.rowCount} rows.`,
        action:
          pct >= 40
            ? `More than 40% is missing—evaluate dropping "${col}" or adding a binary missingness indicator flag.`
            : strategy,
        affectedColumn: col,
      });
    }
  }

  // 2. Duplicates
  if (quality.duplicateRowCount > 0) {
    const pct = (quality.duplicateRowCount / dataset.rowCount) * 100;
    recs.push({
      id: nextId(),
      priority: pct >= 5 ? "Critical" : "Warning",
      category: "Uniqueness",
      title: `Remove ${quality.duplicateRowCount} exact duplicate row${quality.duplicateRowCount === 1 ? "" : "s"}`,
      detail: `${pct.toFixed(1)}% of rows are exact duplicates of earlier records (first occurrences preserved).`,
      action:
        "Inspect duplicate groups in the Quality tab, confirm they are not legitimate repeated events, and deduplicate before computing averages or training ML models.",
    });
  }

  // 3. Invalid Formats
  if (quality.invalidFormatCount > 0) {
    for (const [col, count] of Object.entries(quality.invalidByColumn)) {
      if (count === 0) continue;
      const p = profileMap.get(col);
      recs.push({
        id: nextId(),
        priority: "Critical",
        category: "Validity",
        title: `Fix ${count} invalid ${p?.inferredType ?? "format"} value${count === 1 ? "" : "s"} in "${col}"`,
        detail: `Values in "${col}" failed strict ${p?.inferredType} parsing (e.g., broken text or impossible calendar dates like month 13).`,
        action:
          p?.inferredType === "date"
            ? "Standardize dates to ISO 8601 (YYYY-MM-DD) and correct invalid calendar entries at the source."
            : "Quarantine non-conforming entries and coerce valid values cleanly before numeric modeling.",
        affectedColumn: col,
      });
    }
  }

  // 4. Anomalies & Z-score Masking Check
  if (anomalies.combinedFlaggedIndices.length > 0) {
    const multiMethodCount = anomalies.flaggedRows.filter(
      (r) => r.methods.length >= 2
    ).length;
    recs.push({
      id: nextId(),
      priority: multiMethodCount > 0 ? "Critical" : "Warning",
      category: "Anomalies",
      title: `Inspect ${anomalies.combinedFlaggedIndices.length} flagged anomalous row${anomalies.combinedFlaggedIndices.length === 1 ? "" : "s"}`,
      detail: `${multiMethodCount} row${multiMethodCount === 1 ? " was" : "s were"} caught by multiple independent detectors (higher confidence).`,
      action:
        "Check whether extreme values are data-entry typos (e.g., extra zeros or wrong units) or genuine rare events. Use median/IQR instead of mean when reporting skewed columns.",
    });
  }

  // Explicitly highlight Z-score masking when IQR catches what Z-score missed
  for (const s of anomalies.columnSummaries) {
    if (s.iqrFlaggedIndices.length > 0 && s.zScoreFlaggedIndices.length === 0) {
      recs.push({
        id: nextId(),
        priority: "Info",
        category: "Anomalies",
        title: `Z-score masking effect observed in "${s.column}"`,
        detail: `IQR flagged ${s.iqrFlaggedIndices.length} outlier(s) in "${s.column}", while Z-score flagged 0 (max |z|=${s.maxAbsZScore.toFixed(2)} < ${s.zScoreThreshold}).`,
        action:
          "Extreme values inflate both mean and standard deviation—especially on smaller datasets. Rely on IQR or Isolation Forest for skewed columns.",
        affectedColumn: s.column,
      });
    }
  }

  // 5. Negative values warning
  for (const neg of quality.negativeNumericColumns) {
    const lower = neg.column.toLowerCase();
    const likelyPositiveOnly =
      lower.includes("age") ||
      lower.includes("salary") ||
      lower.includes("price") ||
      lower.includes("amount") ||
      lower.includes("quantity") ||
      lower.includes("score") ||
      lower.includes("count") ||
      lower.includes("revenue");
    if (likelyPositiveOnly) {
      recs.push({
        id: nextId(),
        priority: "Warning",
        category: "Validity",
        title: `Unexpected negative values in "${neg.column}" (${neg.count} rows)`,
        detail: `Column "${neg.column}" contains negative numbers (minimum: ${neg.min}), which are normally invalid for this business field.`,
        action:
          "Verify whether negative signs represent refunds/reversals or sign-entry errors.",
        affectedColumn: neg.column,
      });
    }
  }

  // 6. Schema checks
  for (const col of quality.constantColumns) {
    recs.push({
      id: nextId(),
      priority: "Info",
      category: "Schema",
      title: `Constant column "${col}" carries no variance`,
      detail: `Every non-missing row in "${col}" holds the same value.`,
      action:
        "Consider removing this column from ML features since it provides zero predictive signal.",
      affectedColumn: col,
    });
  }

  // 7. Data Drift Recommendations
  if (drift) {
    if (drift.referenceOnlyColumns.length > 0 || drift.currentOnlyColumns.length > 0) {
      recs.push({
        id: nextId(),
        priority: "Warning",
        category: "Drift",
        title: "Schema mismatch between reference and current datasets",
        detail: `Reference-only: [${drift.referenceOnlyColumns.join(", ") || "none"}]. Current-only: [${drift.currentOnlyColumns.join(", ") || "none"}].`,
        action:
          "Align column schemas in your upstream data pipeline before feeding new data into existing models.",
      });
    }

    for (const c of drift.columns) {
      if (c.overallSeverity === "Significant") {
        recs.push({
          id: nextId(),
          priority: "Critical",
          category: "Drift",
          title: `Significant drift detected in "${c.column}"`,
          detail: c.summary,
          action:
            "Investigate upstream data source changes or real-world shifts. If the shift is real and permanent, consider retraining downstream ML models on fresher data.",
          affectedColumn: c.column,
        });
      } else if (c.overallSeverity === "Moderate") {
        recs.push({
          id: nextId(),
          priority: "Warning",
          category: "Drift",
          title: `Moderate drift detected in "${c.column}"`,
          detail: c.summary,
          action:
            "Monitor this column across upcoming batches and verify whether category definitions or measurement units shifted.",
          affectedColumn: c.column,
        });
      }
    }
  }

  // Healthy dataset fallback
  if (recs.length === 0) {
    recs.push({
      id: nextId(),
      priority: "Info",
      category: "Schema",
      title: "Dataset passed all checks cleanly",
      detail: "No missing cells, duplicates, invalid formats, anomalies, or significant drifts were detected under the current thresholds.",
      action:
        "Proceed with analysis or ML modeling, and keep monitoring future incoming batches with drift detection.",
    });
  }

  const order: Record<Recommendation["priority"], number> = {
    Critical: 0,
    Warning: 1,
    Info: 2,
  };
  recs.sort((a, b) => order[a.priority] - order[b.priority]);
  return recs;
}
