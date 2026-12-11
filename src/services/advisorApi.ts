import type { DatasetProfile, GeminiAdvisorResponse } from '../types/analytics';

export interface AnalyzePayload {
  profile: DatasetProfile;
  targetColumnOverride?: string;
  businessContext?: string;
}

export interface AnalyzeApiResult {
  analysis: GeminiAdvisorResponse;
  modelUsed: string;
}

export async function analyzeDatasetWithGemini(
  payload: AnalyzePayload
): Promise<AnalyzeApiResult> {
  const endpoint = new URL('api/analyze', document.baseURI).toString();
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const rawBody = await response.text();
  let data: {
    analysis?: GeminiAdvisorResponse;
    modelUsed?: string;
    error?: string;
  } = {};

  try {
    data = rawBody ? (JSON.parse(rawBody) as typeof data) : {};
  } catch {
    data = {};
  }

  if (!response.ok || !data.analysis) {
    throw new Error(
      data.error ||
        `Server returned ${response.status} while analyzing dataset. Please verify the app server is running and click Retry Analysis.`
    );
  }

  return {
    analysis: data.analysis,
    modelUsed: data.modelUsed ?? 'gemini-4-hydrogen',
  };
}
