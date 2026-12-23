import { meanOf, quantileLinear, stdOf } from "./profiling";
import type {
  AnomalyDetectionResult,
  ColumnProfile,
  DetectionConfig,
  FlaggedAnomalyRow,
  NumericAnomalyColumnSummary,
  ParsedDataset,
} from "./types";

// Deterministic seeded PRNG (Mulberry32) so Isolation Forest results are reproducible
function createSeededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface IsolationNode {
  isLeaf: boolean;
  size: number;
  featureIndex?: number;
  splitValue?: number;
  left?: IsolationNode;
  right?: IsolationNode;
}

// Average path length of unsuccessful search in a Binary Search Tree (Liu et al. 2008)
function cFactor(n: number): number {
  if (n <= 1) return 0;
  if (n === 2) return 1;
  const eulerMascheroni = 0.5772156649;
  const harmonic = Math.log(n - 1) + eulerMascheroni;
  return 2 * harmonic - (2 * (n - 1)) / n;
}

function buildIsolationTree(
  data: number[][],
  height: number,
  heightLimit: number,
  rng: () => number
): IsolationNode {
  const n = data.length;
  if (height >= heightLimit || n <= 1) {
    return { isLeaf: true, size: n };
  }

  const numFeatures = data[0].length;
  // Pick a random feature that actually has variation in this subset
  const candidateFeatures: number[] = [];
  for (let f = 0; f < numFeatures; f++) {
    let min = Infinity;
    let max = -Infinity;
    for (let i = 0; i < n; i++) {
      const val = data[i][f];
      if (val < min) min = val;
      if (val > max) max = val;
    }
    if (max > min) candidateFeatures.push(f);
  }

  if (candidateFeatures.length === 0) {
    return { isLeaf: true, size: n };
  }

  const featureIndex =
    candidateFeatures[Math.floor(rng() * candidateFeatures.length)];
  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < n; i++) {
    const val = data[i][featureIndex];
    if (val < min) min = val;
    if (val > max) max = val;
  }

  const splitValue = min + rng() * (max - min);
  const leftData: number[][] = [];
  const rightData: number[][] = [];

  for (let i = 0; i < n; i++) {
    if (data[i][featureIndex] < splitValue) {
      leftData.push(data[i]);
    } else {
      rightData.push(data[i]);
    }
  }

  if (leftData.length === 0 || rightData.length === 0) {
    return { isLeaf: true, size: n };
  }

  return {
    isLeaf: false,
    size: n,
    featureIndex,
    splitValue,
    left: buildIsolationTree(leftData, height + 1, heightLimit, rng),
    right: buildIsolationTree(rightData, height + 1, heightLimit, rng),
  };
}

function pathLength(
  point: number[],
  node: IsolationNode,
  currentHeight: number
): number {
  if (node.isLeaf) {
    return currentHeight + cFactor(node.size);
  }
  const f = node.featureIndex!;
  if (point[f] < node.splitValue!) {
    return pathLength(point, node.left!, currentHeight + 1);
  }
  return pathLength(point, node.right!, currentHeight + 1);
}

function runIsolationForest(
  matrix: number[][],
  nTrees: number,
  seed = 42
): number[] {
  const n = matrix.length;
  if (n < 4) return new Array<number>(n).fill(0);

  const sampleSize = Math.min(256, n);
  const heightLimit = Math.ceil(Math.log2(sampleSize));
  const rng = createSeededRng(seed);
  const trees: IsolationNode[] = [];

  for (let t = 0; t < nTrees; t++) {
    // Subsample without replacement via Fisher-Yates prefix
    const indices = Array.from({ length: n }, (_, i) => i);
    for (let i = 0; i < sampleSize; i++) {
      const j = i + Math.floor(rng() * (n - i));
      const tmp = indices[i];
      indices[i] = indices[j];
      indices[j] = tmp;
    }
    const sample = indices.slice(0, sampleSize).map((idx) => matrix[idx]);
    trees.push(buildIsolationTree(sample, 0, heightLimit, rng));
  }

  const norm = cFactor(sampleSize);
  if (norm <= 0) return new Array<number>(n).fill(0);

  return matrix.map((point) => {
    let totalPath = 0;
    for (const tree of trees) {
      totalPath += pathLength(point, tree, 0);
    }
    const avgPath = totalPath / trees.length;
    return Math.pow(2, -avgPath / norm);
  });
}

function isLikelyIdColumn(colName: string, values: number[], totalRows: number): boolean {
  const lower = colName.toLowerCase();
  if (
    lower === "id" ||
    lower === "index" ||
    lower.endsWith("_id") ||
    lower.endsWith("-id") ||
    /[a-z0-9]Id$/.test(colName)
  ) {
    return true;
  }
  // Check if strictly consecutive integers (1, 2, 3...)
  if (values.length >= 10 && values.length === totalRows) {
    const unique = new Set(values);
    if (unique.size === values.length && values.every((v) => Number.isInteger(v))) {
      let consecutive = 0;
      for (let i = 1; i < values.length; i++) {
        if (values[i] - values[i - 1] === 1) consecutive++;
      }
      if (consecutive >= values.length - 2) return true;
    }
  }
  return false;
}

export function detectAnomalies(
  dataset: ParsedDataset,
  profiles: ColumnProfile[],
  config: DetectionConfig,
  duplicateRowIndices: number[] = []
): AnomalyDetectionResult {
  const dupSet = new Set(duplicateRowIndices);
  const numericProfiles = profiles.filter((p) => p.inferredType === "numeric");
  const numericColumnsUsed: string[] = [];

  // Filter out obvious monotonic ID columns for anomaly detection
  for (const p of numericProfiles) {
    const vals: number[] = [];
    for (let r = 0; r < dataset.rowCount; r++) {
      const v = dataset.rows[r][p.name];
      if (typeof v === "number") vals.push(v);
    }
    if (!isLikelyIdColumn(p.name, vals, dataset.rowCount) && vals.length >= 4) {
      numericColumnsUsed.push(p.name);
    }
  }

  const columnSummaries: NumericAnomalyColumnSummary[] = [];
  const zHitsByRow = new Map<number, { column: string; value: number; zScore: number }[]>();
  const iqrHitsByRow = new Map<number, { column: string; value: number; fence: string }[]>();
  const zFlaggedSet = new Set<number>();
  const iqrFlaggedSet = new Set<number>();
  const mediansByCol = new Map<string, number>();

  for (const col of numericColumnsUsed) {
    const fitValues: number[] = [];
    const allNumericEntries: { rowIndex: number; value: number }[] = [];

    for (let r = 0; r < dataset.rowCount; r++) {
      const v = dataset.rows[r][col];
      if (typeof v === "number" && Number.isFinite(v)) {
        allNumericEntries.push({ rowIndex: r, value: v });
        if (!config.deduplicateBeforeStats || !dupSet.has(r)) {
          fitValues.push(v);
        }
      }
    }

    const baseVals = fitValues.length >= 4 ? fitValues : allNumericEntries.map((e) => e.value);
    const sorted = [...baseVals].sort((a, b) => a - b);
    const mean = meanOf(baseVals);
    const stdSample = stdOf(baseVals, 1);
    const stdPopulation = stdOf(baseVals, 0);
    const q1 = quantileLinear(sorted, 0.25);
    const median = quantileLinear(sorted, 0.5);
    const q3 = quantileLinear(sorted, 0.75);
    const iqr = q3 - q1;
    const lowerFence = q1 - config.iqrMultiplier * iqr;
    const upperFence = q3 + config.iqrMultiplier * iqr;
    mediansByCol.set(col, median);

    const colZFlagged: number[] = [];
    const colIqrFlagged: number[] = [];
    let maxAbsZ = 0;
    let maxAbsZIdx: number | null = null;
    let maxAbsZVal: number | null = null;

    for (const entry of allNumericEntries) {
      if (stdSample > 0) {
        const z = (entry.value - mean) / stdSample;
        if (Math.abs(z) > maxAbsZ) {
          maxAbsZ = Math.abs(z);
          maxAbsZIdx = entry.rowIndex;
          maxAbsZVal = entry.value;
        }
        if (Math.abs(z) > config.zScoreThreshold) {
          colZFlagged.push(entry.rowIndex);
          zFlaggedSet.add(entry.rowIndex);
          const list = zHitsByRow.get(entry.rowIndex) ?? [];
          list.push({ column: col, value: entry.value, zScore: z });
          zHitsByRow.set(entry.rowIndex, list);
        }
      }

      if (iqr > 0 && (entry.value < lowerFence || entry.value > upperFence)) {
        colIqrFlagged.push(entry.rowIndex);
        iqrFlaggedSet.add(entry.rowIndex);
        const fence =
          entry.value < lowerFence
            ? `< ${formatCompact(lowerFence)}`
            : `> ${formatCompact(upperFence)}`;
        const list = iqrHitsByRow.get(entry.rowIndex) ?? [];
        list.push({ column: col, value: entry.value, fence });
        iqrHitsByRow.set(entry.rowIndex, list);
      }
    }

    columnSummaries.push({
      column: col,
      count: baseVals.length,
      mean,
      stdSample,
      stdPopulation,
      q1,
      q3,
      iqr,
      lowerFence,
      upperFence,
      zScoreFlaggedIndices: colZFlagged,
      iqrFlaggedIndices: colIqrFlagged,
      maxAbsZScore: maxAbsZ,
      maxAbsZScoreRowIndex: maxAbsZIdx,
      maxAbsZScoreValue: maxAbsZVal,
      zScoreThreshold: config.zScoreThreshold,
      iqrMultiplier: config.iqrMultiplier,
    });
  }

  // Multivariate Isolation Forest (median-imputes missing numeric cells temporarily)
  let isolationScores = new Array<number>(dataset.rowCount).fill(0);
  let isolationFlaggedIndices: number[] = [];
  let isolationThresholdUsed = 0.6;
  let isolationSkippedReason: string | undefined;

  if (numericColumnsUsed.length === 0) {
    isolationSkippedReason =
      "No suitable numerical columns available for Isolation Forest.";
  } else if (dataset.rowCount < 6) {
    isolationSkippedReason =
      "Dataset has fewer than 6 rows; Isolation Forest needs more rows to isolate meaningfully.";
  } else {
    const matrix: number[][] = [];
    for (let r = 0; r < dataset.rowCount; r++) {
      const vec: number[] = [];
      for (const col of numericColumnsUsed) {
        const v = dataset.rows[r][col];
        vec.push(
          typeof v === "number" && Number.isFinite(v)
            ? v
            : mediansByCol.get(col) ?? 0
        );
      }
      matrix.push(vec);
    }

    isolationScores = runIsolationForest(matrix, config.isolationTrees, 42);

    if (config.isolationUseAuto) {
      isolationThresholdUsed = 0.6;
      isolationFlaggedIndices = isolationScores
        .map((s, idx) => ({ s, idx }))
        .filter(({ s }) => s >= isolationThresholdUsed)
        .map(({ idx }) => idx);
    } else {
      const k = Math.max(
        1,
        Math.round(dataset.rowCount * config.isolationContamination)
      );
      const sortedScores = [...isolationScores].sort((a, b) => b - a);
      isolationThresholdUsed = sortedScores[Math.min(k - 1, sortedScores.length - 1)];
      isolationFlaggedIndices = isolationScores
        .map((s, idx) => ({ s, idx }))
        .sort((a, b) => b.s - a.s)
        .slice(0, k)
        .filter(({ s }) => s > 0.5)
        .map(({ idx }) => idx);
    }
  }

  const isoSet = new Set(isolationFlaggedIndices);
  const combinedSet = new Set<number>([
    ...zFlaggedSet,
    ...iqrFlaggedSet,
    ...isoSet,
  ]);
  const combinedFlaggedIndices = Array.from(combinedSet).sort((a, b) => a - b);

  const flaggedRows: FlaggedAnomalyRow[] = combinedFlaggedIndices.map((idx) => {
    const methods: FlaggedAnomalyRow["methods"] = [];
    const details: string[] = [];
    const zHits = zHitsByRow.get(idx) ?? [];
    const iqrHits = iqrHitsByRow.get(idx) ?? [];

    if (zHits.length > 0) {
      methods.push("Z-score");
      for (const h of zHits) {
        details.push(
          `${h.column}=${formatCompact(h.value)} (z=${h.zScore.toFixed(2)})`
        );
      }
    }
    if (iqrHits.length > 0) {
      methods.push("IQR");
      for (const h of iqrHits) {
        details.push(
          `${h.column}=${formatCompact(h.value)} (outside fence ${h.fence})`
        );
      }
    }
    if (isoSet.has(idx)) {
      methods.push("Isolation Forest");
      details.push(`Isolation score=${isolationScores[idx].toFixed(3)}`);
    }

    return {
      rowIndex: idx,
      methods,
      details,
      isolationScore: isolationScores[idx],
      zScoreHits: zHits,
      iqrHits,
      rowData: dataset.rows[idx],
    };
  });

  // Sort most severe first (multiple methods flagged + highest isolation score)
  flaggedRows.sort((a, b) => {
    if (b.methods.length !== a.methods.length) {
      return b.methods.length - a.methods.length;
    }
    return (b.isolationScore ?? 0) - (a.isolationScore ?? 0);
  });

  return {
    numericColumnsUsed,
    columnSummaries,
    isolationScores,
    isolationFlaggedIndices,
    isolationThresholdUsed,
    isolationSkippedReason,
    zScoreFlaggedIndices: Array.from(zFlaggedSet).sort((a, b) => a - b),
    iqrFlaggedIndices: Array.from(iqrFlaggedSet).sort((a, b) => a - b),
    combinedFlaggedIndices,
    flaggedRows,
  };
}

function formatCompact(n: number): string {
  if (!Number.isFinite(n)) return String(n);
  if (Math.abs(n) >= 1000) return n.toLocaleString("en-US", { maximumFractionDigits: 1 });
  return n.toFixed(2).replace(/\.00$/, "");
}
