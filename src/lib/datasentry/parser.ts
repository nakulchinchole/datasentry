import Papa from "papaparse";
import type { CellValue, ParsedDataset, RawRow } from "./types";

const MISSING_TOKENS = new Set([
  "",
  "null",
  "none",
  "na",
  "n/a",
  "nan",
  "nil",
  "undefined",
  "-",
  "--",
]);

export function normalizeCellString(raw: unknown): string {
  if (raw === null || raw === undefined) return "";
  if (raw instanceof Date) {
    if (Number.isNaN(raw.getTime())) return "invalid-date";
    return raw.toISOString().slice(0, 10);
  }
  return String(raw).trim();
}

export function isMissingToken(value: unknown): boolean {
  if (value === null || value === undefined) return true;
  if (typeof value === "number") return Number.isNaN(value);
  const str = normalizeCellString(value).toLowerCase();
  return MISSING_TOKENS.has(str);
}

export function parseNumericCandidate(raw: string): number | null {
  const cleaned = raw.replace(/[$,\s]/g, "");
  if (cleaned === "" || !/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(cleaned)) {
    return null;
  }
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

export function parseStrictDate(raw: string): Date | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // ISO format: YYYY-MM-DD (optionally with time)
  const isoMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T\s](\d{2}):(\d{2})(?::(\d{2}))?)?/);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    if (month < 1 || month > 12 || day < 1 || day > 31) return null;
    const d = new Date(Date.UTC(year, month - 1, day));
    if (
      d.getUTCFullYear() !== year ||
      d.getUTCMonth() !== month - 1 ||
      d.getUTCDate() !== day
    ) {
      return null;
    }
    return d;
  }

  // DD/MM/YYYY or MM/DD/YYYY (strict check)
  const slashMatch = trimmed.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (slashMatch) {
    const a = Number(slashMatch[1]);
    const b = Number(slashMatch[2]);
    const year = Number(slashMatch[3]);
    // Ambiguous dates allowed only if valid calendar day/month
    let month = a;
    let day = b;
    if (a > 12 && b <= 12) {
      day = a;
      month = b;
    }
    if (month < 1 || month > 12 || day < 1 || day > 31) return null;
    const d = new Date(Date.UTC(year, month - 1, day));
    if (
      d.getUTCFullYear() !== year ||
      d.getUTCMonth() !== month - 1 ||
      d.getUTCDate() !== day
    ) {
      return null;
    }
    return d;
  }

  return null;
}

export function looksLikeDateString(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (/^\d{4}[-/]\d{1,2}[-/]\d{1,2}/.test(trimmed)) return true;
  if (/^\d{1,2}[-/]\d{1,2}[-/]\d{4}$/.test(trimmed)) return true;
  return false;
}

function buildDatasetFromRawRows(
  rawRows: Record<string, string>[],
  columns: string[],
  fileName: string,
  fileSizeBytes: number
): ParsedDataset {
  const cleanColumns = columns
    .map((c, idx) => {
      const trimmed = c.trim();
      return trimmed.length > 0 ? trimmed : `column_${idx + 1}`;
    });

  // Deduplicate duplicate header names safely
  const seen = new Map<string, number>();
  const uniqueColumns = cleanColumns.map((col) => {
    const count = seen.get(col) ?? 0;
    seen.set(col, count + 1);
    return count === 0 ? col : `${col}_${count + 1}`;
  });

  const normalizedRawRows: Record<string, string>[] = [];
  const rows: RawRow[] = [];

  for (const rawRow of rawRows) {
    const rawOut: Record<string, string> = {};
    const out: RawRow = {};
    let allEmpty = true;

    for (let i = 0; i < columns.length; i++) {
      const origKey = columns[i];
      const newKey = uniqueColumns[i];
      const strVal = normalizeCellString(rawRow[origKey]);
      rawOut[newKey] = strVal;

      if (isMissingToken(strVal)) {
        out[newKey] = null;
      } else {
        allEmpty = false;
        const asNum = parseNumericCandidate(strVal);
        if (asNum !== null && !/^0\d+$/.test(strVal)) {
          out[newKey] = asNum;
        } else {
          out[newKey] = strVal;
        }
      }
    }

    if (!allEmpty) {
      normalizedRawRows.push(rawOut);
      rows.push(out);
    }
  }

  return {
    fileName,
    fileSizeBytes,
    rowCount: rows.length,
    columnCount: uniqueColumns.length,
    columns: uniqueColumns,
    rows,
    rawRows: normalizedRawRows,
  };
}

export function buildDatasetFromObjects(
  records: Record<string, CellValue>[],
  fileName: string
): ParsedDataset {
  const colSet = new Set<string>();
  for (const r of records) {
    for (const k of Object.keys(r)) colSet.add(k);
  }
  const columns = Array.from(colSet);
  const rawRows: Record<string, string>[] = records.map((rec) => {
    const raw: Record<string, string> = {};
    for (const col of columns) {
      const val = rec[col];
      raw[col] = val === null || val === undefined ? "" : String(val);
    }
    return raw;
  });
  const approxBytes = new TextEncoder().encode(JSON.stringify(rawRows)).length;
  return buildDatasetFromRawRows(rawRows, columns, fileName, approxBytes);
}

export async function parseCsvFile(file: File): Promise<ParsedDataset> {
  return new Promise((resolve, reject) => {
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: "greedy",
      transformHeader: (h) => h.trim(),
      complete: (results) => {
        const columns =
          results.meta.fields && results.meta.fields.length > 0
            ? results.meta.fields
            : results.data[0]
            ? Object.keys(results.data[0])
            : [];
        if (columns.length === 0) {
          reject(new Error("The CSV file appears to be empty or missing headers."));
          return;
        }
        const ds = buildDatasetFromRawRows(
          results.data,
          columns,
          file.name,
          file.size
        );
        if (ds.rowCount === 0) {
          reject(new Error("The CSV file contains headers but no data rows."));
          return;
        }
        resolve(ds);
      },
      error: (err) => reject(new Error(`Failed to parse CSV: ${err.message}`)),
    });
  });
}

export async function parseExcelFile(file: File): Promise<ParsedDataset> {
  // Dynamically import ExcelJS so it only loads when reading/writing .xlsx
  const ExcelJS = (await import("exceljs")).default;
  const workbook = new ExcelJS.Workbook();
  const buffer = await file.arrayBuffer();
  await workbook.xlsx.load(buffer);

  const worksheet = workbook.worksheets[0];
  if (!worksheet) {
    throw new Error("The Excel workbook has no worksheets.");
  }

  const headerRow = worksheet.getRow(1);
  const columns: string[] = [];
  headerRow.eachCell({ includeEmpty: false }, (cell, colNumber) => {
    const val = normalizeExcelCell(cell.value);
    columns[colNumber - 1] = val || `column_${colNumber}`;
  });

  if (columns.length === 0) {
    throw new Error("The first worksheet appears to be empty or missing headers.");
  }

  const normalizedCols: string[] = [];
  for (let idx = 0; idx < columns.length; idx++) {
    normalizedCols.push(columns[idx] || `column_${idx + 1}`);
  }
  const rawRows: Record<string, string>[] = [];

  for (let r = 2; r <= worksheet.rowCount; r++) {
    const row = worksheet.getRow(r);
    const raw: Record<string, string> = {};
    let hasValue = false;
    for (let c = 1; c <= normalizedCols.length; c++) {
      const val = normalizeExcelCell(row.getCell(c).value);
      raw[normalizedCols[c - 1]] = val;
      if (val !== "") hasValue = true;
    }
    if (hasValue) rawRows.push(raw);
  }

  const ds = buildDatasetFromRawRows(
    rawRows,
    normalizedCols,
    file.name,
    file.size
  );
  if (ds.rowCount === 0) {
    throw new Error("The Excel worksheet contains headers but no data rows.");
  }
  return ds;
}

function normalizeExcelCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return "invalid-date";
    return value.toISOString().slice(0, 10);
  }
  if (typeof value === "object") {
    const v = value as Record<string, unknown>;
    if ("result" in v && v.result !== undefined) {
      return normalizeExcelCell(v.result);
    }
    if ("text" in v && typeof v.text === "string") {
      return v.text.trim();
    }
    if ("richText" in v && Array.isArray(v.richText)) {
      return v.richText
        .map((part) => (part && typeof part === "object" && "text" in part ? String(part.text) : ""))
        .join("")
        .trim();
    }
  }
  return String(value).trim();
}

export async function parseUploadedFile(file: File): Promise<ParsedDataset> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith(".csv")) {
    return parseCsvFile(file);
  }
  if (lower.endsWith(".xlsx")) {
    return parseExcelFile(file);
  }
  throw new Error(
    "Unsupported file format. Please upload a .csv or .xlsx file."
  );
}
