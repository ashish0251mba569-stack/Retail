import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function resolvePort(): number {
  const portFlagIdx = process.argv.findIndex((a) => a === '--port' || a.startsWith('--port='));
  if (portFlagIdx !== -1) {
    const arg = process.argv[portFlagIdx];
    const val = arg.includes('=') ? arg.split('=')[1] : process.argv[portFlagIdx + 1];
    const parsed = Number(val);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  return Number(process.env.PORT) || 3000;
}

const app = express();
const PORT = resolvePort();

app.use(express.json({ limit: '4mb' }));

interface ColumnSummaryPayload {
  name: string;
  semanticType: string;
  rawPrimitive: string;
  nonNullCount: number;
  missingCount: number;
  missingPct: number;
  uniqueCount: number;
  uniquePct: number;
  isConstant: boolean;
  hasStringEncodedNumeric: boolean;
  hasWhitespaceOrCaseNoise: boolean;
  sampleValues: string[];
  numericStats?: {
    min: number;
    max: number;
    mean: number;
    median: number;
    stdDev: number;
    skewness: number;
    outlierCount: number;
    outlierPct: number;
  };
  topCategories?: Array<{ value: string; count: number; pct: number }>;
  majorityClassPct?: number;
  datetimeStats?: {
    minDate: string;
    maxDate: string;
    spanDays: number;
  };
}

interface AnalyzeRequestBody {
  profile: {
    fileName: string;
    fileFormat: string;
    sheetName?: string;
    rowCount: number;
    columnCount: number;
    completenessPct: number;
    duplicateRowCount: number;
    duplicateRowPct: number;
    typeBreakdown: Record<string, number>;
    columns: ColumnSummaryPayload[];
    qualityIssues: Array<{
      severity: string;
      category: string;
      column: string;
      title: string;
      detail: string;
    }>;
    topCorrelations: Array<{
      colA: string;
      colB: string;
      pearsonR: number;
      strength: string;
    }>;
    sampleRows: Array<Record<string, string>>;
  };
  targetColumnOverride?: string;
  businessContext?: string;
}

const ADVISOR_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    datasetOverview: {
      type: Type.OBJECT,
      properties: {
        inferredDomain: {
          type: Type.STRING,
          description: 'The business or scientific domain inferred from column names and sample records.',
        },
        structuralSummary: {
          type: Type.STRING,
          description: 'Concise 2-3 sentence synthesis of dataset structure, scale, sparsity, and analytical readiness.',
        },
        readinessAssessment: {
          type: Type.STRING,
          description: 'One of: High, Moderate, or Needs Cleaning.',
        },
      },
      required: ['inferredDomain', 'structuralSummary', 'readinessAssessment'],
    },
    dataQualityAndPreprocessing: {
      type: Type.OBJECT,
      properties: {
        criticalIssues: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              issueTitle: { type: Type.STRING },
              affectedColumns: { type: Type.ARRAY, items: { type: Type.STRING } },
              severity: { type: Type.STRING, description: 'High, Medium, or Low' },
              technicalImpact: { type: Type.STRING },
              remediationStep: { type: Type.STRING },
            },
            required: ['issueTitle', 'affectedColumns', 'severity', 'technicalImpact', 'remediationStep'],
          },
        },
        preprocessingPipeline: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              stepOrder: { type: Type.INTEGER },
              stageName: { type: Type.STRING },
              targetColumns: { type: Type.ARRAY, items: { type: Type.STRING } },
              technique: { type: Type.STRING },
              rationale: { type: Type.STRING },
            },
            required: ['stepOrder', 'stageName', 'targetColumns', 'technique', 'rationale'],
          },
        },
      },
      required: ['criticalIssues', 'preprocessingPipeline'],
    },
    analyticalObjectives: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          objectiveId: { type: Type.STRING },
          title: { type: Type.STRING },
          problemType: { type: Type.STRING },
          targetVariable: {
            type: Type.STRING,
            description: 'Exact column name if supervised, or "None (Unsupervised)" if unsupervised.',
          },
          relevantInputVariables: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                columnName: { type: Type.STRING },
                role: { type: Type.STRING },
                rationale: { type: Type.STRING },
              },
              required: ['columnName', 'role', 'rationale'],
            },
          },
          excludedVariables: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                columnName: { type: Type.STRING },
                reason: { type: Type.STRING },
              },
              required: ['columnName', 'reason'],
            },
          },
          bestSuitedAlgorithm: { type: Type.STRING },
          bestAlgorithmJustification: { type: Type.STRING },
        },
        required: [
          'objectiveId',
          'title',
          'problemType',
          'targetVariable',
          'relevantInputVariables',
          'excludedVariables',
          'bestSuitedAlgorithm',
          'bestAlgorithmJustification',
        ],
      },
    },
    rankedAlgorithms: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          rank: { type: Type.INTEGER },
          algorithmName: { type: Type.STRING },
          family: { type: Type.STRING },
          mappedObjective: { type: Type.STRING },
          suitabilityLabel: {
            type: Type.STRING,
            description: 'e.g., Best Fit, Strong Contender, Interpretable Baseline, or Specialized Alternative',
          },
          whyItFitsDataset: { type: Type.STRING },
          keyHyperparametersOrConfig: { type: Type.ARRAY, items: { type: Type.STRING } },
          tradeoffsAndCaveats: { type: Type.STRING },
        },
        required: [
          'rank',
          'algorithmName',
          'family',
          'mappedObjective',
          'suitabilityLabel',
          'whyItFitsDataset',
          'keyHyperparametersOrConfig',
          'tradeoffsAndCaveats',
        ],
      },
    },
    statisticalAndAnalyticalTechniques: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          techniqueName: { type: Type.STRING },
          category: { type: Type.STRING },
          applicableColumns: { type: Type.ARRAY, items: { type: Type.STRING } },
          purposeAndInsight: { type: Type.STRING },
        },
        required: ['techniqueName', 'category', 'applicableColumns', 'purposeAndInsight'],
      },
    },
    businessImpactAndLimitations: {
      type: Type.OBJECT,
      properties: {
        businessApplications: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              useCaseTitle: { type: Type.STRING },
              departmentOrStakeholder: { type: Type.STRING },
              decisionSupported: { type: Type.STRING },
              implementationAction: { type: Type.STRING },
            },
            required: ['useCaseTitle', 'departmentOrStakeholder', 'decisionSupported', 'implementationAction'],
          },
        },
        expectedOutcomes: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              outcomeMetric: { type: Type.STRING },
              baselineOrMechanism: { type: Type.STRING },
              realisticExpectation: { type: Type.STRING },
            },
            required: ['outcomeMetric', 'baselineOrMechanism', 'realisticExpectation'],
          },
        },
        limitationsAndRisks: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              limitationTitle: { type: Type.STRING },
              category: { type: Type.STRING },
              description: { type: Type.STRING },
              mitigation: { type: Type.STRING },
            },
            required: ['limitationTitle', 'category', 'description', 'mitigation'],
          },
        },
      },
      required: ['businessApplications', 'expectedOutcomes', 'limitationsAndRisks'],
    },
  },
  required: [
    'datasetOverview',
    'dataQualityAndPreprocessing',
    'analyticalObjectives',
    'rankedAlgorithms',
    'statisticalAndAnalyticalTechniques',
    'businessImpactAndLimitations',
  ],
};

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function generateWithRetry<T>(fn: () => Promise<T>, maxAttempts = 3): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastError = err;
      const status =
        typeof err === 'object' && err !== null && 'status' in err
          ? Number((err as { status?: unknown }).status)
          : 0;
      const isRetryable = status === 429 || (status >= 500 && status < 600);
      if (!isRetryable || attempt === maxAttempts) {
        throw err;
      }
      await sleep(700 * Math.pow(2, attempt - 1));
    }
  }
  throw lastError;
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, hasApiKey: Boolean(process.env.GEMINI_API_KEY) });
});

app.post('/api/analyze', async (req, res) => {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(500).json({
        error:
          'GEMINI_API_KEY is not configured on the server. Please add it in the Settings > Secrets panel.',
      });
      return;
    }

    const body = req.body as AnalyzeRequestBody;
    if (!body?.profile || !Array.isArray(body.profile.columns) || body.profile.columns.length === 0) {
      res.status(400).json({ error: 'A valid dataset profile with columns is required.' });
      return;
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const compactProfile = {
      fileName: body.profile.fileName,
      fileFormat: body.profile.fileFormat,
      sheetName: body.profile.sheetName,
      rowCount: body.profile.rowCount,
      columnCount: body.profile.columnCount,
      completenessPct: body.profile.completenessPct,
      duplicateRowCount: body.profile.duplicateRowCount,
      duplicateRowPct: body.profile.duplicateRowPct,
      typeBreakdown: body.profile.typeBreakdown,
      columns: body.profile.columns.slice(0, 60).map((col) => ({
        name: col.name,
        semanticType: col.semanticType,
        missingPct: col.missingPct,
        uniqueCount: col.uniqueCount,
        uniquePct: col.uniquePct,
        isConstant: col.isConstant,
        hasStringEncodedNumeric: col.hasStringEncodedNumeric,
        hasWhitespaceOrCaseNoise: col.hasWhitespaceOrCaseNoise,
        sampleValues: col.sampleValues.slice(0, 4),
        numericStats: col.numericStats,
        topCategories: col.topCategories?.slice(0, 5),
        majorityClassPct: col.majorityClassPct,
        datetimeStats: col.datetimeStats,
      })),
      detectedQualityIssues: body.profile.qualityIssues.slice(0, 25),
      strongestCorrelations: body.profile.topCorrelations.slice(0, 10),
      sampleRows: body.profile.sampleRows.slice(0, 5),
    };

    const userFocusInstructions = [
      body.targetColumnOverride && body.targetColumnOverride !== 'AUTO'
        ? `User explicitly selected target variable focus: "${body.targetColumnOverride}". Ensure the primary analytical objective centers on this target (or explain clearly if it is unsuitable) while still identifying complementary secondary objectives.`
        : 'Automatically identify the strongest candidate target variable(s) and unsupervised analytical opportunities directly from the dataset.',
      body.businessContext?.trim()
        ? `User-specified business goal / context: "${body.businessContext.trim()}". Tailor objectives, algorithm rankings, statistical tests, and business applications specifically to address this goal.`
        : '',
    ]
      .filter(Boolean)
      .join('\n');

    const systemInstruction = `You are a Principal Data Scientist and Applied Machine Learning Architect advising business and technical stakeholders.
Your task is to analyze the provided dataset profile (exact schema, data types, missingness, distributions, correlations, quality diagnostics, and sample rows) and return a rigorous, dataset-specific analytical advisory report in JSON.

CRITICAL RULES:
1. Ground every single observation, column reference, issue, objective, algorithm, and statistical technique strictly in the ACTUAL columns and numbers of the uploaded dataset. Never invent column names that do not exist in the profile.
2. Do NOT restrict algorithm recommendations to a fixed or predefined list. Choose freely across the entire ML & statistical modeling landscape (e.g., CatBoost, LightGBM, XGBoost, TabNet, Regularized GLM / Ridge / ElasticNet, Generalized Additive Models, Cox Proportional Hazards / Random Survival Forests, Prophet / SARIMAX / Temporal Fusion Transformer / N-BEATS, Isolation Forest / Local Outlier Factor / One-Class SVM, HDBSCAN / K-Prototypes / Gaussian Mixture Models, Apriori / FP-Growth, TF-IDF + DeBERTa / Sentence Embeddings, Causal Forests / Uplift Modeling, etc.) based on what genuinely fits this dataset's row count, feature types, missingness, skewness, temporal structure, and objective.
3. For small datasets (e.g., < 150 rows), explicitly favor low-variance / regularized / Bayesian / non-parametric / shallow methods over data-hungry deep neural networks or deep boosted ensembles, and justify why.
4. For every analytical objective (provide 3 to 4 distinct objectives spanning supervised and/or unsupervised/temporal angles where supported by the data), clearly identify the target variable (or "None (Unsupervised)"), relevant input predictors, excluded columns (e.g., IDs, constants, leakage), and the single best-suited algorithm with concrete technical justification.
5. Rank 5 to 6 candidate algorithms overall (#1 to #5/#6) with clear suitability labels, dataset-grounded rationale, practical hyperparameter/configuration guidance, and honest trade-offs.
6. Recommend 4 to 6 specific statistical and analytical techniques (hypothesis tests, multicollinearity checks, decomposition, cohort/survival/dimensionality methods) referencing exact column names.
7. Provide actionable business applications, realistic expected outcomes (no fabricated vanity percentages—describe measurable KPIs and realistic improvement mechanisms), and honest limitations/risks (bias, leakage, sample size, drift, non-causality).`;

    const prompt = `Analyze the following profiled dataset and produce the full advisory report:

${userFocusInstructions}

DATASET PROFILE JSON:
${JSON.stringify(compactProfile)}`;

    let modelUsed = 'gemini-4-hydrogen';
    let response;
    try {
      response = await generateWithRetry(
        () =>
          ai.models.generateContent({
            model: 'gemini-4-hydrogen',
            contents: prompt,
            config: {
              systemInstruction,
              thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
              responseMimeType: 'application/json',
              responseSchema: ADVISOR_RESPONSE_SCHEMA,
            },
          }),
        1
      );
    } catch (primaryErr: unknown) {
      const primaryStatus =
        typeof primaryErr === 'object' && primaryErr !== null && 'status' in primaryErr
          ? Number((primaryErr as { status?: unknown }).status)
          : 0;
      if (primaryStatus === 503) {
        modelUsed = 'gemini-3.5-flash-lite';
        const fallbackJsonGuide = `${systemInstruction}

Return a single valid JSON object matching this exact structure (all keys required, no markdown fences):
{
  "datasetOverview": { "inferredDomain": string, "structuralSummary": string, "readinessAssessment": "High" | "Moderate" | "Needs Cleaning" },
  "dataQualityAndPreprocessing": {
    "criticalIssues": [{ "issueTitle": string, "affectedColumns": string[], "severity": "High" | "Medium" | "Low", "technicalImpact": string, "remediationStep": string }],
    "preprocessingPipeline": [{ "stepOrder": number, "stageName": string, "targetColumns": string[], "technique": string, "rationale": string }]
  },
  "analyticalObjectives": [{
    "objectiveId": string, "title": string, "problemType": string, "targetVariable": string,
    "relevantInputVariables": [{ "columnName": string, "role": string, "rationale": string }],
    "excludedVariables": [{ "columnName": string, "reason": string }],
    "bestSuitedAlgorithm": string, "bestAlgorithmJustification": string
  }],
  "rankedAlgorithms": [{
    "rank": number, "algorithmName": string, "family": string, "mappedObjective": string, "suitabilityLabel": string,
    "whyItFitsDataset": string, "keyHyperparametersOrConfig": string[], "tradeoffsAndCaveats": string
  }],
  "statisticalAndAnalyticalTechniques": [{ "techniqueName": string, "category": string, "applicableColumns": string[], "purposeAndInsight": string }],
  "businessImpactAndLimitations": {
    "businessApplications": [{ "useCaseTitle": string, "departmentOrStakeholder": string, "decisionSupported": string, "implementationAction": string }],
    "expectedOutcomes": [{ "outcomeMetric": string, "baselineOrMechanism": string, "realisticExpectation": string }],
    "limitationsAndRisks": [{ "limitationTitle": string, "category": string, "description": string, "mitigation": string }]
  }
}`;
        response = await generateWithRetry(
          () =>
            ai.models.generateContent({
              model: 'gemini-3.5-flash-lite',
              contents: prompt,
              config: {
                systemInstruction: fallbackJsonGuide,
                responseMimeType: 'application/json',
              },
            }),
          2
        );
      } else {
        throw primaryErr;
      }
    }

    const rawText = (response.text ?? '').trim();
    if (!rawText) {
      res.status(502).json({ error: 'Gemini returned an empty response. Please retry.' });
      return;
    }

    const parsed = JSON.parse(rawText);
    res.json({ analysis: parsed, modelUsed });
  } catch (err: unknown) {
    console.error('Gemini /api/analyze error:', err);
    const status =
      typeof err === 'object' && err !== null && 'status' in err
        ? Number((err as { status?: unknown }).status)
        : 500;
    const message =
      err instanceof Error ? err.message : 'Unexpected error while querying Gemini API.';

    if (status === 400 || status === 403) {
      res.status(status).json({
        error: `Gemini API authentication or request error (${status}): Check your GEMINI_API_KEY in Settings > Secrets. Details: ${message}`,
      });
      return;
    }
    if (status === 429) {
      res.status(429).json({
        error:
          'Gemini API rate limit or quota reached (429). Please wait a moment and try again, or verify your API key quota in Settings > Secrets.',
      });
      return;
    }
    if (status === 503) {
      res.status(503).json({
        error:
          'The Gemini model is temporarily experiencing high demand (503). Please click Retry Analysis in a few seconds.',
      });
      return;
    }
    res.status(status >= 400 && status < 600 ? status : 500).json({
      error: `Failed to generate dynamic Gemini recommendations: ${message}`,
    });
  }
});

app.all('/api/*', (req, res) => {
  res.status(404).json({ error: `API route not found: ${req.method} ${req.path}` });
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`StrataML server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
