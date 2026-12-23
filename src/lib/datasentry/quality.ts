import { parseNumericCandidate, parseStrictDate } from "./parser";
import type {
  ColumnProfile,
  InvalidFormatIssue,
  ParsedDataset,
  QualityAssessment,
} from "./types";

const BOOL_TOKENS = new Set(["true", "false", "yes", "no", "0", "1"]);

export function assessDataQuality(
  dataset: ParsedDataset,
  profiles: ColumnProfile[]
): QualityAssessment {
  const totalCells = dataset.rowCount * dataset.columnCount;
  const missingByColumn: Record<string, number> = {};
  const missingRowSet = new Set<number>();
  let missingCells = 0;

  for (const col of dataset.columns) {
    missingByColumn[col] = 0;
  }

  for (let r = 0; r < dataset.rowCount; r++) {
    for (const col of dataset.columns) {
      if (dataset.rows[r][col] === null || dataset.rows[r][col] === undefined) {
        missingCells++;
        missingByColumn[col]++;
        missingRowSet.add(r);
      }
    }
  }

  // Exact duplicate row detection
  const seenSignatures = new Map<string, number>();
  const duplicateRowIndices: number[] = [];
  const dupGroupMap = new Map<number, number[]>();

  for (let r = 0; r < dataset.rowCount; r++) {
    const signature = dataset.columns
      .map((col) => dataset.rawRows[r][col].toLowerCase().trim())
      .join("\x1f");
    const firstIdx = seenSignatures.get(signature);
    if (firstIdx !== undefined) {
      duplicateRowIndices.push(r);
      const existing = dupGroupMap.get(firstIdx) ?? [];
      existing.push(r);
      dupGroupMap.set(firstIdx, existing);
    } else {
      seenSignatures.set(signature, r);
    }
  }

  const duplicateGroups = Array.from(dupGroupMap.entries()).map(
    ([originalIndex, duplicateIndices]) => ({
      originalIndex,
      duplicateIndices,
    })
  );

  // Format validity checks
  const profileMap = new Map(profiles.map((p) => [p.name, p]));
  const invalidFormatIssues: InvalidFormatIssue[] = [];
  const invalidByColumn: Record<string, number> = {};

  for (const col of dataset.columns) {
    invalidByColumn[col] = 0;
    const profile = profileMap.get(col);
    if (!profile) continue;

    if (profile.inferredType === "date") {
      for (let r = 0; r < dataset.rowCount; r++) {
        if (dataset.rows[r][col] === null) continue;
        const raw = dataset.rawRows[r][col];
        if (parseStrictDate(raw) === null) {
          invalidByColumn[col]++;
          invalidFormatIssues.push({
            rowIndex: r,
            column: col,
            rawValue: raw,
            expectedType: "date",
            reason: "Not a valid calendar date (expected YYYY-MM-DD or DD/MM/YYYY).",
          });
        }
      }
    } else if (profile.inferredType === "numeric") {
      for (let r = 0; r < dataset.rowCount; r++) {
        if (dataset.rows[r][col] === null) continue;
        const raw = dataset.rawRows[r][col];
        if (parseNumericCandidate(raw) === null) {
          invalidByColumn[col]++;
          invalidFormatIssues.push({
            rowIndex: r,
            column: col,
            rawValue: raw,
            expectedType: "numeric",
            reason: "Expected a numeric value, found non-numeric text.",
          });
        }
      }
    } else if (profile.inferredType === "boolean") {
      for (let r = 0; r < dataset.rowCount; r++) {
        if (dataset.rows[r][col] === null) continue;
        const raw = dataset.rawRows[r][col];
        if (!BOOL_TOKENS.has(raw.toLowerCase())) {
          invalidByColumn[col]++;
          invalidFormatIssues.push({
            rowIndex: r,
            column: col,
            rawValue: raw,
            expectedType: "boolean",
            reason: "Expected a boolean value (true/false, yes/no, 0/1).",
          });
        }
      }
    }
  }

  // Schema warnings
  const constantColumns: string[] = [];
  const highCardinalityColumns: string[] = [];
  const highMissingColumns: string[] = [];
  const negativeNumericColumns: { column: string; count: number; min: number }[] = [];

  for (const p of profiles) {
    if (p.uniqueCount <= 1 && p.nonMissingCount > 1) {
      constantColumns.push(p.name);
    }
    if (
      p.inferredType === "categorical" &&
      p.uniqueCount > 0.9 * p.nonMissingCount &&
      p.nonMissingCount >= 10
    ) {
      highCardinalityColumns.push(p.name);
    }
    if (p.missingPct >= 25) {
      highMissingColumns.push(p.name);
    }
    if (p.inferredType === "numeric" && p.min !== undefined && p.min < 0) {
      let negCount = 0;
      for (let r = 0; r < dataset.rowCount; r++) {
        const v = dataset.rows[r][p.name];
        if (typeof v === "number" && v < 0) negCount++;
      }
      if (negCount > 0) {
        negativeNumericColumns.push({
          column: p.name,
          count: negCount,
          min: p.min,
        });
      }
    }
  }

  const nonMissingCells = totalCells - missingCells;

  return {
    totalCells,
    missingCells,
    nonMissingCells,
    missingPct: totalCells > 0 ? (missingCells / totalCells) * 100 : 0,
    missingByColumn,
    missingRowIndices: Array.from(missingRowSet).sort((a, b) => a - b),
    duplicateRowCount: duplicateRowIndices.length,
    duplicateRowIndices,
    duplicateGroups,
    invalidFormatCount: invalidFormatIssues.length,
    invalidFormatIssues,
    invalidByColumn,
    constantColumns,
    highCardinalityColumns,
    highMissingColumns,
    negativeNumericColumns,
  };
}
