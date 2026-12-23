import { quantileLinear } from "./profiling";
import type {
  ColumnDriftResult,
  ColumnProfile,
  DetectionConfig,
  DriftReport,
  DriftSeverity,
  ParsedDataset,
} from "./types";

const EPSILON = 1e-6;

function smoothAndNormalize(counts: number[]): number[] {
  const total = counts.reduce((acc, c) => acc + c, 0);
  if (total === 0) {
    return counts.map(() => 1 / Math.max(1, counts.length));
  }
  const props = counts.map((c) => Math.max(c / total, EPSILON));
  const sum = props.reduce((acc, p) => acc + p, 0);
  return props.map((p) => p / sum);
}

/**
 * Population Stability Index (PSI)
 * PSI = sum( (actual_i - expected_i) * ln(actual_i / expected_i) )
 */
export function computePSI(expectedCounts: number[], actualCounts: number[]): number {
  const E = smoothAndNormalize(expectedCounts);
  const A = smoothAndNormalize(actualCounts);
  let psi = 0;
  for (let i = 0; i < E.length; i++) {
    psi += (A[i] - E[i]) * Math.log(A[i] / E[i]);
  }
  return Math.max(0, psi);
}

/**
 * Jensen-Shannon Divergence (base 2, bounded [0, 1])
 * Returns both JSD and JS Distance = sqrt(JSD) (matching scipy.spatial.distance.jensenshannon)
 */
export function computeJSD(
  expectedCounts: number[],
  actualCounts: number[]
): { jsDivergence: number; jsDistance: number } {
  const totalP = expectedCounts.reduce((a, b) => a + b, 0) || 1;
  const totalQ = actualCounts.reduce((a, b) => a + b, 0) || 1;
  const P = expectedCounts.map((c) => c / totalP);
  const Q = actualCounts.map((c) => c / totalQ);

  let jsd = 0;
  for (let i = 0; i < P.length; i++) {
    const p = P[i];
    const q = Q[i];
    const m = 0.5 * (p + q);
    if (p > 0 && m > 0) jsd += 0.5 * p * Math.log2(p / m);
    if (q > 0 && m > 0) jsd += 0.5 * q * Math.log2(q / m);
  }
  const clamped = Math.max(0, Math.min(1, jsd));
  return {
    jsDivergence: clamped,
    jsDistance: Math.sqrt(clamped),
  };
}

/**
 * Two-sample Kolmogorov-Smirnov (KS) Test
 * Returns maximum ECDF vertical distance D and asymptotic p-value with Stephens adjustment.
 */
export function computeTwoSampleKS(
  sample1: number[],
  sample2: number[]
): { statistic: number; pValue: number } {
  const n1 = sample1.length;
  const n2 = sample2.length;
  if (n1 === 0 || n2 === 0) return { statistic: 0, pValue: 1 };

  const s1 = [...sample1].sort((a, b) => a - b);
  const s2 = [...sample2].sort((a, b) => a - b);

  let i = 0;
  let j = 0;
  let dMax = 0;

  while (i < n1 && j < n2) {
    const v1 = s1[i];
    const v2 = s2[j];
    const x = Math.min(v1, v2);
    while (i < n1 && s1[i] <= x) i++;
    while (j < n2 && s2[j] <= x) j++;
    const diff = Math.abs(i / n1 - j / n2);
    if (diff > dMax) dMax = diff;
  }

  // Effective sample size + Stephens asymptotic p-value approximation
  const nEff = (n1 * n2) / (n1 + n2);
  const sqrtN = Math.sqrt(nEff);
  const lambda = (sqrtN + 0.12 + 0.11 / sqrtN) * dMax;

  let pValue = 1;
  if (lambda > 0) {
    let sum = 0;
    for (let k = 1; k <= 100; k++) {
      const term = Math.pow(-1, k - 1) * Math.exp(-2 * k * k * lambda * lambda);
      sum += term;
      if (Math.abs(term) < 1e-12) break;
    }
    pValue = Math.max(0, Math.min(1, 2 * sum));
  }

  return { statistic: dMax, pValue };
}

function classifyPSI(psi: number, moderate: number, significant: number): DriftSeverity {
  if (psi > significant) return "Significant";
  if (psi >= moderate) return "Moderate";
  return "None";
}

function buildQuantileBinEdges(refValues: number[], requestedBins: number): number[] {
  const sorted = [...refValues].sort((a, b) => a - b);
  const min = sorted[0];
  const max = sorted[sorted.length - 1];
  if (min === max) return [min, max + 1];

  const k = Math.max(3, Math.min(requestedBins, Math.floor(Math.sqrt(sorted.length)) + 2));
  const rawEdges: number[] = [];
  for (let i = 0; i <= k; i++) {
    rawEdges.push(quantileLinear(sorted, i / k));
  }
  const uniqueEdges: number[] = [];
  for (const e of rawEdges) {
    if (uniqueEdges.length === 0 || e > uniqueEdges[uniqueEdges.length - 1]) {
      uniqueEdges.push(e);
    }
  }
  if (uniqueEdges.length < 3) {
    // Fallback to uniform edges when data is heavily tied
    const uEdges: number[] = [];
    const width = (max - min) / k;
    for (let i = 0; i <= k; i++) uEdges.push(min + i * width);
    return uEdges;
  }
  return uniqueEdges;
}

function binValues(values: number[], edges: number[]): number[] {
  const k = edges.length - 1;
  const counts = new Array<number>(k).fill(0);
  for (const v of values) {
    let placed = false;
    for (let i = 0; i < k; i++) {
      const upper = edges[i + 1];
      if (i === k - 1 ? v >= edges[i] : v >= edges[i] && v < upper) {
        counts[i]++;
        placed = true;
        break;
      }
    }
    if (!placed) {
      if (v < edges[0]) counts[0]++;
      else counts[k - 1]++;
    }
  }
  return counts;
}

function fmtEdge(n: number): string {
  if (Math.abs(n) >= 1000) return Math.round(n).toLocaleString("en-US");
  return n.toFixed(1).replace(/\.0$/, "");
}

function maxSeverity(a: DriftSeverity, b: DriftSeverity): DriftSeverity {
  const rank: Record<DriftSeverity, number> = { None: 0, Moderate: 1, Significant: 2 };
  return rank[a] >= rank[b] ? a : b;
}

export function detectDataDrift(
  reference: ParsedDataset,
  current: ParsedDataset,
  currentProfiles: ColumnProfile[],
  config: DetectionConfig
): DriftReport {
  const refColSet = new Set(reference.columns);
  const curColSet = new Set(current.columns);

  const commonColumns = current.columns.filter((c) => refColSet.has(c));
  const referenceOnlyColumns = reference.columns.filter((c) => !curColSet.has(c));
  const currentOnlyColumns = current.columns.filter((c) => !refColSet.has(c));

  const profileMap = new Map(currentProfiles.map((p) => [p.name, p]));
  const columns: ColumnDriftResult[] = [];

  for (const col of commonColumns) {
    const profile = profileMap.get(col);
    const inferredType = profile?.inferredType ?? "categorical";

    if (inferredType === "numeric") {
      const refNums: number[] = [];
      const curNums: number[] = [];
      for (const r of reference.rows) {
        const v = r[col];
        if (typeof v === "number" && Number.isFinite(v)) refNums.push(v);
      }
      for (const r of current.rows) {
        const v = r[col];
        if (typeof v === "number" && Number.isFinite(v)) curNums.push(v);
      }
      if (refNums.length < 3 || curNums.length < 3) continue;

      const edges = buildQuantileBinEdges(refNums, config.driftBins);
      const refCounts = binValues(refNums, edges);
      const curCounts = binValues(curNums, edges);

      const psi = computePSI(refCounts, curCounts);
      const psiSeverity = classifyPSI(psi, config.psiModerate, config.psiSignificant);
      const ks = computeTwoSampleKS(refNums, curNums);
      const ksDrifted = ks.pValue < config.ksAlpha;
      const { jsDivergence, jsDistance } = computeJSD(refCounts, curCounts);

      let overallSeverity = psiSeverity;
      if (ksDrifted && ks.statistic >= 0.25) {
        overallSeverity = maxSeverity(overallSeverity, "Significant");
      } else if (ksDrifted && ks.statistic >= 0.12) {
        overallSeverity = maxSeverity(overallSeverity, "Moderate");
      }
      if (jsDivergence >= 0.2) {
        overallSeverity = maxSeverity(overallSeverity, "Significant");
      } else if (jsDivergence >= 0.08) {
        overallSeverity = maxSeverity(overallSeverity, "Moderate");
      }

      const labels = [];
      for (let i = 0; i < edges.length - 1; i++) {
        labels.push(`${fmtEdge(edges[i])}–${fmtEdge(edges[i + 1])}`);
      }
      const refTotal = refCounts.reduce((a, b) => a + b, 0) || 1;
      const curTotal = curCounts.reduce((a, b) => a + b, 0) || 1;

      const summary =
        overallSeverity === "Significant"
          ? `Major distribution shift detected (PSI=${psi.toFixed(3)}, KS D=${ks.statistic.toFixed(3)}, p=${ks.pValue.toExponential(2)}).`
          : overallSeverity === "Moderate"
          ? `Moderate shift worth reviewing (PSI=${psi.toFixed(3)}, KS D=${ks.statistic.toFixed(3)}).`
          : `Distribution remains stable compared to baseline (PSI=${psi.toFixed(3)}, KS D=${ks.statistic.toFixed(3)}).`;

      columns.push({
        column: col,
        inferredType,
        referenceCount: refNums.length,
        currentCount: curNums.length,
        psi,
        psiSeverity,
        ksStatistic: ks.statistic,
        ksPValue: ks.pValue,
        ksDrifted,
        jsDivergence,
        jsDistance,
        overallSeverity,
        labels,
        referenceProportions: refCounts.map((c) => c / refTotal),
        currentProportions: curCounts.map((c) => c / curTotal),
        summary,
      });
    } else if (inferredType === "categorical" || inferredType === "boolean") {
      // Skip very high-cardinality ID-like text columns
      const refCountsMap = new Map<string, number>();
      const curCountsMap = new Map<string, number>();
      let refTotal = 0;
      let curTotal = 0;

      for (let r = 0; r < reference.rowCount; r++) {
        if (reference.rows[r][col] === null) continue;
        const val = reference.rawRows[r][col];
        refCountsMap.set(val, (refCountsMap.get(val) ?? 0) + 1);
        refTotal++;
      }
      for (let r = 0; r < current.rowCount; r++) {
        if (current.rows[r][col] === null) continue;
        const val = current.rawRows[r][col];
        curCountsMap.set(val, (curCountsMap.get(val) ?? 0) + 1);
        curTotal++;
      }
      if (refTotal === 0 || curTotal === 0) continue;

      const allCats = new Set<string>([
        ...refCountsMap.keys(),
        ...curCountsMap.keys(),
      ]);
      if (allCats.size > 30) continue;

      const sortedCats = Array.from(allCats).sort(
        (a, b) =>
          (refCountsMap.get(b) ?? 0) +
          (curCountsMap.get(b) ?? 0) -
          ((refCountsMap.get(a) ?? 0) + (curCountsMap.get(a) ?? 0))
      );

      // Keep top 12 categories + bucket rest into "Other" for clear visualization
      const labels =
        sortedCats.length > 12 ? [...sortedCats.slice(0, 11), "Other"] : sortedCats;

      const refCounts: number[] = [];
      const curCounts: number[] = [];

      if (sortedCats.length > 12) {
        for (const cat of sortedCats.slice(0, 11)) {
          refCounts.push(refCountsMap.get(cat) ?? 0);
          curCounts.push(curCountsMap.get(cat) ?? 0);
        }
        let rOther = 0;
        let cOther = 0;
        for (const cat of sortedCats.slice(11)) {
          rOther += refCountsMap.get(cat) ?? 0;
          cOther += curCountsMap.get(cat) ?? 0;
        }
        refCounts.push(rOther);
        curCounts.push(cOther);
      } else {
        for (const cat of sortedCats) {
          refCounts.push(refCountsMap.get(cat) ?? 0);
          curCounts.push(curCountsMap.get(cat) ?? 0);
        }
      }

      const psi = computePSI(refCounts, curCounts);
      const psiSeverity = classifyPSI(psi, config.psiModerate, config.psiSignificant);
      const { jsDivergence, jsDistance } = computeJSD(refCounts, curCounts);

      let overallSeverity = psiSeverity;
      if (jsDivergence >= 0.2) {
        overallSeverity = maxSeverity(overallSeverity, "Significant");
      } else if (jsDivergence >= 0.08) {
        overallSeverity = maxSeverity(overallSeverity, "Moderate");
      }

      const summary =
        overallSeverity === "Significant"
          ? `Category mix shifted heavily (JSD=${jsDivergence.toFixed(3)}, JS Dist=${jsDistance.toFixed(3)}, PSI=${psi.toFixed(3)}).`
          : overallSeverity === "Moderate"
          ? `Noticeable shift in category proportions (JSD=${jsDivergence.toFixed(3)}, PSI=${psi.toFixed(3)}).`
          : `Category proportions are consistent with baseline (JSD=${jsDivergence.toFixed(3)}, PSI=${psi.toFixed(3)}).`;

      columns.push({
        column: col,
        inferredType,
        referenceCount: refTotal,
        currentCount: curTotal,
        psi,
        psiSeverity,
        ksStatistic: null,
        ksPValue: null,
        ksDrifted: false,
        jsDivergence,
        jsDistance,
        overallSeverity,
        labels,
        referenceProportions: refCounts.map((c) => c / refTotal),
        currentProportions: curCounts.map((c) => c / curTotal),
        summary,
      });
    }
  }

  const rank: Record<DriftSeverity, number> = { Significant: 2, Moderate: 1, None: 0 };
  columns.sort((a, b) => {
    if (rank[b.overallSeverity] !== rank[a.overallSeverity]) {
      return rank[b.overallSeverity] - rank[a.overallSeverity];
    }
    return (b.psi ?? 0) - (a.psi ?? 0);
  });

  const significantCount = columns.filter((c) => c.overallSeverity === "Significant").length;
  const moderateCount = columns.filter((c) => c.overallSeverity === "Moderate").length;
  const stableCount = columns.filter((c) => c.overallSeverity === "None").length;

  const overallStatus: DriftSeverity =
    significantCount > 0 ? "Significant" : moderateCount > 0 ? "Moderate" : "None";

  return {
    referenceFileName: reference.fileName,
    currentFileName: current.fileName,
    commonColumns,
    referenceOnlyColumns,
    currentOnlyColumns,
    significantCount,
    moderateCount,
    stableCount,
    overallStatus,
    columns,
  };
}
