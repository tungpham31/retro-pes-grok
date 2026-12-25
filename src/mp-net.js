const API = '/api/mp/rooms';

function apiUrl(path) {
  return path.endsWith('/') ? path : `${path}/`;
}

async function post(path, body) {
  const res = await fetch(apiUrl(path), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body || {}),
    cache: 'no-store',
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || 'Request failed.');
    err.status = res.status;
    throw err;
  }
  return data;
}

export function inviteUrl(code) {
  return `${window.location.origin}/?room=${encodeURIComponent(code)}`;
}

export function roomFromLocation() {
  try {
    const params = new URLSearchParams(window.location.search);
    const fromQuery = (params.get('room') || '').trim().toUpperCase();
    if (/^[A-Z0-9]{6}$/.test(fromQuery)) return fromQuery;
    const hash = (window.location.hash || '').replace(/^#/, '');
    const hashParams = new URLSearchParams(hash.includes('=') ? hash : '');
    const fromHash = (hashParams.get('room') || '').trim().toUpperCase();
    if (/^[A-Z0-9]{6}$/.test(fromHash)) return fromHash;
  } catch {
    // Ignore malformed URLs.
  }
  return '';
}

export async function createRoom(payload) {
  return post(`${API}`, payload);
}

export async function roomAction(code, payload) {
  return post(`${API}/${code}`, payload);
}

export async function postInput(code, payload) {
  return post(`${API}/${code}/input`, payload);
}

export async function postState(code, payload) {
  return post(`${API}/${code}/state`, payload);
}

export async function fetchState(code, token) {
  const res = await fetch(`${apiUrl(`${API}/${code}/state`)}?token=${encodeURIComponent(token)}`, { cache: 'no-store' });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'State unavailable.');
  return data;
}

export function connectTransport({ code, token, onEvent, onStatus }) {
  let closed = false;
  let ws = null;
  let es = null;
  let transport = '';
  let pingTimer = 0;
  let lastPingAt = 0;
  let rtt = 0;
  const listeners = new Set();

  function emit(type, payload) {
    onEvent?.(type, payload);
    for (const fn of listeners) fn(type, payload);
  }

  function setStatus(next, extra = {}) {
    transport = next;
    onStatus?.({ transport, rtt, ...extra });
  }

  function sendWs(msg) {
    if (ws && ws.readyState === 1) {
      ws.send(JSON.stringify(msg));
      return true;
    }
    return false;
  }

  async function sendHttp(msg) {
    if (msg.type === 'input') return postInput(code, { token, ...msg });
    if (msg.type === 'state') return postState(code, { token, snapshot: msg.snapshot });
    if (msg.type === 'ping') return roomAction(code, { op: 'ping', token, rtt: msg.rtt });
    if (msg.type === 'lobby') return roomAction(code, { op: 'lobby', token, ...msg });
    if (msg.type === 'kickoff') return roomAction(code, { op: 'kickoff', token });
    if (msg.type === 'leave') return roomAction(code, { op: 'leave', token });
    if (msg.type === 'rematch') return roomAction(code, { op: 'rematch', token });
    if (msg.type === 'rematch-ready') return roomAction(code, { op: 'rematch-ready', token });
    if (msg.type === 'swap') return roomAction(code, { op: 'swap', token });
    if (msg.type === 'continue-cpu') return roomAction(code, { op: 'continue-cpu', token });
    if (msg.type === 'react') return roomAction(code, { op: 'react', token, text: msg.text });
    return null;
  }

  async function send(msg) {
    if (closed) return;
    if (transport === 'ws' && sendWs(msg)) return;
    try {
      const result = await sendHttp(msg);
      if (msg.type === 'ping' && lastPingAt) {
        rtt = Math.max(1, Date.now() - lastPingAt);
        setStatus(transport || 'sse');
      }
      return result;
    } catch (err) {
      onStatus?.({ transport: transport || 'sse', rtt, error: String(err.message || err) });
    }
  }

  function startPing() {
    clearInterval(pingTimer);
    pingTimer = window.setInterval(() => {
      lastPingAt = Date.now();
      send({ type: 'ping', t: lastPingAt, rtt });
    }, 1000);
  }

  function openSse() {
    if (closed) return;
    es = new EventSource(`${apiUrl(`${API}/${code}/stream`)}?token=${encodeURIComponent(token)}`);
    const handle = (type) => (ev) => {
      try {
        emit(type, JSON.parse(ev.data));
      } catch {
        // Ignore malformed frames.
      }
    };
    es.addEventListener('hello', handle('hello'));
    es.addEventListener('lobby', handle('lobby'));
    es.addEventListener('kickoff', handle('kickoff'));
    es.addEventListener('state', handle('state'));
    es.addEventListener('input', handle('input'));
    es.addEventListener('host-input', handle('host-input'));
    es.addEventListener('disconnect', handle('disconnect'));
    es.addEventListener('rejoin', handle('rejoin'));
    es.addEventListener('rematch', handle('rematch'));
    es.addEventListener('rematch-ready', handle('rematch-ready'));
    es.addEventListener('continue-cpu', handle('continue-cpu'));
    es.addEventListener('react', handle('react'));
    es.addEventListener('closed', handle('closed'));
    es.onopen = () => {
      setStatus('sse');
      startPing();
    };
    es.onerror = () => {
      onStatus?.({ transport: 'sse', rtt, error: 'SSE reconnecting' });
    };
  }

  function openWs() {
    const proto = window.location.protocol === 'https:' ? 'wss' : 'ws';
    const url = `${proto}://${window.location.host}/ws/multiplayer?code=${encodeURIComponent(code)}&token=${encodeURIComponent(token)}`;
    let settled = false;
    try {
      ws = new WebSocket(url);
    } catch {
      openSse();
      return;
    }
    const failTimer = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        try { ws.close(); } catch { /* ignore */ }
        ws = null;
        openSse();
      }
    }, 900);
    ws.onopen = () => {
      settled = true;
      clearTimeout(failTimer);
      setStatus('ws');
      sendWs({ type: 'hello' });
      startPing();
    };
    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        if (msg.type === 'pong') {
          rtt = Math.max(1, Date.now() - lastPingAt);
          setStatus('ws');
          if (msg.room) emit('lobby', msg.room);
          return;
        }
        emit(msg.type, msg.payload ?? msg);
      } catch {
        // Ignore malformed frames.
      }
    };
    ws.onerror = () => {
      if (!settled) {
        settled = true;
        clearTimeout(failTimer);
        try { ws.close(); } catch { /* ignore */ }
        ws = null;
        openSse();
      }
    };
    ws.onclose = () => {
      if (closed) return;
      if (transport === 'ws') {
        transport = '';
        openSse();
      }
    };
  }

  openWs();

  return {
    send,
    close() {
      closed = true;
      clearInterval(pingTimer);
      try { ws?.close(); } catch { /* ignore */ }
      try { es?.close(); } catch { /* ignore */ }
    },
    get transport() { return transport; },
    get rtt() { return rtt; },
    on(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  };
}
