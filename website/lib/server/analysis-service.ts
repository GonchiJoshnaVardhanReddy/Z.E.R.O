import { PredictRequestPayload, PredictResponse, SampleAnalysis } from '@/lib/types';
import {
  buildReportsForSample,
  getSampleAnalysis,
  persistPredictionForSample,
} from '@/lib/server/mock-store';

function buildPredictPayload(sampleId: string, analysis: SampleAnalysis): PredictRequestPayload {
  return {
    sample_id: sampleId,
    process_activity: analysis.processTree.flatMap((node) => {
      const children = (node.children ?? []).map((child) => child.process).join(', ');
      return children ? [`${node.process} -> ${children}`] : [node.process];
    }),
    api_calls: analysis.apiCallSequence.map((point) => point.call),
    file_writes: analysis.fileSystemChanges.map((entry) => `${entry.operation} ${entry.path}`),
    registry_edits: analysis.registryActivity.map((entry) => `${entry.operation} ${entry.key}`),
    network_connections: analysis.networkBeaconing.map(
      (entry) => `${entry.protocol} ${entry.destination}`
    ),
  };
}

async function callPredictApi(request: Request, payload: PredictRequestPayload): Promise<PredictResponse> {
  const predictUrl = new URL('/predict', request.url);
  const response = await fetch(predictUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(`Predict API failed with status ${response.status}`);
  }

  const json = await response.json();
  if (!json.success || !json.data) {
    throw new Error('Predict API returned an invalid payload');
  }

  return json.data as PredictResponse;
}

export async function enrichAnalysisWithPrediction(request: Request, sampleId: string) {
  const analysis = getSampleAnalysis(sampleId);
  if (!analysis) {
    return undefined;
  }

  const payload = buildPredictPayload(sampleId, analysis);
  const prediction = await callPredictApi(request, payload);
  persistPredictionForSample(sampleId, prediction);
  buildReportsForSample(sampleId);
  return getSampleAnalysis(sampleId);
}
