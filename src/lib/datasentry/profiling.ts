import {
  looksLikeDateString,
  parseNumericCandidate,
  parseStrictDate,
} from "./parser";
import type {
  ColumnProfile,
  InferredColumnType,
  ParsedDataset,
} from "./types";

const BOOL_TOKENS = new Set(["true", "false", "yes", "no", "0", "1"]);

export function quantileLinear(sorted: number[], p: number): number {
  if (sorted.length === 0) return NaN;
  if (sorted.length === 1) return sorted[0];
  const idx = p * (sorted.length - 1);
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  const weight = idx - lo;
  return sorted[lo] * (1 - weight) + sorted[hi] * weight;
}

export function meanOf(values: number[]): number {
  if (values.length === 0) return NaN;
  let sum = 0;
  for (const v of values) sum += v;
  return sum / values.length;
}

export function stdOf(values: number[], ddof: 0 | 1 = 1): number {
  if (values.length <= ddof) return 0;
  const mu = meanOf(values);
  let sumSq = 0;
  for (const v of values) {
    const diff = v - mu;
    sumSq += diff * diff;
  }
  return Math.sqrt(sumSq / (values.length - ddof));
}

export function inferColumnType(
  colName: string,
  nonMissingRawValues: string[]
): InferredColumnType {
  if (nonMissingRawValues.length === 0) return "categorical";

  const lowerName = colName.toLowerCase();
  const isDateHint =
    lowerName.includes("date") ||
    lowerName.includes("time") ||
    lowerName.includes("timestamp") ||
    lowerName.endsWith("_at") ||
    lowerName.includes("dob") ||
    lowerName.includes("joined");

  let numCount = 0;
  let dateValidCount = 0;
  let dateLikeCount = 0;
  let boolCount = 0;

  for (const val of nonMissingRawValues) {
    const lower = val.toLowerCase();
    if (BOOL_TOKENS.has(lower)) boolCount++;
    if (parseNumericCandidate(val) !== null && !/^0\d+$/.test(val)) {
      numCount++;
    }
    if (parseStrictDate(val) !== null) {
      dateValidCount++;
      dateLikeCount++;
    } else if (looksLikeDateString(val)) {
      dateLikeCount++;
    }
  }

  const n = nonMissingRawValues.length;
  const uniqueLower = new Set(nonMissingRawValues.map((v) => v.toLowerCase()));

  // Check pure booleans (excluding purely multi-digit numeric columns)
  if (boolCount === n && uniqueLower.size <= 2 && !(numCount === n && !uniqueLower.has("0") && !uniqueLower.has("1"))) {
    const onlyZeroOne = Array.from(uniqueLower).every((v) => v === "0" || v === "1");
    if (!onlyZeroOne) return "boolean";
  }

  if (dateValidCount / n >= 0.5 || (isDateHint && dateLikeCount / n >= 0.3)) {
    return "date";
  }

  if (numCount / n >= 0.7) {
    return "numeric";
  }

  return "categorical";
}

function buildHistogram(values: number[], binCount = 12): { edges: number[]; counts: number[] } {
  if (values.length === 0) return { edges: [], counts: [] };
  const min = Math.min(...values);
  const max = Math.max(...values);
  if (min === max) {
    return { edges: [min, max + 1], counts: [values.length] };
  }
  const k = Math.min(binCount, Math.max(4, Math.round(Math.sqrt(values.length))));
  const width = (max - min) / k;
  const edges: number[] = [];
  for (let i = 0; i <= k; i++) edges.push(min + i * width);
  const counts = new Array<number>(k).fill(0);
  for (const v of values) {
    let idx = Math.floor((v - min) / width);
    if (idx >= k) idx = k - 1;
    if (idx < 0) idx = 0;
    counts[idx]++;
  }
  return { edges, counts };
}

export function profileDataset(dataset: ParsedDataset): ColumnProfile[] {
  const profiles: ColumnProfile[] = [];

  for (const col of dataset.columns) {
    const nonMissingRaw: string[] = [];
    let missingCount = 0;
    const freqMap = new Map<string, number>();

    for (let r = 0; r < dataset.rowCount; r++) {
      const cell = dataset.rows[r][col];
      if (cell === null || cell === undefined) {
        missingCount++;
      } else {
        const rawStr = dataset.rawRows[r][col];
        nonMissingRaw.push(rawStr);
        freqMap.set(rawStr, (freqMap.get(rawStr) ?? 0) + 1);
      }
    }

    const nonMissingCount = nonMissingRaw.length;
    const uniqueCount = freqMap.size;
    const inferredType = inferColumnType(col, nonMissingRaw);

    const profile: ColumnProfile = {
      name: col,
      inferredType,
      totalCount: dataset.rowCount,
      nonMissingCount,
      missingCount,
      missingPct: dataset.rowCount > 0 ? (missingCount / dataset.rowCount) * 100 : 0,
      uniqueCount,
      uniquePct: nonMissingCount > 0 ? (uniqueCount / nonMissingCount) * 100 : 0,
      sampleValues: nonMissingRaw.slice(0, 5),
    };

    if (inferredType === "numeric") {
      const nums: number[] = [];
      for (const s of nonMissingRaw) {
        const n = parseNumericCandidate(s);
        if (n !== null) nums.push(n);
      }
      if (nums.length > 0) {
        const sorted = [...nums].sort((a, b) => a - b);
        const mu = meanOf(nums);
        const sd = stdOf(nums, 1);
        const q1 = quantileLinear(sorted, 0.25);
        const med = quantileLinear(sorted, 0.5);
        const q3 = quantileLinear(sorted, 0.75);
        profile.mean = mu;
        profile.median = med;
        profile.std = sd;
        profile.min = sorted[0];
        profile.max = sorted[sorted.length - 1];
        profile.q1 = q1;
        profile.q3 = q3;
        profile.iqr = q3 - q1;
        if (sd > 0 && nums.length >= 3) {
          let m3 = 0;
          for (const v of nums) m3 += Math.pow((v - mu) / sd, 3);
          profile.skewness = m3 / nums.length;
        } else {
          profile.skewness = 0;
        }
        profile.histogram = buildHistogram(nums);
      }
    } else if (inferredType === "date") {
      const validDates: Date[] = [];
      for (const s of nonMissingRaw) {
        const d = parseStrictDate(s);
        if (d !== null) validDates.push(d);
      }
      if (validDates.length > 0) {
        validDates.sort((a, b) => a.getTime() - b.getTime());
        profile.minDate = validDates[0].toISOString().slice(0, 10);
        profile.maxDate = validDates[validDates.length - 1].toISOString().slice(0, 10);
      }
    }

    const sortedTop = Array.from(freqMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([value, count]) => ({
        value,
        count,
        pct: nonMissingCount > 0 ? (count / nonMissingCount) * 100 : 0,
      }));
    profile.topValues = sortedTop;

    profiles.push(profile);
  }

  return profiles;
}
