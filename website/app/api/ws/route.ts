import { NextResponse } from 'next/server';
import { nextLiveEvent } from '@/lib/server/mock-store';

export async function GET(request: Request) {
  // Server-Sent Events (SSE) for real-time updates.
  const stream = new ReadableStream({
    start(controller) {
      const encoder = new TextEncoder();
      const send = (payload: unknown) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
      };

      // Send initial connection message
      send({ type: 'connected', timestamp: new Date().toISOString() });

      // Stream ongoing telemetry events.
      const interval = setInterval(() => {
        const event = nextLiveEvent();
        send({
          type: 'log',
          data: event,
        });
      }, 2200);

      // Cleanup on disconnect
      request.signal.addEventListener('abort', () => {
        clearInterval(interval);
        controller.close();
      });
    },
  });

  return new NextResponse(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    },
  });
}
