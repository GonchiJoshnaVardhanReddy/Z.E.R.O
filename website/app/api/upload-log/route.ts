import { NextResponse } from 'next/server';
import { uploadLog } from '@/lib/server/mock-store';
import { UploadLogPayload } from '@/lib/types';

export async function POST(request: Request) {
  try {
    const payload = (await request.json()) as UploadLogPayload;
    if (!payload.filename || !payload.fileSize) {
      return NextResponse.json(
        { success: false, error: 'filename and fileSize are required' },
        { status: 400 }
      );
    }

    const result = uploadLog(payload);
    return NextResponse.json(
      {
        success: true,
        data: result,
      },
      { status: 201 }
    );
  } catch (error) {
    return NextResponse.json(
      { success: false, error: 'Failed to upload sandbox log' },
      { status: 500 }
    );
  }
}
