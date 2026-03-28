import { NextResponse } from 'next/server';
import { getSampleTimeline } from '@/lib/server/mock-store';

export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = await Promise.resolve(params);
    const events = getSampleTimeline(id);
    if (!events) {
      return NextResponse.json(
        { success: false, error: 'Timeline not found for sample' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: {
        sampleId: id,
        events,
        totalEvents: events.length,
      },
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: 'Failed to fetch timeline' },
      { status: 500 }
    );
  }
}
