import { NextResponse } from 'next/server';
import { AddIntelEntryRequestPayload } from '@/lib/types';
import { addThreatIntelEntry } from '@/lib/server/intel-vector-store';

export async function POST(request: Request) {
  try {
    const payload = (await request.json()) as AddIntelEntryRequestPayload;
    if (
      !payload.behavior_summary ||
      !payload.malware_family ||
      !payload.attack_technique ||
      !payload.reference_source
    ) {
      return NextResponse.json(
        {
          success: false,
          error:
            'behavior_summary, malware_family, attack_technique, and reference_source are required',
        },
        { status: 400 }
      );
    }

    const entry = addThreatIntelEntry(payload);
    return NextResponse.json({ success: true, data: entry }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: 'Failed to add threat intelligence entry' },
      { status: 500 }
    );
  }
}
