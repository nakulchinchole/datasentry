import type { AnalysisResult } from "./types";

function triggerDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function escapeCsvCell(value: unknown): string {
  const s = value === null || value === undefined ? "" : String(value);
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function baseName(fileName: string): string {
  return fileName.replace(/\.[^.]+$/, "").replace(/[^a-zA-Z0-9_-]/g, "_");
}

export function downloadJsonReport(result: AnalysisResult): void {
  const payload = {
    platform: "DataSentry - Intelligent Data Quality & Anomaly Detection Platform",
    generatedAt: result.generatedAt,
    dataset: {
      fileName: result.dataset.fileName,
      rowCount: result.dataset.rowCount,
      columnCount: result.dataset.columnCount,
      columns: result.dataset.columns,
    },
    score: result.score,
    quality: {
      ...result.quality,
      invalidFormatIssues: result.quality.invalidFormatIssues.slice(0, 500),
    },
    profiles: result.profiles.map((p) => ({
      name: p.name,
      inferredType: p.inferredType,
      missingCount: p.missingCount,
      missingPct: p.missingPct,
      uniqueCount: p.uniqueCount,
      mean: p.mean,
      median: p.median,
      std: p.std,
      min: p.min,
      max: p.max,
      q1: p.q1,
      q3: p.q3,
      iqr: p.iqr,
    })),
    anomalies: {
      numericColumnsUsed: result.anomalies.numericColumnsUsed,
      isolationThresholdUsed: result.anomalies.isolationThresholdUsed,
      columnSummaries: result.anomalies.columnSummaries,
      flaggedRows: result.anomalies.flaggedRows.slice(0, 500),
    },
    drift: result.drift,
    recommendations: result.recommendations,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json;charset=utf-8",
  });
  triggerDownload(blob, `datasentry_${baseName(result.dataset.fileName)}_report.json`);
}

export function downloadFlaggedCsv(result: AnalysisResult): void {
  const dupSet = new Set(result.quality.duplicateRowIndices);
  const invalidMap = new Map<number, string[]>();
  for (const iss of result.quality.invalidFormatIssues) {
    const list = invalidMap.get(iss.rowIndex) ?? [];
    list.push(`${iss.column}="${iss.rawValue}" (${iss.expectedType})`);
    invalidMap.set(iss.rowIndex, list);
  }
  const anomalyMap = new Map(
    result.anomalies.flaggedRows.map((r) => [r.rowIndex, r])
  );

  const issueIndices = new Set<number>([
    ...result.quality.missingRowIndices,
    ...result.quality.duplicateRowIndices,
    ...invalidMap.keys(),
    ...anomalyMap.keys(),
  ]);

  const headers = [
    "row_number",
    "issue_tags",
    "anomaly_methods",
    "isolation_score",
    "details",
    ...result.dataset.columns,
  ];
  const lines: string[] = [headers.map(escapeCsvCell).join(",")];

  for (const idx of Array.from(issueIndices).sort((a, b) => a - b)) {
    const tags: string[] = [];
    const details: string[] = [];
    const row = result.dataset.rows[idx];

    const missingCols = result.dataset.columns.filter(
      (c) => row[c] === null || row[c] === undefined
    );
    if (missingCols.length > 0) {
      tags.push("Missing");
      details.push(`Missing: ${missingCols.join(", ")}`);
    }
    if (dupSet.has(idx)) {
      tags.push("Duplicate");
      details.push("Exact duplicate of earlier row");
    }
    if (invalidMap.has(idx)) {
      tags.push("Invalid Format");
      details.push(`Invalid: ${invalidMap.get(idx)!.join("; ")}`);
    }
    const anom = anomalyMap.get(idx);
    if (anom) {
      tags.push("Anomaly");
      details.push(anom.details.join("; "));
    }

    const rowCells = [
      idx + 1,
      tags.join(" | "),
      anom ? anom.methods.join(" | ") : "",
      anom?.isolationScore !== undefined ? anom.isolationScore.toFixed(4) : "",
      details.join(" | "),
      ...result.dataset.columns.map((c) => result.dataset.rawRows[idx][c]),
    ];
    lines.push(rowCells.map(escapeCsvCell).join(","));
  }

  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
  triggerDownload(
    blob,
    `datasentry_${baseName(result.dataset.fileName)}_flagged_rows.csv`
  );
}

export async function downloadExcelReport(result: AnalysisResult): Promise<void> {
  const ExcelJS = (await import("exceljs")).default;
  const wb = new ExcelJS.Workbook();
  wb.creator = "DataSentry";
  wb.created = new Date();

  const headerStyle = {
    font: { bold: true, color: { argb: "FFFFFFFF" } },
    fill: { type: "pattern" as const, pattern: "solid" as const, fgColor: { argb: "FF1E3A8A" } },
  };

  // Sheet 1: Overview & Score
  const overview = wb.addWorksheet("Overview");
  overview.columns = [
    { header: "Metric", key: "metric", width: 32 },
    { header: "Value", key: "value", width: 38 },
  ];
  overview.getRow(1).eachCell((cell) => Object.assign(cell, headerStyle));
  overview.addRows([
    { metric: "Dataset File", value: result.dataset.fileName },
    { metric: "Generated At", value: new Date(result.generatedAt).toLocaleString() },
    { metric: "Total Rows", value: result.dataset.rowCount },
    { metric: "Total Columns", value: result.dataset.columnCount },
    { metric: "Overall Quality Score", value: `${result.score.overall} / 100 (${result.score.grade})` },
    { metric: "Status", value: result.score.statusLabel },
    { metric: "Missing Cells", value: `${result.quality.missingCells} / ${result.quality.totalCells}` },
    { metric: "Duplicate Rows", value: result.quality.duplicateRowCount },
    { metric: "Invalid Format Cells", value: result.quality.invalidFormatCount },
    { metric: "Anomalous Rows (Combined)", value: result.anomalies.combinedFlaggedIndices.length },
    { metric: "Drift Status", value: result.drift ? result.drift.overallStatus : "No reference dataset uploaded" },
  ]);

  overview.addRow({});
  const dimHeader = overview.addRow({ metric: "Dimension", value: "Score / Weight / Points" });
  dimHeader.font = { bold: true };
  for (const d of result.score.dimensions) {
    overview.addRow({
      metric: d.label,
      value: `${d.rawPct}% (${d.numerator}/${d.denominator}) | Weight ${d.weightPct}% | +${d.weightedPoints} pts`,
    });
  }

  // Sheet 2: Column Profile
  const profSheet = wb.addWorksheet("Column Profile");
  profSheet.columns = [
    { header: "Column", key: "name", width: 22 },
    { header: "Type", key: "type", width: 14 },
    { header: "Missing", key: "missing", width: 10 },
    { header: "Missing %", key: "missingPct", width: 12 },
    { header: "Unique", key: "unique", width: 10 },
    { header: "Mean", key: "mean", width: 14 },
    { header: "Median", key: "median", width: 14 },
    { header: "Std", key: "std", width: 14 },
    { header: "Min", key: "min", width: 14 },
    { header: "Max", key: "max", width: 14 },
  ];
  profSheet.getRow(1).eachCell((cell) => Object.assign(cell, headerStyle));
  for (const p of result.profiles) {
    profSheet.addRow({
      name: p.name,
      type: p.inferredType,
      missing: p.missingCount,
      missingPct: `${p.missingPct.toFixed(1)}%`,
      unique: p.uniqueCount,
      mean: p.mean !== undefined ? Number(p.mean.toFixed(2)) : "",
      median: p.median !== undefined ? Number(p.median.toFixed(2)) : "",
      std: p.std !== undefined ? Number(p.std.toFixed(2)) : "",
      min: p.min !== undefined ? Number(p.min.toFixed(2)) : p.minDate ?? "",
      max: p.max !== undefined ? Number(p.max.toFixed(2)) : p.maxDate ?? "",
    });
  }

  // Sheet 3: Anomalies
  const anomSheet = wb.addWorksheet("Anomalies");
  anomSheet.columns = [
    { header: "Row #", key: "row", width: 10 },
    { header: "Detected By", key: "methods", width: 28 },
    { header: "Isolation Score", key: "iso", width: 16 },
    { header: "Details", key: "details", width: 52 },
  ];
  anomSheet.getRow(1).eachCell((cell) => Object.assign(cell, headerStyle));
  for (const r of result.anomalies.flaggedRows.slice(0, 1000)) {
    anomSheet.addRow({
      row: r.rowIndex + 1,
      methods: r.methods.join(", "),
      iso: r.isolationScore !== undefined ? Number(r.isolationScore.toFixed(4)) : "",
      details: r.details.join(" | "),
    });
  }

  // Sheet 4: Drift Report (if present)
  if (result.drift) {
    const driftSheet = wb.addWorksheet("Drift Report");
    driftSheet.columns = [
      { header: "Column", key: "column", width: 22 },
      { header: "Type", key: "type", width: 14 },
      { header: "Status", key: "status", width: 14 },
      { header: "PSI", key: "psi", width: 12 },
      { header: "KS Stat (D)", key: "ks", width: 12 },
      { header: "KS p-value", key: "pval", width: 14 },
      { header: "JSD (base-2)", key: "jsd", width: 14 },
      { header: "JS Distance", key: "jsDist", width: 14 },
    ];
    driftSheet.getRow(1).eachCell((cell) => Object.assign(cell, headerStyle));
    for (const c of result.drift.columns) {
      driftSheet.addRow({
        column: c.column,
        type: c.inferredType,
        status: c.overallSeverity,
        psi: c.psi !== null ? Number(c.psi.toFixed(4)) : "",
        ks: c.ksStatistic !== null ? Number(c.ksStatistic.toFixed(4)) : "",
        pval: c.ksPValue !== null ? Number(c.ksPValue.toExponential(2)) : "",
        jsd: c.jsDivergence !== null ? Number(c.jsDivergence.toFixed(4)) : "",
        jsDist: c.jsDistance !== null ? Number(c.jsDistance.toFixed(4)) : "",
      });
    }
  }

  // Sheet 5: Recommendations
  const recSheet = wb.addWorksheet("Recommendations");
  recSheet.columns = [
    { header: "Priority", key: "priority", width: 12 },
    { header: "Category", key: "category", width: 16 },
    { header: "Issue", key: "title", width: 40 },
    { header: "Recommended Action", key: "action", width: 58 },
  ];
  recSheet.getRow(1).eachCell((cell) => Object.assign(cell, headerStyle));
  for (const rec of result.recommendations) {
    recSheet.addRow({
      priority: rec.priority,
      category: rec.category,
      title: rec.title,
      action: rec.action,
    });
  }

  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  triggerDownload(
    blob,
    `datasentry_${baseName(result.dataset.fileName)}_report.xlsx`
  );
}

export function downloadHtmlReport(result: AnalysisResult): void {
  const dimRows = result.score.dimensions
    .map(
      (d) => `
      <tr>
        <td><strong>${escapeHtml(d.label)}</strong></td>
        <td>${d.numerator} / ${d.denominator}</td>
        <td>${d.rawPct.toFixed(2)}%</td>
        <td>${d.weightPct.toFixed(0)}%</td>
        <td><strong>+${d.weightedPoints.toFixed(2)}</strong></td>
      </tr>`
    )
    .join("");

  const recItems = result.recommendations
    .map(
      (r) => `
      <div class="rec rec-${r.priority.toLowerCase()}">
        <div class="rec-head"><span class="badge">${escapeHtml(r.priority)}</span> <strong>${escapeHtml(r.title)}</strong></div>
        <p>${escapeHtml(r.detail)}</p>
        <p class="action"><em>Action:</em> ${escapeHtml(r.action)}</p>
      </div>`
    )
    .join("");

  const driftSection = result.drift
    ? `<h2>Data Drift Report</h2>
       <p>Reference: <strong>${escapeHtml(result.drift.referenceFileName)}</strong> vs. Current: <strong>${escapeHtml(result.drift.currentFileName)}</strong> — Overall: <strong>${escapeHtml(result.drift.overallStatus)}</strong></p>
       <table>
         <thead><tr><th>Column</th><th>Type</th><th>Status</th><th>PSI</th><th>KS D / p</th><th>JSD (base-2)</th></tr></thead>
         <tbody>
         ${result.drift.columns
           .map(
             (c) => `<tr>
               <td>${escapeHtml(c.column)}</td>
               <td>${escapeHtml(c.inferredType)}</td>
               <td>${escapeHtml(c.overallSeverity)}</td>
               <td>${c.psi !== null ? c.psi.toFixed(3) : "—"}</td>
               <td>${c.ksStatistic !== null ? `${c.ksStatistic.toFixed(3)} (p=${c.ksPValue!.toExponential(1)})` : "—"}</td>
               <td>${c.jsDivergence !== null ? c.jsDivergence.toFixed(3) : "—"}</td>
             </tr>`
           )
           .join("")}
         </tbody>
       </table>`
    : "";

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>DataSentry Report - ${escapeHtml(result.dataset.fileName)}</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0f172a; max-width: 960px; margin: 32px auto; padding: 0 24px; line-height: 1.5; }
  h1 { color: #1e3a8a; margin-bottom: 4px; }
  .subtitle { color: #475569; margin-top: 0; }
  .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin: 24px 0; }
  .kpi { border: 1px solid #cbd5e1; border-radius: 10px; padding: 14px; background: #f8fafc; }
  .kpi .val { font-size: 24px; font-weight: 700; color: #1e3a8a; }
  .kpi .lbl { font-size: 12px; color: #475569; text-transform: uppercase; letter-spacing: .04em; }
  table { width: 100%; border-collapse: collapse; margin: 12px 0 24px; font-size: 14px; }
  th, td { text-align: left; padding: 9px 10px; border-bottom: 1px solid #e2e8f0; }
  th { background: #1e3a8a; color: #fff; }
  .rec { border-left: 4px solid #2563eb; background: #f8fafc; padding: 12px 14px; margin-bottom: 10px; border-radius: 6px; }
  .rec-critical { border-left-color: #dc2626; }
  .rec-warning { border-left-color: #d97706; }
  .badge { font-size: 11px; font-weight: 700; text-transform: uppercase; padding: 2px 6px; border-radius: 4px; background: #e2e8f0; margin-right: 6px; }
  .action { color: #334155; margin-bottom: 0; }
  footer { margin-top: 32px; font-size: 12px; color: #64748b; border-top: 1px solid #e2e8f0; padding-top: 12px; }
</style>
</head>
<body>
  <h1>DataSentry Quality Report</h1>
  <p class="subtitle">Turning Messy Data into Reliable Intelligence &bull; File: <strong>${escapeHtml(result.dataset.fileName)}</strong> &bull; Generated: ${escapeHtml(new Date(result.generatedAt).toLocaleString())}</p>
  <div class="kpis">
    <div class="kpi"><div class="lbl">Quality Score</div><div class="val">${result.score.overall.toFixed(2)} / 100 (${result.score.grade})</div></div>
    <div class="kpi"><div class="lbl">Rows / Columns</div><div class="val">${result.dataset.rowCount} / ${result.dataset.columnCount}</div></div>
    <div class="kpi"><div class="lbl">Missing / Duplicates</div><div class="val">${result.quality.missingCells} / ${result.quality.duplicateRowCount}</div></div>
    <div class="kpi"><div class="lbl">Anomalous Rows</div><div class="val">${result.anomalies.combinedFlaggedIndices.length}</div></div>
  </div>
  <h2>Data Quality Score Breakdown</h2>
  <table>
    <thead><tr><th>Dimension</th><th>Ratio</th><th>Raw %</th><th>Weight</th><th>Weighted Points</th></tr></thead>
    <tbody>${dimRows}</tbody>
  </table>
  ${driftSection}
  <h2>Intelligent Recommendations</h2>
  ${recItems}
  <footer>Generated in-browser by DataSentry. Zero data left your device.</footer>
</body>
</html>`;

  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  triggerDownload(
    blob,
    `datasentry_${baseName(result.dataset.fileName)}_report.html`
  );
}
