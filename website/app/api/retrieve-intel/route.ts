import { NextResponse } from 'next/server';
import { RetrieveIntelRequestPayload } from '@/lib/types';
import { retrieveIntelForBehaviorText } from '@/lib/server/rag-service';

export async function POST(request: Request) {
  try {
    const payload = (await request.json()) as RetrieveIntelRequestPayload;
    if (!payload.behavior_text || !payload.behavior_text.trim()) {
      return NextResponse.json(
        { success: false, error: 'behavior_text is required' },
        { status: 400 }
      );
    }

    const data = retrieveIntelForBehaviorText(payload.behavior_text);
    return NextResponse.json({ success: true, data });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: 'Failed to retrieve threat intelligence' },
      { status: 500 }
    );
  }
}
