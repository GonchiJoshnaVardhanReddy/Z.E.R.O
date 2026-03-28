import { NextResponse } from 'next/server';
import {
  getGeneralizationMetrics,
  getGeneralizationTimeline,
  getModelComparison,
} from '@/lib/server/mock-store';

export async function GET() {
  try {
    return NextResponse.json({
      success: true,
      data: {
        metrics: getGeneralizationMetrics(),
        comparison: getModelComparison(),
        timeline: getGeneralizationTimeline(),
      },
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: 'Failed to fetch generalization metrics' },
      { status: 500 }
    );
  }
}
