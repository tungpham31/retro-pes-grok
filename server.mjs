import { createServer } from 'node:http';
import { parse } from 'node:url';
import next from 'next';
import { WebSocketServer } from 'ws';
import {
  getRoom,
  handleSocketMessage,
  latestSnapshot,
  markConnected,
  publicRoom,
  subscribe,
} from './lib/mp.js';

const dev = process.env.NODE_ENV !== 'production';
const hostname = process.env.HOSTNAME || '127.0.0.1';
const port = Number(process.env.PORT || 4173);

const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();

await app.prepare();

const server = createServer((req, res) => {
  handle(req, res, parse(req.url || '/', true));
});

const wss = new WebSocketServer({ noServer: true });

function wsPath(url) {
  const path = String(url || '').split('?')[0].replace(/\/+$/, '') || '/';
  return path === '/ws/multiplayer';
}

server.on('upgrade', (req, socket, head) => {
  const parsed = parse(req.url || '/', true);
  if (!wsPath(parsed.pathname)) {
    if (dev && typeof app.getUpgradeHandler === 'function') {
      app.getUpgradeHandler()(req, socket, head);
      return;
    }
    socket.destroy();
    return;
  }
  wss.handleUpgrade(req, socket, head, (ws) => {
    wss.emit('connection', ws, req, parsed.query || {});
  });
});

wss.on('connection', (ws, _req, query) => {
  const code = String(query.code || '').toUpperCase();
  const token = String(query.token || '');
  const room = getRoom(code);
  const hello = latestSnapshot(code, token);
  if (!room || !hello.ok) {
    ws.send(JSON.stringify({ type: 'error', error: hello.error || 'Room not found or expired.' }));
    ws.close();
    return;
  }
  markConnected(code, token, true);
  ws.send(JSON.stringify({
    type: 'hello',
    transport: 'ws',
    room: publicRoom(room),
    snapshot: room.snapshot,
    input: room.input,
  }));
  const unsub = subscribe(code, (event, payload) => {
    if (ws.readyState === 1) ws.send(JSON.stringify({ type: event, payload }));
  });
  ws.on('message', (raw) => {
    const result = handleSocketMessage(code, token, String(raw));
    if (result && result.ok === false && ws.readyState === 1) {
      ws.send(JSON.stringify({ type: 'error', error: result.error || 'Bad message.' }));
    }
    if (result?.t && ws.readyState === 1) {
      ws.send(JSON.stringify({ type: 'pong', t: result.t, room: result.room }));
    }
  });
  ws.on('close', () => {
    unsub?.();
    markConnected(code, token, false);
  });
  ws.on('error', () => {
    unsub?.();
  });
});

server.listen(port, hostname, () => {
  console.log(`Ubunbun ready on http://${hostname}:${port}`);
});
