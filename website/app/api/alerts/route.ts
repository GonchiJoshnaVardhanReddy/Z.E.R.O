import { NextResponse } from 'next/server';
import { createAlert, getAlerts } from '@/lib/server/mock-store';
import { AlertCreationPayload, SeverityLevel } from '@/lib/types';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const severity = searchParams.get('severity') as SeverityLevel | null;
    const alerts = getAlerts(severity ?? undefined);

    return NextResponse.json({
      success: true,
      data: alerts,
      count: alerts.length,
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: 'Failed to fetch alerts' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const payload = (await request.json()) as AlertCreationPayload;
    if (
      !payload.sampleId ||
      !payload.severity ||
      !payload.behaviorSummary ||
      typeof payload.confidence !== 'number' ||
      !payload.timelineSnapshot ||
      !payload.recommendedAction
    ) {
      return NextResponse.json(
        {
          success: false,
          error:
            'sampleId, severity, behaviorSummary, confidence, timelineSnapshot, and recommendedAction are required',
        },
        { status: 400 }
      );
    }

    const data = createAlert(payload);
    return NextResponse.json({ success: true, data }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: 'Failed to create alert' },
      { status: 400 }
    );
  }
}
