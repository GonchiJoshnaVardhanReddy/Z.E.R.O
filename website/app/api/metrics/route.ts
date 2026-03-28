import { NextResponse } from 'next/server';
import { buildMetrics, getIngestionJobs, getMetricsTrend } from '@/lib/server/mock-store';

export async function GET() {
  try {
    const metrics = buildMetrics();
    const jobs = getIngestionJobs();
    return NextResponse.json({
      success: true,
      data: {
        ...metrics,
        ingestionStatus: {
          queued: jobs.filter((job) => job.status === 'queued').length,
          processing: jobs.filter((job) => job.status === 'processing').length,
          embedded: jobs.filter((job) => job.status === 'embedded').length,
          classified: jobs.filter((job) => job.status === 'classified').length,
        },
        trend: getMetricsTrend(),
      },
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: 'Failed to fetch metrics' },
      { status: 500 }
    );
  }
}
