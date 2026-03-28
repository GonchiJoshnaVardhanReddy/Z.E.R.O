import { NextResponse } from 'next/server';
import { ingestStreamEvent } from '@/lib/server/mock-store';
import { LiveTelemetryEvent, SeverityLevel } from '@/lib/types';

interface StreamLogPayload {
  category: LiveTelemetryEvent['category'];
  message: string;
  level: SeverityLevel;
  sampleId?: string;
}

export async function POST(request: Request) {
  try {
    const payload = (await request.json()) as StreamLogPayload;
    if (!payload.category || !payload.message || !payload.level) {
      return NextResponse.json(
        { success: false, error: 'category, message, and level are required' },
        { status: 400 }
      );
    }

    const data = ingestStreamEvent(payload);
    return NextResponse.json({
      success: true,
      data,
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: 'Failed to ingest stream log event' },
      { status: 500 }
    );
  }
}
