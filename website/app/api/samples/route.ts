import { NextResponse } from 'next/server';
import { getSamples, uploadLog } from '@/lib/server/mock-store';
import { UploadLogPayload } from '@/lib/types';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const limit = Number(searchParams.get('limit') ?? 20);
    const offset = Number(searchParams.get('offset') ?? 0);
    return NextResponse.json(getSamples(limit, offset));
  } catch (error) {
    return NextResponse.json(
      { success: false, error: 'Failed to fetch samples' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as UploadLogPayload;

    if (!body.filename || !body.fileSize) {
      return NextResponse.json(
        { success: false, error: 'filename and fileSize are required' },
        { status: 400 }
      );
    }

    const { sample, job } = uploadLog(body);

    return NextResponse.json(
      {
        success: true,
        data: sample,
        ingestion: job,
      },
      { status: 201 }
    );
  } catch (error) {
    return NextResponse.json(
      { success: false, error: 'Failed to upload sample' },
      { status: 400 }
    );
  }
}
