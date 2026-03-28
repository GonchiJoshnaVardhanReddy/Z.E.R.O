import { NextResponse } from 'next/server';
import { PredictRequestPayload } from '@/lib/types';
import { runPredictModel } from '@/lib/server/predict-engine';
import { attachRetrievedIntelligenceToPrediction } from '@/lib/server/rag-service';

function buildBehaviorText(payload: PredictRequestPayload): string {
  return [
    ...(payload.execution_log ?? []),
    ...(payload.process_activity ?? []),
    ...(payload.api_calls ?? []),
    ...(payload.file_writes ?? []),
    ...(payload.registry_edits ?? []),
    ...(payload.network_connections ?? []),
  ].join(' ');
}

export async function POST(request: Request) {
  try {
    const payload = (await request.json()) as PredictRequestPayload;
    const response = runPredictModel(payload);
    const enriched = attachRetrievedIntelligenceToPrediction(response, buildBehaviorText(payload));
    return NextResponse.json({ success: true, data: enriched });
  } catch (error) {
    if (error instanceof Error && error.message.includes('At least one behavioral execution log signal')) {
      return NextResponse.json({ success: false, error: error.message }, { status: 400 });
    }
    return NextResponse.json(
      { success: false, error: 'Failed to run BERT inference prediction' },
      { status: 500 }
    );
  }
}
