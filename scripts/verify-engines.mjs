import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const ts = require("typescript");

// Lightweight TypeScript module loader so we can unit-test src/lib/datasentry directly
const cache = new Map();
function loadTs(relPath) {
  const fullPath = path.resolve(relPath);
  if (cache.has(fullPath)) return cache.get(fullPath).exports;

  const source = fs.readFileSync(fullPath, "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  });

  const mod = { exports: {} };
  cache.set(fullPath, mod);

  const localRequire = (specifier) => {
    if (specifier.startsWith(".")) {
      const candidate = path.resolve(path.dirname(fullPath), specifier + ".ts");
      if (fs.existsSync(candidate)) return loadTs(candidate);
    }
    return require(specifier);
  };

  const wrapped = vm.runInThisContext(
    `(function (exports, require, module) { ${outputText}\n})`,
    { filename: fullPath }
  );
  wrapped(mod.exports, localRequire, mod);
  return mod.exports;
}

const { getEmployeeWalkthroughDataset, getEcommerceDriftDemoPair } = loadTs(
  "./src/lib/datasentry/sampleData.ts"
);
const { runFullAnalysis } = loadTs("./src/lib/datasentry/pipeline.ts");
const { computePSI, computeJSD, computeTwoSampleKS } = loadTs(
  "./src/lib/datasentry/drift.ts"
);

// 1. Verify exact Employee 10-row walkthrough example
const emp = getEmployeeWalkthroughDataset();
const empResult = runFullAnalysis(emp);

assert.equal(empResult.dataset.rowCount, 10, "Expected 10 rows");
assert.equal(empResult.dataset.columnCount, 5, "Expected 5 columns");
assert.equal(empResult.quality.missingCells, 2, "Expected 2 missing cells");
assert.equal(empResult.quality.duplicateRowCount, 1, "Expected 1 duplicate row");
assert.equal(empResult.quality.invalidFormatCount, 2, "Expected 2 invalid dates");

const salarySummary = empResult.anomalies.columnSummaries.find(
  (s) => s.column === "salary"
);
assert.ok(salarySummary, "Expected salary summary");
assert.ok(
  Math.abs(salarySummary.upperFence - 83000) < 1e-6,
  `Expected IQR upper fence 83000, got ${salarySummary.upperFence}`
);
assert.equal(
  salarySummary.zScoreFlaggedIndices.length,
  0,
  "Z-score (3.0) should exhibit masking on n=9 salaries"
);
assert.equal(
  salarySummary.iqrFlaggedIndices.length,
  1,
  "IQR should catch $950,000"
);
assert.ok(
  Math.abs(salarySummary.maxAbsZScore - 2.666) < 0.01,
  `Expected max |Z| ~2.666, got ${salarySummary.maxAbsZScore}`
);
assert.ok(
  empResult.anomalies.combinedFlaggedIndices.includes(8),
  "Row index 8 (E108, salary 950000) must be flagged"
);
assert.ok(
  Math.abs(empResult.score.overall - 93.26) < 0.05,
  `Expected score ~93.26, got ${empResult.score.overall}`
);

// 2. Verify PSI calculation matches walkthrough example (0.5/0.5 -> 0.2/0.8 => ~0.416)
const psi = computePSI([50, 50], [20, 80]);
assert.ok(Math.abs(psi - 0.4159) < 0.01, `Expected PSI ~0.416, got ${psi}`);

// 3. Verify JSD identical = 0 and disjoint = 1 (base 2)
const jsdSame = computeJSD([30, 70], [30, 70]);
assert.equal(jsdSame.jsDivergence, 0, "Identical JSD should be 0");
const jsdDisjoint = computeJSD([100, 0], [0, 100]);
assert.ok(
  Math.abs(jsdDisjoint.jsDivergence - 1) < 1e-6,
  `Disjoint JSD should be 1, got ${jsdDisjoint.jsDivergence}`
);

// 4. Verify two-sample KS test detects shifted samples
const ksIdentical = computeTwoSampleKS([1, 2, 3, 4, 5], [1, 2, 3, 4, 5]);
assert.equal(ksIdentical.statistic, 0, "Identical KS D should be 0");
const ksShifted = computeTwoSampleKS(
  [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
  [21, 22, 23, 24, 25, 26, 27, 28, 29, 30]
);
assert.equal(ksShifted.statistic, 1, "Completely separated KS D should be 1");
assert.ok(ksShifted.pValue < 0.001, "Shifted KS p-value should be tiny");

// 5. Verify E-commerce drift pair
const { reference, current } = getEcommerceDriftDemoPair();
const driftResult = runFullAnalysis(current, reference);
assert.ok(driftResult.drift, "Expected drift report");
assert.equal(
  driftResult.drift.overallStatus,
  "Significant",
  "Expected significant drift on demo pair"
);
assert.ok(
  driftResult.drift.significantCount >= 2,
  "Expected at least 2 drifted columns"
);
assert.ok(
  driftResult.recommendations.length >= 4,
  "Expected actionable recommendations"
);

console.log("ALL DATASENTRY CHECKS PASSED!");
console.log(
  `Employee Walkthrough: Score=${empResult.score.overall}/100 (${empResult.score.grade}), IQR upperFence=$${salarySummary.upperFence}, max|Z|=${salarySummary.maxAbsZScore.toFixed(2)}, flaggedRows=${empResult.anomalies.combinedFlaggedIndices.map((i) => i + 1).join(",")}`
);
console.log(
  `Drift Demo: Overall=${driftResult.drift.overallStatus}, Significant=${driftResult.drift.significantCount}, Moderate=${driftResult.drift.moderateCount}, Stable=${driftResult.drift.stableCount}`
);
