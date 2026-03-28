import { NextResponse } from 'next/server';
import { getThreatIntelligenceOverview } from '@/lib/server/mock-store';

export async function GET() {
  try {
    return NextResponse.json({
      success: true,
      data: getThreatIntelligenceOverview(),
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: 'Failed to fetch threat intelligence overview' },
      { status: 500 }
    );
  }
}
