import { NextResponse } from 'next/server';
import { getIngestionJobs } from '@/lib/server/mock-store';

export async function GET() {
  try {
    return NextResponse.json({
      success: true,
      data: getIngestionJobs(),
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: 'Failed to fetch ingestion jobs' },
      { status: 500 }
    );
  }
}
