import { buildDatasetFromObjects } from "./parser";
import type { ParsedDataset } from "./types";

/**
 * Exact 10-row Employee Dataset from the DataSentry conceptual walkthrough.
 * Expected metrics (default weights 30/25/25/20):
 * - Missing cells: 2 / 50 (Completeness 96.00% -> 28.80 pts)
 * - Duplicate rows: 1 / 10 (Uniqueness 90.00% -> 22.50 pts)
 * - Invalid format cells: 2 / 48 (Validity 95.83% -> 23.96 pts)
 * - Anomaly-free rows: 9 / 10 (Anomaly-Free 90.00% -> 18.00 pts)
 * - Overall Score: 93.26 / 100 (Grade A)
 */
export function getEmployeeWalkthroughDataset(): ParsedDataset {
  const rows = [
    { employee_id: "E101", department: "Engineering", age: 26, salary: 65000, join_date: "2022-01-15" },
    { employee_id: "E102", department: "Engineering", age: 29, salary: 72000, join_date: "2021-06-10" },
    { employee_id: "E103", department: "Marketing", age: 31, salary: 58000, join_date: "2020-03-22" },
    { employee_id: "E104", department: "Sales", age: null, salary: 52000, join_date: "2023-02-01" },
    { employee_id: "E105", department: "HR", age: 28, salary: null, join_date: "2022-09-12" },
    { employee_id: "E106", department: "Engineering", age: 27, salary: 68000, join_date: "not-a-date" },
    { employee_id: "E107", department: "Sales", age: 34, salary: 61000, join_date: "2021-13-45" },
    { employee_id: "E103", department: "Marketing", age: 31, salary: 58000, join_date: "2020-03-22" },
    { employee_id: "E108", department: "Finance", age: 30, salary: 950000, join_date: "2019-11-05" },
    { employee_id: "E109", department: "HR", age: 25, salary: 49000, join_date: "2023-07-18" },
  ];
  return buildDatasetFromObjects(rows, "employee_walkthrough_sample.csv");
}

function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function normal(rng: () => number, mean: number, std: number): number {
  const u1 = Math.max(1e-7, rng());
  const u2 = rng();
  const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  return mean + z * std;
}

/**
 * Generates a paired Baseline + Drifted Current E-commerce Orders dataset
 * demonstrating missing values, duplicates, invalid dates, multivariate anomalies,
 * numerical drift (PSI & KS), and categorical drift (JSD).
 */
export function getEcommerceDriftDemoPair(): {
  reference: ParsedDataset;
  current: ParsedDataset;
} {
  const rng = seededRandom(2026);
  const pickWeighted = <T,>(items: [T, number][]): T => {
    const r = rng();
    let acc = 0;
    for (const [item, w] of items) {
      acc += w;
      if (r <= acc) return item;
    }
    return items[items.length - 1][0];
  };

  const refRows = Array.from({ length: 140 }, (_, i) => {
    const age = Math.round(Math.max(18, Math.min(68, normal(rng, 29, 5.5))));
    const qty = Math.max(1, Math.round(normal(rng, 2.2, 0.9)));
    const amount = Number(Math.max(15, normal(rng, 120, 28) * (qty / 2)).toFixed(2));
    const payment = pickWeighted<string>([
      ["Card", 0.68],
      ["UPI", 0.24],
      ["Cash", 0.08],
    ]);
    const category = pickWeighted<string>([
      ["Electronics", 0.32],
      ["Apparel", 0.34],
      ["Home", 0.22],
      ["Books", 0.12],
    ]);
    const day = 1 + (i % 28);
    const month = 1 + (i % 3);
    return {
      order_id: `ORD-REF-${1001 + i}`,
      customer_age: age,
      quantity: qty,
      order_amount: amount,
      payment_method: payment,
      category,
      order_date: `2026-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
    };
  });

  const curRows = Array.from({ length: 140 }, (_, i) => {
    // Shifted distributions: older customers, higher amounts, UPI dominates
    let age: number | null = Math.round(Math.max(18, Math.min(72, normal(rng, 44, 7))));
    let qty = Math.max(1, Math.round(normal(rng, 2.6, 1.0)));
    let amount: number | null = Number(
      Math.max(20, normal(rng, 195, 42) * (qty / 2)).toFixed(2)
    );
    const payment = pickWeighted<string>([
      ["Card", 0.22],
      ["UPI", 0.72],
      ["Cash", 0.06],
    ]);
    const category = pickWeighted<string>([
      ["Electronics", 0.48],
      ["Apparel", 0.22],
      ["Home", 0.20],
      ["Books", 0.10],
    ]);
    const day = 1 + (i % 28);
    const month = 7 + (i % 3);
    let orderDate = `2026-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

    // Inject realistic messy values
    if (i === 12 || i === 55 || i === 91) age = null;
    if (i === 28 || i === 74) amount = null;
    if (i === 19) orderDate = "pending-date";
    if (i === 63) orderDate = "2026-14-39";
    if (i === 40) {
      // Extreme univariate + multivariate anomaly
      age = 19;
      qty = 1;
      amount = 1850;
    }
    if (i === 85) {
      amount = 1490;
      qty = 1;
    }
    if (i === 112) {
      amount = -45;
    }

    return {
      order_id: `ORD-CUR-${2001 + i}`,
      customer_age: age,
      quantity: qty,
      order_amount: amount,
      payment_method: payment,
      category,
      order_date: orderDate,
    };
  });

  // Inject 3 exact duplicate rows
  curRows.push({ ...curRows[4] });
  curRows.push({ ...curRows[17] });
  curRows.push({ ...curRows[52] });

  return {
    reference: buildDatasetFromObjects(refRows, "ecommerce_q1_baseline.csv"),
    current: buildDatasetFromObjects(curRows, "ecommerce_q3_current.csv"),
  };
}
