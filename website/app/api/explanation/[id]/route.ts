import { NextResponse } from 'next/server';
import { getRagEnhancedExplanation } from '@/lib/server/mock-store';

export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = await Promise.resolve(params);
    const data = getRagEnhancedExplanation(id);
    if (!data) {
      return NextResponse.json(
        { success: false, error: 'Explanation not found for sample' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data,
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: 'Failed to fetch explanation' },
      { status: 500 }
    );
  }
}
