export type ColumnSemanticType =
  | 'Numeric (Continuous)'
  | 'Numeric (Discrete)'
  | 'Categorical (Low Card.)'
  | 'Categorical (High Card.)'
  | 'Datetime'
  | 'Boolean'
  | 'Identifier'
  | 'Free Text'
  | 'Empty';

export interface HistogramBin {
  label: string;
  count: number;
  pct: number;
}

export interface CategoryFrequency {
  value: string;
  count: number;
  pct: number;
}

export interface NumericStats {
  min: number;
  max: number;
  mean: number;
  median: number;
  stdDev: number;
  q1: number;
  q3: number;
  iqr: number;
  skewness: number;
  zeroCount: number;
  negativeCount: number;
  outlierCount: number;
  outlierPct: number;
  histogram: HistogramBin[];
}

export interface DatetimeStats {
  minDate: string;
  maxDate: string;
  spanDays: number;
}

export interface ColumnProfile {
  name: string;
  index: number;
  semanticType: ColumnSemanticType;
  rawPrimitive: 'number' | 'string' | 'boolean' | 'date' | 'mixed' | 'empty';
  totalCount: number;
  nonNullCount: number;
  missingCount: number;
  missingPct: number;
  uniqueCount: number;
  uniquePct: number;
  sampleValues: string[];
  hasStringEncodedNumeric: boolean;
  hasWhitespaceOrCaseNoise: boolean;
  isConstant: boolean;
  numericStats?: NumericStats;
  topCategories?: CategoryFrequency[];
  majorityClassPct?: number;
  datetimeStats?: DatetimeStats;
  avgStringLength?: number;
}

export interface QualityIssue {
  id: string;
  severity: 'critical' | 'warning' | 'info';
  category:
    | 'Missing Data'
    | 'Duplicates'
    | 'Zero Variance'
    | 'Identifier / Leakage Risk'
    | 'Outliers & Skewness'
    | 'Format & Encoding'
    | 'Class Imbalance'
    | 'Sample Size';
  column: string;
  title: string;
  detail: string;
  recommendation: string;
}

export interface CorrelationPair {
  colA: string;
  colB: string;
  pearsonR: number;
  strength: 'Strong' | 'Moderate';
}

export interface DatasetProfile {
  fileName: string;
  fileFormat: 'CSV' | 'Excel';
  fileSizeBytes: number;
  sheetName?: string;
  availableSheets: string[];
  rowCount: number;
  columnCount: number;
  totalCells: number;
  missingCells: number;
  completenessPct: number;
  duplicateRowCount: number;
  duplicateRowPct: number;
  typeBreakdown: {
    numeric: number;
    categorical: number;
    datetime: number;
    boolean: number;
    identifier: number;
    text: number;
    empty: number;
  };
  columns: ColumnProfile[];
  qualityIssues: QualityIssue[];
  topCorrelations: CorrelationPair[];
  sampleRows: Record<string, string>[];
}

export interface ParsedWorkbook {
  fileName: string;
  fileFormat: 'CSV' | 'Excel';
  fileSizeBytes: number;
  sheetNames: string[];
  selectedSheet: string;
  headers: string[];
  rows: Record<string, string>[];
  profile: DatasetProfile;
}

export interface GeminiCriticalIssue {
  issueTitle: string;
  affectedColumns: string[];
  severity: 'High' | 'Medium' | 'Low';
  technicalImpact: string;
  remediationStep: string;
}

export interface GeminiPreprocessingStep {
  stepOrder: number;
  stageName: string;
  targetColumns: string[];
  technique: string;
  rationale: string;
}

export interface GeminiInputVariable {
  columnName: string;
  role: string;
  rationale: string;
}

export interface GeminiExcludedVariable {
  columnName: string;
  reason: string;
}

export interface GeminiAnalyticalObjective {
  objectiveId: string;
  title: string;
  problemType: string;
  targetVariable: string;
  relevantInputVariables: GeminiInputVariable[];
  excludedVariables: GeminiExcludedVariable[];
  bestSuitedAlgorithm: string;
  bestAlgorithmJustification: string;
}

export interface GeminiRankedAlgorithm {
  rank: number;
  algorithmName: string;
  family: string;
  mappedObjective: string;
  suitabilityLabel: string;
  whyItFitsDataset: string;
  keyHyperparametersOrConfig: string[];
  tradeoffsAndCaveats: string;
}

export interface GeminiStatisticalTechnique {
  techniqueName: string;
  category: string;
  applicableColumns: string[];
  purposeAndInsight: string;
}

export interface GeminiBusinessApplication {
  useCaseTitle: string;
  departmentOrStakeholder: string;
  decisionSupported: string;
  implementationAction: string;
}

export interface GeminiExpectedOutcome {
  outcomeMetric: string;
  baselineOrMechanism: string;
  realisticExpectation: string;
}

export interface GeminiLimitationRisk {
  limitationTitle: string;
  category: string;
  description: string;
  mitigation: string;
}

export interface GeminiAdvisorResponse {
  datasetOverview: {
    inferredDomain: string;
    structuralSummary: string;
    readinessAssessment: string;
  };
  dataQualityAndPreprocessing: {
    criticalIssues: GeminiCriticalIssue[];
    preprocessingPipeline: GeminiPreprocessingStep[];
  };
  analyticalObjectives: GeminiAnalyticalObjective[];
  rankedAlgorithms: GeminiRankedAlgorithm[];
  statisticalAndAnalyticalTechniques: GeminiStatisticalTechnique[];
  businessImpactAndLimitations: {
    businessApplications: GeminiBusinessApplication[];
    expectedOutcomes: GeminiExpectedOutcome[];
    limitationsAndRisks: GeminiLimitationRisk[];
  };
}
