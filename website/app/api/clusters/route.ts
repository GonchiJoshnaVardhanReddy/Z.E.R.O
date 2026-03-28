import { NextResponse } from 'next/server';
import { getEmbeddingClusters } from '@/lib/server/mock-store';

export async function GET(request: Request) {
  try {
    const data = getEmbeddingClusters();

    return NextResponse.json({
      success: true,
      data,
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: 'Failed to fetch clusters' },
      { status: 500 }
    );
  }
}
