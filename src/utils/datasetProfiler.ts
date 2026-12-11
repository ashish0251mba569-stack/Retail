import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import type {
  CategoryFrequency,
  ColumnProfile,
  ColumnSemanticType,
  CorrelationPair,
  DatasetProfile,
  DatetimeStats,
  HistogramBin,
  NumericStats,
  ParsedWorkbook,
  QualityIssue,
} from '../types/analytics';

const MISSING_TOKENS = new Set([
  '',
  'na',
  'n/a',
  'null',
  'none',
  'nan',
  'nil',
  '-',
  '--',
  '?',
  '#n/a',
  '#value!',
  '#ref!',
  '#div/0!',
  'undefined',
]);

const BOOLEAN_TOKENS = new Set(['true', 'false', 'yes', 'no', 'y', 'n', '0', '1']);
const STRICT_BOOLEAN_WORDS = new Set(['true', 'false', 'yes', 'no', 'y', 'n']);

function isMissing(raw: unknown): boolean {
  if (raw === null || raw === undefined) return true;
  const trimmed = String(raw).trim().toLowerCase();
  return MISSING_TOKENS.has(trimmed);
}

function normalizeCellValue(raw: unknown): string {
  if (raw === null || raw === undefined) return '';
  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    return raw.toISOString().slice(0, 19).replace('T', ' ');
  }
  return String(raw).trim();
}

function parseFlexibleNumber(val: string): { num: number | null; formatted: boolean } {
  const s = val.trim();
  if (!s) return { num: null, formatted: false };
  // Standard number
  if (/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(s)) {
    const n = Number(s);
    return Number.isFinite(n) ? { num: n, formatted: false } : { num: null, formatted: false };
  }
  // Formatted currency / comma-separated / percentage
  const cleaned = s.replace(/^[$€£¥₹]\s*/, '').replace(/%$/, '').replace(/,/g, '').trim();
  if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(cleaned)) {
    const n = Number(cleaned);
    return Number.isFinite(n) ? { num: n, formatted: true } : { num: null, formatted: false };
  }
  return { num: null, formatted: false };
}

function parseDateValue(val: string, colName: string): Date | null {
  const s = val.trim();
  if (!s || s.length < 6) return null;
  // Reject plain numbers unless column clearly suggests a date
  if (/^\d+(\.\d+)?$/.test(s)) {
    if (/^(19|20)\d{2}$/.test(s) && /year|date|yr/i.test(colName)) {
      return new Date(Number(s), 0, 1);
    }
    return null;
  }
  // Common date formats: YYYY-MM-DD, MM/DD/YYYY, DD-MM-YYYY, ISO timestamps, Month Day Year
  const looksLikeDate =
    /^\d{4}[-/]\d{1,2}[-/]\d{1,2}/.test(s) ||
    /^\d{1,2}[-/]\d{1,2}[-/]\d{2,4}/.test(s) ||
    /^[A-Za-z]{3,9}\s+\d{1,2},?\s+\d{4}/.test(s) ||
    /^\d{4}-\d{2}-\d{2}T/.test(s);

  if (!looksLikeDate) return null;
  const parsed = Date.parse(s);
  if (Number.isNaN(parsed)) return null;
  const d = new Date(parsed);
  const year = d.getFullYear();
  if (year < 1900 || year > 2150) return null;
  return d;
}

function computePercentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = (sorted.length - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}

function buildHistogram(sorted: number[], binCount = 8): HistogramBin[] {
  if (sorted.length === 0) return [];
  const min = sorted[0];
  const max = sorted[sorted.length - 1];
  if (min === max) {
    return [{ label: `${formatShortNum(min)}`, count: sorted.length, pct: 100 }];
  }
  const width = (max - min) / binCount;
  const counts = new Array<number>(binCount).fill(0);
  for (const v of sorted) {
    let idx = Math.floor((v - min) / width);
    if (idx >= binCount) idx = binCount - 1;
    if (idx < 0) idx = 0;
    counts[idx]++;
  }
  return counts.map((count, i) => {
    const start = min + i * width;
    const end = start + width;
    return {
      label: `${formatShortNum(start)}–${formatShortNum(end)}`,
      count,
      pct: Math.round((count / sorted.length) * 1000) / 10,
    };
  });
}

function formatShortNum(n: number): string {
  if (Math.abs(n) >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (Math.abs(n) >= 10_000) return `${(n / 1_000).toFixed(1)}k`;
  if (Number.isInteger(n)) return String(n);
  return n.toFixed(1);
}

function computeNumericStats(values: number[]): NumericStats {
  const sorted = [...values].sort((a, b) => a - b);
  const n = sorted.length;
  const min = sorted[0];
  const max = sorted[n - 1];
  const sum = sorted.reduce((acc, v) => acc + v, 0);
  const mean = sum / n;
  const median = computePercentile(sorted, 0.5);
  const q1 = computePercentile(sorted, 0.25);
  const q3 = computePercentile(sorted, 0.75);
  const iqr = q3 - q1;

  let m2 = 0;
  let m3 = 0;
  for (const v of sorted) {
    const diff = v - mean;
    m2 += diff * diff;
    m3 += diff * diff * diff;
  }
  const variance = n > 1 ? m2 / (n - 1) : 0;
  const stdDev = Math.sqrt(variance);
  const popStd = Math.sqrt(m2 / n);
  const skewness = popStd > 0 ? m3 / n / Math.pow(popStd, 3) : 0;

  const lowerFence = q1 - 1.5 * iqr;
  const upperFence = q3 + 1.5 * iqr;
  let outlierCount = 0;
  let zeroCount = 0;
  let negativeCount = 0;

  for (const v of sorted) {
    if (v === 0) zeroCount++;
    if (v < 0) negativeCount++;
    if (iqr > 0 && (v < lowerFence || v > upperFence)) outlierCount++;
  }

  return {
    min,
    max,
    mean,
    median,
    stdDev,
    q1,
    q3,
    iqr,
    skewness,
    zeroCount,
    negativeCount,
    outlierCount,
    outlierPct: Math.round((outlierCount / n) * 1000) / 10,
    histogram: buildHistogram(sorted, 8),
  };
}

function sanitizeHeaders(rawHeaders: string[]): string[] {
  const seen = new Map<string, number>();
  return rawHeaders.map((h, idx) => {
    const base = (h ?? '').trim() || `Column_${idx + 1}`;
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    return count === 0 ? base : `${base}_${count + 1}`;
  });
}

function isLikelyIdentifier(
  colName: string,
  nonNullStrings: string[],
  uniqueCount: number,
  numericValues: number[] | null
): boolean {
  const n = nonNullStrings.length;
  if (n < 5) return false;
  const uniqueRatio = uniqueCount / n;
  const nameHint = /(^id$|_id$|id$|^uuid$|^guid$|^key$|_key$|^code$|email|phone|ssn|account_no|invoice_no|order_no|ticket_id)/i.test(
    colName.trim()
  );

  // UUID pattern check
  const uuidMatches = nonNullStrings
    .slice(0, 20)
    .filter((v) => /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(v)).length;
  if (uuidMatches >= Math.min(10, nonNullStrings.length * 0.8)) return true;

  if (nameHint && uniqueRatio >= 0.85) return true;

  // Monotonically increasing integer sequence (e.g. 1,2,3,4... or 1001,1002,1003...)
  if (numericValues && numericValues.length === n && uniqueRatio === 1) {
    const allInts = numericValues.every((v) => Number.isInteger(v));
    if (allInts) {
      let stepOneCount = 0;
      for (let i = 1; i < Math.min(numericValues.length, 50); i++) {
        if (numericValues[i] - numericValues[i - 1] === 1) stepOneCount++;
      }
      if (stepOneCount >= Math.min(numericValues.length - 1, 45) * 0.9) return true;
    }
  }

  return false;
}

function computePearsonCorrelations(
  numericColumns: { name: string; values: (number | null)[] }[]
): CorrelationPair[] {
  const pairs: CorrelationPair[] = [];
  for (let i = 0; i < numericColumns.length; i++) {
    for (let j = i + 1; j < numericColumns.length; j++) {
      const a = numericColumns[i];
      const b = numericColumns[j];
      const pairedX: number[] = [];
      const pairedY: number[] = [];
      for (let k = 0; k < a.values.length; k++) {
        const vx = a.values[k];
        const vy = b.values[k];
        if (vx !== null && vy !== null) {
          pairedX.push(vx);
          pairedY.push(vy);
        }
      }
      if (pairedX.length < 5) continue;
      const meanX = pairedX.reduce((s, v) => s + v, 0) / pairedX.length;
      const meanY = pairedY.reduce((s, v) => s + v, 0) / pairedY.length;
      let num = 0;
      let denX = 0;
      let denY = 0;
      for (let k = 0; k < pairedX.length; k++) {
        const dx = pairedX[k] - meanX;
        const dy = pairedY[k] - meanY;
        num += dx * dy;
        denX += dx * dx;
        denY += dy * dy;
      }
      const den = Math.sqrt(denX * denY);
      if (den === 0) continue;
      const r = num / den;
      if (Math.abs(r) >= 0.45) {
        pairs.push({
          colA: a.name,
          colB: b.name,
          pearsonR: Math.round(r * 1000) / 1000,
          strength: Math.abs(r) >= 0.75 ? 'Strong' : 'Moderate',
        });
      }
    }
  }
  return pairs.sort((x, y) => Math.abs(y.pearsonR) - Math.abs(x.pearsonR)).slice(0, 10);
}

export function buildDatasetProfile(
  fileName: string,
  fileFormat: 'CSV' | 'Excel',
  fileSizeBytes: number,
  headers: string[],
  rows: Record<string, string>[],
  sheetName: string | undefined,
  availableSheets: string[]
): DatasetProfile {
  const rowCount = rows.length;
  const columnCount = headers.length;
  const totalCells = rowCount * columnCount;

  // Duplicate row check
  const rowFingerprints = new Set<string>();
  let duplicateRowCount = 0;
  for (const row of rows) {
    const key = headers.map((h) => row[h] ?? '').join('\u0001');
    if (rowFingerprints.has(key)) {
      duplicateRowCount++;
    } else {
      rowFingerprints.add(key);
    }
  }

  let totalMissingCells = 0;
  const columns: ColumnProfile[] = [];
  const numericSeriesForCorr: { name: string; values: (number | null)[] }[] = [];

  for (let colIdx = 0; colIdx < headers.length; colIdx++) {
    const colName = headers[colIdx];
    const rawValues = rows.map((r) => r[colName] ?? '');
    const nonNullValues: string[] = [];
    let missingCount = 0;

    for (const val of rawValues) {
      if (isMissing(val)) {
        missingCount++;
      } else {
        nonNullValues.push(val);
      }
    }

    totalMissingCells += missingCount;
    const nonNullCount = nonNullValues.length;
    const missingPct = rowCount > 0 ? Math.round((missingCount / rowCount) * 1000) / 10 : 0;

    const uniqueSet = new Set(nonNullValues);
    const uniqueCount = uniqueSet.size;
    const uniquePct = nonNullCount > 0 ? Math.round((uniqueCount / nonNullCount) * 1000) / 10 : 0;
    const isConstant = nonNullCount > 0 && uniqueCount <= 1;

    // Sample values (up to 5 distinct representative values)
    const sampleValues = Array.from(uniqueSet).slice(0, 5);

    if (nonNullCount === 0) {
      columns.push({
        name: colName,
        index: colIdx,
        semanticType: 'Empty',
        rawPrimitive: 'empty',
        totalCount: rowCount,
        nonNullCount: 0,
        missingCount,
        missingPct,
        uniqueCount: 0,
        uniquePct: 0,
        sampleValues: [],
        hasStringEncodedNumeric: false,
        hasWhitespaceOrCaseNoise: false,
        isConstant: true,
      });
      continue;
    }

    // Check Boolean
    const lowerValues = nonNullValues.map((v) => v.toLowerCase());
    const allBoolTokens = lowerValues.every((v) => BOOLEAN_TOKENS.has(v));
    const hasStrictBoolWords = lowerValues.some((v) => STRICT_BOOLEAN_WORDS.has(v));
    const isBinaryZeroOne =
      uniqueCount <= 2 && lowerValues.every((v) => v === '0' || v === '1') && /(is_|has_|flag|churn|active|approved|target|default|fraud|converted)/i.test(colName);

    // Check Numeric
    let numericSuccess = 0;
    let formattedNumericCount = 0;
    const parsedNumbers: number[] = [];
    const alignedNumbers: (number | null)[] = new Array(rowCount).fill(null);

    for (let r = 0; r < rawValues.length; r++) {
      const rv = rawValues[r];
      if (isMissing(rv)) continue;
      const { num, formatted } = parseFlexibleNumber(rv);
      if (num !== null) {
        numericSuccess++;
        if (formatted) formattedNumericCount++;
        parsedNumbers.push(num);
        alignedNumbers[r] = num;
      }
    }

    const numericRatio = numericSuccess / nonNullCount;

    // Check Datetime
    let dateSuccess = 0;
    const parsedDates: Date[] = [];
    for (const v of nonNullValues) {
      const d = parseDateValue(v, colName);
      if (d) {
        dateSuccess++;
        parsedDates.push(d);
      }
    }
    const dateRatio = dateSuccess / nonNullCount;

    // Detect casing / whitespace noise on categoricals
    const caseNormalizedSet = new Set(nonNullValues.map((v) => v.trim().toLowerCase()));
    const hasWhitespaceOrCaseNoise = caseNormalizedSet.size < uniqueCount;

    let semanticType: ColumnSemanticType = 'Categorical (Low Card.)';
    let rawPrimitive: ColumnProfile['rawPrimitive'] = 'string';
    let numericStats: NumericStats | undefined;
    let topCategories: CategoryFrequency[] | undefined;
    let majorityClassPct: number | undefined;
    let datetimeStats: DatetimeStats | undefined;
    let avgStringLength: number | undefined;

    if ((allBoolTokens && hasStrictBoolWords && uniqueCount <= 4) || isBinaryZeroOne) {
      semanticType = 'Boolean';
      rawPrimitive = 'boolean';
      const freq = new Map<string, number>();
      for (const v of nonNullValues) {
        freq.set(v, (freq.get(v) ?? 0) + 1);
      }
      topCategories = Array.from(freq.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6)
        .map(([value, count]) => ({
          value,
          count,
          pct: Math.round((count / nonNullCount) * 1000) / 10,
        }));
      majorityClassPct = topCategories[0]?.pct;
    } else if (dateRatio >= 0.85) {
      semanticType = 'Datetime';
      rawPrimitive = 'date';
      const sortedTimes = parsedDates.map((d) => d.getTime()).sort((a, b) => a - b);
      const minD = new Date(sortedTimes[0]);
      const maxD = new Date(sortedTimes[sortedTimes.length - 1]);
      const spanDays = Math.round((maxD.getTime() - minD.getTime()) / (1000 * 60 * 60 * 24));
      datetimeStats = {
        minDate: minD.toISOString().slice(0, 10),
        maxDate: maxD.toISOString().slice(0, 10),
        spanDays,
      };
    } else if (numericRatio >= 0.9) {
      rawPrimitive = numericRatio === 1 ? 'number' : 'mixed';
      if (isLikelyIdentifier(colName, nonNullValues, uniqueCount, parsedNumbers)) {
        semanticType = 'Identifier';
      } else {
        const allInts = parsedNumbers.every((n) => Number.isInteger(n));
        semanticType =
          allInts && uniqueCount <= 25 && uniquePct < 40
            ? 'Numeric (Discrete)'
            : 'Numeric (Continuous)';
        numericStats = computeNumericStats(parsedNumbers);
        if (!isConstant) {
          numericSeriesForCorr.push({ name: colName, values: alignedNumbers });
        }
      }
    } else {
      // String / Categorical / Identifier / Free Text
      rawPrimitive = numericRatio > 0.15 ? 'mixed' : 'string';
      const totalLen = nonNullValues.reduce((s, v) => s + v.length, 0);
      avgStringLength = Math.round((totalLen / nonNullCount) * 10) / 10;
      const avgWords =
        nonNullValues.reduce((s, v) => s + v.trim().split(/\s+/).length, 0) / nonNullCount;

      if (isLikelyIdentifier(colName, nonNullValues, uniqueCount, null)) {
        semanticType = 'Identifier';
      } else if ((avgWords > 4 || avgStringLength > 45) && uniquePct > 50) {
        semanticType = 'Free Text';
      } else if (uniqueCount <= 20 || uniquePct < 20) {
        semanticType = 'Categorical (Low Card.)';
      } else {
        semanticType = 'Categorical (High Card.)';
      }

      const freq = new Map<string, number>();
      for (const v of nonNullValues) {
        freq.set(v, (freq.get(v) ?? 0) + 1);
      }
      topCategories = Array.from(freq.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6)
        .map(([value, count]) => ({
          value,
          count,
          pct: Math.round((count / nonNullCount) * 1000) / 10,
        }));
      majorityClassPct = topCategories[0]?.pct;
    }

    columns.push({
      name: colName,
      index: colIdx,
      semanticType,
      rawPrimitive,
      totalCount: rowCount,
      nonNullCount,
      missingCount,
      missingPct,
      uniqueCount,
      uniquePct,
      sampleValues,
      hasStringEncodedNumeric: formattedNumericCount > 0,
      hasWhitespaceOrCaseNoise,
      isConstant,
      numericStats,
      topCategories,
      majorityClassPct,
      datetimeStats,
      avgStringLength,
    });
  }

  const completenessPct =
    totalCells > 0 ? Math.round(((totalCells - totalMissingCells) / totalCells) * 1000) / 10 : 100;
  const duplicateRowPct =
    rowCount > 0 ? Math.round((duplicateRowCount / rowCount) * 1000) / 10 : 0;

  const typeBreakdown = {
    numeric: columns.filter((c) => c.semanticType.startsWith('Numeric')).length,
    categorical: columns.filter((c) => c.semanticType.startsWith('Categorical')).length,
    datetime: columns.filter((c) => c.semanticType === 'Datetime').length,
    boolean: columns.filter((c) => c.semanticType === 'Boolean').length,
    identifier: columns.filter((c) => c.semanticType === 'Identifier').length,
    text: columns.filter((c) => c.semanticType === 'Free Text').length,
    empty: columns.filter((c) => c.semanticType === 'Empty').length,
  };

  const qualityIssues = detectQualityIssues(rowCount, columnCount, duplicateRowCount, duplicateRowPct, columns);
  const topCorrelations = computePearsonCorrelations(numericSeriesForCorr);

  return {
    fileName,
    fileFormat,
    fileSizeBytes,
    sheetName,
    availableSheets,
    rowCount,
    columnCount,
    totalCells,
    missingCells: totalMissingCells,
    completenessPct,
    duplicateRowCount,
    duplicateRowPct,
    typeBreakdown,
    columns,
    qualityIssues,
    topCorrelations,
    sampleRows: rows.slice(0, 8),
  };
}

function detectQualityIssues(
  rowCount: number,
  columnCount: number,
  duplicateRowCount: number,
  duplicateRowPct: number,
  columns: ColumnProfile[]
): QualityIssue[] {
  const issues: QualityIssue[] = [];

  if (rowCount < 80) {
    issues.push({
      id: 'sample-size-small',
      severity: rowCount < 30 ? 'critical' : 'warning',
      category: 'Sample Size',
      column: 'Dataset-wide',
      title: `Small sample size (${rowCount} rows)`,
      detail: `Only ${rowCount} observations across ${columnCount} columns; complex non-linear models risk severe overfitting.`,
      recommendation: 'Favor regularized linear models, shallow trees, LOOCV/k-fold CV, or non-parametric statistical tests.',
    });
  }

  if (duplicateRowCount > 0) {
    issues.push({
      id: 'duplicate-rows',
      severity: duplicateRowPct > 5 ? 'critical' : 'warning',
      category: 'Duplicates',
      column: 'Dataset-wide',
      title: `${duplicateRowCount} duplicate rows (${duplicateRowPct}%)`,
      detail: 'Exact duplicate records inflate model validation scores if leaked across train/test splits.',
      recommendation: 'Deduplicate records prior to splitting unless duplicates represent true weighted event logs.',
    });
  }

  for (const col of columns) {
    if (col.semanticType === 'Empty' || col.isConstant) {
      issues.push({
        id: `const-${col.name}`,
        severity: 'warning',
        category: 'Zero Variance',
        column: col.name,
        title: col.semanticType === 'Empty' ? `100% empty column` : `Zero-variance constant column`,
        detail:
          col.semanticType === 'Empty'
            ? `Column "${col.name}" contains no non-missing observations.`
            : `Column "${col.name}" has only 1 unique value (${col.sampleValues[0] ?? ''}), carrying zero predictive signal.`,
        recommendation: 'Drop column from feature matrix prior to modeling.',
      });
      continue;
    }

    if (col.missingPct > 0) {
      issues.push({
        id: `missing-${col.name}`,
        severity: col.missingPct >= 25 ? 'critical' : col.missingPct >= 5 ? 'warning' : 'info',
        category: 'Missing Data',
        column: col.name,
        title: `${col.missingPct}% missing values (${col.missingCount} rows)`,
        detail: `Column "${col.name}" (${col.semanticType}) requires imputation or missingness indicator handling.`,
        recommendation:
          col.missingPct >= 40
            ? 'Evaluate dropping column or encoding missingness explicitly as a separate signal.'
            : col.semanticType.startsWith('Numeric')
              ? 'Apply median/iterative imputation + missingness indicator flag.'
              : 'Impute with mode or explicit "Unknown" category.',
      });
    }

    if (col.semanticType === 'Identifier') {
      issues.push({
        id: `id-${col.name}`,
        severity: 'info',
        category: 'Identifier / Leakage Risk',
        column: col.name,
        title: `Unique identifier column (${col.uniquePct}% unique)`,
        detail: `Using "${col.name}" directly as an input feature causes memorization and target leakage.`,
        recommendation: 'Exclude from model inputs; retain only as record key or for grouped CV splits.',
      });
    }

    if (col.hasStringEncodedNumeric) {
      issues.push({
        id: `fmt-num-${col.name}`,
        severity: 'warning',
        category: 'Format & Encoding',
        column: col.name,
        title: `Formatted numeric strings detected`,
        detail: `Column "${col.name}" includes currency symbols, commas, or % signs inside numeric values.`,
        recommendation: 'Strip formatting symbols and cast strictly to float64/decimal before training.',
      });
    }

    if (col.hasWhitespaceOrCaseNoise) {
      issues.push({
        id: `case-${col.name}`,
        severity: 'warning',
        category: 'Format & Encoding',
        column: col.name,
        title: `Inconsistent category casing or whitespace`,
        detail: `Column "${col.name}" has distinct labels that collapse when lowercased/trimmed.`,
        recommendation: 'Normalize casing and trim whitespace to prevent duplicate dummy categories.',
      });
    }

    if (col.numericStats) {
      if (Math.abs(col.numericStats.skewness) >= 1.5) {
        issues.push({
          id: `skew-${col.name}`,
          severity: 'info',
          category: 'Outliers & Skewness',
          column: col.name,
          title: `High skewness (${col.numericStats.skewness.toFixed(2)})`,
          detail: `Distribution in "${col.name}" is heavily skewed; linear/distance models will be sensitive to tail values.`,
          recommendation: 'Consider log1p, Yeo-Johnson transformation, or quantile scaling for linear/SVM/neural models.',
        });
      }
      if (col.numericStats.outlierPct >= 5) {
        issues.push({
          id: `outlier-${col.name}`,
          severity: 'warning',
          category: 'Outliers & Skewness',
          column: col.name,
          title: `${col.numericStats.outlierCount} IQR outliers (${col.numericStats.outlierPct}%)`,
          detail: `Values outside 1.5×IQR fence detected in "${col.name}".`,
          recommendation: 'Inspect for sensor/entry errors; consider RobustScaler, winsorization, or tree-based models.',
        });
      }
    }

    if (
      (col.semanticType === 'Boolean' || col.semanticType === 'Categorical (Low Card.)') &&
      col.majorityClassPct !== undefined &&
      col.majorityClassPct >= 80 &&
      col.uniqueCount >= 2
    ) {
      issues.push({
        id: `imbalance-${col.name}`,
        severity: 'info',
        category: 'Class Imbalance',
        column: col.name,
        title: `Class imbalance (${col.majorityClassPct}% majority class)`,
        detail: `If "${col.name}" is used as a target variable, accuracy will mislead; minority class recall needs protection.`,
        recommendation: 'Use Stratified K-Fold, class weights / scale_pos_weight, and evaluate PR-AUC or F1-macro.',
      });
    }
  }

  return issues;
}

export async function parseDatasetFile(file: File): Promise<{
  workbookMeta: {
    fileName: string;
    fileFormat: 'CSV' | 'Excel';
    fileSizeBytes: number;
    sheetNames: string[];
    sheetsData: Record<string, { headers: string[]; rows: Record<string, string>[] }>;
  };
  initialParsed: ParsedWorkbook;
}> {
  const lower = file.name.toLowerCase();
  const isExcel = lower.endsWith('.xlsx') || lower.endsWith('.xls') || lower.endsWith('.ods');

  if (isExcel) {
    const buffer = await file.arrayBuffer();
    const wb = XLSX.read(buffer, { type: 'array', cellDates: true });
    if (!wb.SheetNames.length) {
      throw new Error('The uploaded Excel workbook contains no sheets.');
    }

    const sheetsData: Record<string, { headers: string[]; rows: Record<string, string>[] }> = {};
    let firstValidSheet = wb.SheetNames[0];
    let foundValid = false;

    for (const sheetName of wb.SheetNames) {
      const sheet = wb.Sheets[sheetName];
      const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
        header: 1,
        defval: '',
        blankrows: false,
      });

      if (!matrix || matrix.length < 2) {
        sheetsData[sheetName] = { headers: [], rows: [] };
        continue;
      }

      const rawHeaderRow = (matrix[0] as unknown[]).map((h) => normalizeCellValue(h));
      const headers = sanitizeHeaders(rawHeaderRow);
      const rows: Record<string, string>[] = [];

      for (let i = 1; i < matrix.length; i++) {
        const arr = matrix[i] as unknown[];
        if (!arr || arr.every((cell) => isMissing(cell))) continue;
        const rowObj: Record<string, string> = {};
        for (let c = 0; c < headers.length; c++) {
          rowObj[headers[c]] = normalizeCellValue(arr[c]);
        }
        rows.push(rowObj);
      }

      sheetsData[sheetName] = { headers, rows };
      if (!foundValid && headers.length > 0 && rows.length > 0) {
        firstValidSheet = sheetName;
        foundValid = true;
      }
    }

    if (!foundValid) {
      throw new Error('No tabular data with headers and rows was found in this Excel workbook.');
    }

    const active = sheetsData[firstValidSheet];
    const profile = buildDatasetProfile(
      file.name,
      'Excel',
      file.size,
      active.headers,
      active.rows,
      firstValidSheet,
      wb.SheetNames
    );

    return {
      workbookMeta: {
        fileName: file.name,
        fileFormat: 'Excel',
        fileSizeBytes: file.size,
        sheetNames: wb.SheetNames,
        sheetsData,
      },
      initialParsed: {
        fileName: file.name,
        fileFormat: 'Excel',
        fileSizeBytes: file.size,
        sheetNames: wb.SheetNames,
        selectedSheet: firstValidSheet,
        headers: active.headers,
        rows: active.rows,
        profile,
      },
    };
  }

  // CSV / TSV parsing
  const text = await file.text();
  return parseCsvText(file.name, file.size, text);
}

export function parseCsvText(
  fileName: string,
  fileSizeBytes: number,
  text: string
): {
  workbookMeta: {
    fileName: string;
    fileFormat: 'CSV' | 'Excel';
    fileSizeBytes: number;
    sheetNames: string[];
    sheetsData: Record<string, { headers: string[]; rows: Record<string, string>[] }>;
  };
  initialParsed: ParsedWorkbook;
} {
  const result = Papa.parse<string[]>(text, {
    header: false,
    skipEmptyLines: 'greedy',
  });

  if (!result.data || result.data.length < 2) {
    throw new Error('The CSV file must contain a header row and at least one data row.');
  }

  const rawHeaderRow = result.data[0].map((h) => normalizeCellValue(h));
  const headers = sanitizeHeaders(rawHeaderRow);
  const rows: Record<string, string>[] = [];

  for (let i = 1; i < result.data.length; i++) {
    const arr = result.data[i];
    if (!arr || arr.every((cell) => isMissing(cell))) continue;
    const rowObj: Record<string, string> = {};
    for (let c = 0; c < headers.length; c++) {
      rowObj[headers[c]] = normalizeCellValue(arr[c]);
    }
    rows.push(rowObj);
  }

  if (rows.length === 0) {
    throw new Error('No non-empty data rows were found in the uploaded CSV.');
  }

  const profile = buildDatasetProfile(
    fileName,
    'CSV',
    fileSizeBytes,
    headers,
    rows,
    undefined,
    []
  );

  return {
    workbookMeta: {
      fileName,
      fileFormat: 'CSV',
      fileSizeBytes,
      sheetNames: [],
      sheetsData: { Default: { headers, rows } },
    },
    initialParsed: {
      fileName,
      fileFormat: 'CSV',
      fileSizeBytes: fileSizeBytes,
      sheetNames: [],
      selectedSheet: 'Default',
      headers,
      rows,
      profile,
    },
  };
}
