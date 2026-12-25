import { getRoom, latestSnapshot, markConnected, publicRoom, subscribe } from '../../../../../../lib/mp.js';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

function encode(event, data) {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

export async function GET(request, { params }) {
  const { code } = await params;
  const url = new URL(request.url);
  const token = url.searchParams.get('token') || '';
  const room = getRoom(code);
  if (!room) {
    return new Response('Room not found or expired.', { status: 404 });
  }
  const hello = latestSnapshot(code, token);
  if (!hello.ok) {
    return new Response(hello.error || 'Not in this room.', { status: hello.status || 403 });
  }

  const encoder = new TextEncoder();
  let cleanup = () => {};
  const stream = new ReadableStream({
    start(controller) {
      const send = (event, data) => {
        try {
          controller.enqueue(encoder.encode(encode(event, data)));
        } catch {
          cleanup();
        }
      };
      send('hello', { transport: 'sse', room: publicRoom(room), snapshot: room.snapshot, input: room.input });
      const unsub = subscribe(code, (event, payload) => send(event, payload));
      markConnected(code, token, true);
      const beat = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(`: ping ${Date.now()}\n\n`));
        } catch {
          cleanup();
        }
      }, 12000);
      cleanup = () => {
        clearInterval(beat);
        unsub?.();
        markConnected(code, token, false);
        try {
          controller.close();
        } catch {
          // Stream already closed.
        }
      };
      request.signal?.addEventListener?.('abort', cleanup);
    },
    cancel() {
      cleanup();
    },
  });

  return new Response(stream, {
    headers: {
      'content-type': 'text/event-stream; charset=utf-8',
      'cache-control': 'private, no-store, no-transform',
      connection: 'keep-alive',
      'x-accel-buffering': 'no',
    },
  });
}
