import { NextResponse } from 'next/server';
import { enrichAnalysisWithPrediction } from '@/lib/server/analysis-service';

export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = await Promise.resolve(params);
    const analysis = await enrichAnalysisWithPrediction(request, id);
    if (!analysis) {
      return NextResponse.json(
        { success: false, error: 'Sample analysis not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: analysis,
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: 'Failed to fetch analysis' },
      { status: 500 }
    );
  }
}
