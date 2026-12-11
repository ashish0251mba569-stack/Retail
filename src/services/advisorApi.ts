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
  const response = await fetch('/api/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const data = (await response.json().catch(() => ({}))) as {
    analysis?: GeminiAdvisorResponse;
    modelUsed?: string;
    error?: string;
  };

  if (!response.ok || !data.analysis) {
    throw new Error(data.error || `Server returned ${response.status} while analyzing dataset.`);
  }

  return {
    analysis: data.analysis,
    modelUsed: data.modelUsed ?? 'gemini-4-hydrogen',
  };
}
