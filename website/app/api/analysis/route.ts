import { NextResponse } from 'next/server';
import { ingestAnalysisRecord } from '@/lib/server/mock-store';
import { AnalysisIngestionPayload } from '@/lib/types';

export async function POST(request: Request) {
  try {
    const payload = (await request.json()) as AnalysisIngestionPayload;
    if (!payload.sample_id || !payload.file_name || !Array.isArray(payload.behavior_sequence)) {
      return NextResponse.json(
        {
          success: false,
          error: 'sample_id, file_name, and behavior_sequence are required',
        },
        { status: 400 }
      );
    }

    const data = ingestAnalysisRecord(payload);
    return NextResponse.json({ success: true, data }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: 'Failed to ingest analysis record' },
      { status: 500 }
    );
  }
}
