import { NextResponse } from 'next/server';
import { getExecutionPatterns } from '@/lib/server/mock-store';

export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = await Promise.resolve(params);
    return NextResponse.json({
      success: true,
      data: getExecutionPatterns(id),
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: 'Failed to fetch execution pattern classification' },
      { status: 500 }
    );
  }
}
