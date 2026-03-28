import { NextResponse } from 'next/server';
import { getZeroDayEvidence } from '@/lib/server/mock-store';

export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = await Promise.resolve(params);
    return NextResponse.json({
      success: true,
      data: getZeroDayEvidence(id),
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: 'Failed to fetch zero-day evidence' },
      { status: 500 }
    );
  }
}
