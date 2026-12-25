import { randomBytes } from 'node:crypto';
import { isValidUsername, normalizeUsername } from './username.js';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ROOM_TTL_MS = 20 * 60 * 1000;
const IDLE_TTL_MS = 8 * 60 * 1000;
const MAX_ROOMS = 240;
const MAX_PACKET = 48_000;
const TEAM_IDS = new Set(['bra', 'arg', 'ger', 'ita', 'fra', 'esp', 'eng', 'ned', 'por', 'uru', 'mex', 'usa']);
const FORMATIONS = new Set(['4-4-2', '4-3-3', '3-5-2', '4-2-3-1']);
const STADIUMS = new Set(['sansiro', 'maracana', 'oldtrafford']);
const TIMES = new Set(['day', 'evening', 'night']);
const WEATHERS = new Set(['clear', 'rain']);
const MINUTES = new Set([2, 3, 5]);
const REACTS = new Set(['GG!', 'NICE GOAL!', 'CLOSE!', 'REMATCH?']);

function store() {
  const g = globalThis;
  if (!g.__ubunbunMp) {
    g.__ubunbunMp = {
      rooms: new Map(),
      sweepAt: 0,
    };
  }
  return g.__ubunbunMp;
}

function now() {
  return Date.now();
}

function token() {
  return randomBytes(16).toString('hex');
}

function makeCode() {
  const rooms = store().rooms;
  for (let attempt = 0; attempt < 40; attempt++) {
    let code = '';
    const bytes = randomBytes(6);
    for (let i = 0; i < 6; i++) code += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
    if (!rooms.has(code)) return code;
  }
  return randomBytes(4).toString('hex').toUpperCase().slice(0, 6);
}

function clampTeam(id, fallback) {
  const value = String(id || '').toLowerCase();
  return TEAM_IDS.has(value) ? value : fallback;
}

function clampFormation(id) {
  return FORMATIONS.has(id) ? id : '4-4-2';
}

function clampKit(side) {
  return side === 'away' ? 'away' : 'home';
}

function sanitizeName(raw, fallback) {
  const name = normalizeUsername(raw);
  return isValidUsername(name) ? name : fallback;
}

function defaultSettings() {
  return {
    stadium: 'sansiro',
    timeOfDay: 'night',
    weather: 'clear',
    minutes: 3,
    extraTime: false,
    cameraMode: 'wide',
  };
}

function sanitizeSettings(raw = {}, current = defaultSettings()) {
  const minutes = Number(raw.minutes);
  return {
    stadium: STADIUMS.has(raw.stadium) ? raw.stadium : current.stadium,
    timeOfDay: TIMES.has(raw.timeOfDay) ? raw.timeOfDay : current.timeOfDay,
    weather: WEATHERS.has(raw.weather) ? raw.weather : current.weather,
    minutes: MINUTES.has(minutes) ? minutes : current.minutes,
    extraTime: raw.extraTime == null ? current.extraTime : !!raw.extraTime,
    cameraMode: raw.cameraMode === 'long' || raw.cameraMode === 'dynamic' || raw.cameraMode === 'wide'
      ? raw.cameraMode
      : current.cameraMode,
  };
}

function publicSlot(slot) {
  if (!slot) return null;
  return {
    username: slot.username,
    teamId: slot.teamId,
    kit: slot.kit,
    formation: slot.formation,
    ready: !!slot.ready,
    rematchReady: !!slot.rematchReady,
    connected: !!slot.connected,
    ping: Number.isFinite(slot.ping) ? Math.round(slot.ping) : null,
  };
}

export function publicRoom(room) {
  if (!room) return null;
  return {
    code: room.code,
    phase: room.phase,
    host: publicSlot(room.host),
    guest: publicSlot(room.guest),
    settings: { ...room.settings },
    kickoff: !!room.kickoff,
    kickoffSeq: room.kickoffSeq || 0,
    rematchSeq: room.rematchSeq || 0,
    rematchReady: {
      host: !!room.host?.rematchReady,
      guest: !!room.guest?.rematchReady,
    },
    swapSeq: room.swapSeq || 0,
    swapped: !!room.swapped,
    disconnect: room.disconnect || null,
    continueCpu: !!room.continueCpu,
    updatedAt: room.updatedAt,
  };
}

function touch(room) {
  room.updatedAt = now();
}

function notify(room, event, payload) {
  const listeners = room.listeners;
  if (!listeners || !listeners.size) return;
  for (const listener of listeners) {
    try {
      listener(event, payload);
    } catch {
      // Drop a broken subscriber without taking the room down.
    }
  }
}

function sweep() {
  const db = store();
  const t = now();
  if (t - db.sweepAt < 15000) return;
  db.sweepAt = t;
  for (const [code, room] of db.rooms) {
    const idle = t - room.updatedAt;
    const age = t - room.createdAt;
    const empty = !room.host?.connected && !room.guest?.connected;
    if (age > ROOM_TTL_MS || idle > IDLE_TTL_MS || (empty && idle > 45_000)) {
      notify(room, 'closed', { reason: 'expired' });
      db.rooms.delete(code);
    }
  }
}

export function getRoom(code) {
  sweep();
  const key = String(code || '').trim().toUpperCase();
  return store().rooms.get(key) || null;
}

function findByToken(room, session) {
  if (!room || !session) return null;
  if (room.host?.token === session) return { role: 'host', slot: room.host };
  if (room.guest?.token === session) return { role: 'guest', slot: room.guest };
  return null;
}

export function createRoom(payload = {}) {
  sweep();
  const db = store();
  if (db.rooms.size >= MAX_ROOMS) {
    return { ok: false, status: 503, error: 'Too many open rooms. Try again in a minute.' };
  }
  const code = makeCode();
  const session = token();
  const room = {
    code,
    createdAt: now(),
    updatedAt: now(),
    phase: 'lobby',
    kickoff: false,
    kickoffSeq: 0,
    rematchSeq: 0,
    swapSeq: 0,
    swapped: false,
    continueCpu: false,
    disconnect: null,
    settings: sanitizeSettings(payload.settings || payload, defaultSettings()),
    host: {
      token: session,
      username: sanitizeName(payload.username, 'Host'),
      teamId: clampTeam(payload.teamId, 'bra'),
      kit: clampKit(payload.kit),
      formation: clampFormation(payload.formation),
      ready: false,
      rematchReady: false,
      connected: true,
      ping: null,
      lastSeen: now(),
    },
    guest: null,
    input: null,
    snapshot: null,
    events: [],
    listeners: new Set(),
  };
  db.rooms.set(code, room);
  return { ok: true, code, token: session, role: 'host', room: publicRoom(room) };
}

export function joinRoom(code, payload = {}) {
  const room = getRoom(code);
  if (!room) return { ok: false, status: 404, error: 'Room not found or expired.' };
  const session = String(payload.token || '');
  const existing = findByToken(room, session);
  if (existing) {
    existing.slot.connected = true;
    existing.slot.lastSeen = now();
    if (payload.username) existing.slot.username = sanitizeName(payload.username, existing.slot.username);
    room.disconnect = null;
    touch(room);
    notify(room, 'lobby', publicRoom(room));
    return { ok: true, code: room.code, token: session, role: existing.role, room: publicRoom(room) };
  }
  if (room.guest && room.guest.connected) {
    return { ok: false, status: 409, error: 'Room is full.' };
  }
  if (room.phase === 'match' && room.guest && !room.guest.connected) {
    room.guest.connected = true;
    room.guest.lastSeen = now();
    room.guest.username = sanitizeName(payload.username, room.guest.username);
    room.disconnect = null;
    touch(room);
    notify(room, 'lobby', publicRoom(room));
    notify(room, 'rejoin', { role: 'guest' });
    return { ok: true, code: room.code, token: room.guest.token, role: 'guest', room: publicRoom(room) };
  }
  if (room.phase !== 'lobby' && room.phase !== 'fulltime') {
    return { ok: false, status: 409, error: 'Match already started.' };
  }
  const guestToken = token();
  room.guest = {
    token: guestToken,
    username: sanitizeName(payload.username, 'Friend'),
    teamId: clampTeam(payload.teamId, room.host.teamId === 'ita' ? 'bra' : 'ita'),
    kit: 'away',
    formation: clampFormation(payload.formation),
    ready: false,
    rematchReady: false,
    connected: true,
    ping: null,
    lastSeen: now(),
  };
  room.disconnect = null;
  touch(room);
  notify(room, 'lobby', publicRoom(room));
  return { ok: true, code: room.code, token: guestToken, role: 'guest', room: publicRoom(room) };
}

export function updateLobby(code, session, payload = {}) {
  const room = getRoom(code);
  if (!room) return { ok: false, status: 404, error: 'Room not found or expired.' };
  const who = findByToken(room, session);
  if (!who) return { ok: false, status: 403, error: 'Not in this room.' };
  who.slot.lastSeen = now();
  who.slot.connected = true;
  if (payload.username) who.slot.username = sanitizeName(payload.username, who.slot.username);
  if (payload.teamId) who.slot.teamId = clampTeam(payload.teamId, who.slot.teamId);
  if (payload.kit) who.slot.kit = clampKit(payload.kit);
  if (payload.formation) who.slot.formation = clampFormation(payload.formation);
  if (payload.ready != null) who.slot.ready = !!payload.ready;
  if (who.role === 'host' && payload.settings) {
    room.settings = sanitizeSettings(payload.settings, room.settings);
  }
  touch(room);
  notify(room, 'lobby', publicRoom(room));
  return { ok: true, room: publicRoom(room) };
}

export function kickoffRoom(code, session) {
  const room = getRoom(code);
  if (!room) return { ok: false, status: 404, error: 'Room not found or expired.' };
  const who = findByToken(room, session);
  if (!who || who.role !== 'host') return { ok: false, status: 403, error: 'Only the host can kick off.' };
  if (!room.guest) return { ok: false, status: 409, error: 'Waiting for a friend to join.' };
  if (room.phase === 'match' && room.kickoff) {
    return { ok: true, room: publicRoom(room), config: matchConfig(room) };
  }
  room.phase = 'match';
  room.kickoff = true;
  room.kickoffSeq = (room.kickoffSeq || 0) + 1;
  room.continueCpu = false;
  room.disconnect = null;
  room.input = null;
  room.snapshot = null;
  room.events = [];
  touch(room);
  const payload = { room: publicRoom(room), config: matchConfig(room) };
  notify(room, 'kickoff', payload);
  notify(room, 'lobby', publicRoom(room));
  return { ok: true, ...payload };
}

export function matchConfig(room) {
  const swapped = !!room.swapped;
  const home = swapped ? room.guest : room.host;
  const away = swapped ? room.host : room.guest;
  return {
    homeId: home?.teamId || 'bra',
    awayId: away?.teamId || 'ita',
    homeKitSide: home?.kit || 'home',
    awayKitSide: away?.kit || 'away',
    formation: home?.formation || '4-4-2',
    awayFormation: away?.formation || '4-4-2',
    stadium: room.settings.stadium,
    timeOfDay: room.settings.timeOfDay,
    weather: room.settings.weather,
    minutes: room.settings.minutes,
    extraTime: !!room.settings.extraTime,
    cameraMode: room.settings.cameraMode || 'wide',
    versus: true,
    online: true,
    swapped,
    hostUsername: room.host?.username || 'Host',
    guestUsername: room.guest?.username || 'Friend',
  };
}

export function setInput(code, session, packet) {
  const room = getRoom(code);
  if (!room) return { ok: false, status: 404, error: 'Room not found or expired.' };
  const who = findByToken(room, session);
  if (!who) return { ok: false, status: 403, error: 'Not in this room.' };
  who.slot.lastSeen = now();
  const raw = packet && typeof packet === 'object' ? packet : {};
  const compact = {
    seq: Number(raw.seq) || 0,
    dx: clampAxis(raw.dx),
    dy: clampAxis(raw.dy),
    buttons: Number(raw.buttons) || 0,
    pressed: Number(raw.pressed) || 0,
    released: Number(raw.released) || 0,
    taps: raw.taps && typeof raw.taps === 'object' ? raw.taps : {},
    mentality: Number(raw.mentality) || 0,
    strategy: raw.strategy === 'counter' || raw.strategy === 'wing' || raw.strategy === 'allout' ? raw.strategy : null,
    trap: !!raw.trap,
    t: now(),
  };
  if (who.role === 'guest' || (who.role === 'host' && room.swapped)) {
    room.input = compact;
    notify(room, 'input', compact);
  } else {
    room.hostInput = compact;
    notify(room, 'host-input', compact);
  }
  touch(room);
  return { ok: true };
}

function clampAxis(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.max(-1, Math.min(1, n));
}

export function setSnapshot(code, session, snapshot) {
  const room = getRoom(code);
  if (!room) return { ok: false, status: 404, error: 'Room not found or expired.' };
  const who = findByToken(room, session);
  if (!who || who.role !== 'host') return { ok: false, status: 403, error: 'Only the host can publish state.' };
  if (!snapshot || typeof snapshot !== 'object') return { ok: false, status: 400, error: 'Invalid snapshot.' };
  const encoded = JSON.stringify(snapshot);
  if (encoded.length > MAX_PACKET) return { ok: false, status: 413, error: 'Snapshot too large.' };
  room.snapshot = snapshot;
  who.slot.lastSeen = now();
  if (snapshot.phase === 'fulltime') room.phase = 'fulltime';
  touch(room);
  notify(room, 'state', snapshot);
  return { ok: true };
}

export function latestSnapshot(code, session) {
  const room = getRoom(code);
  if (!room) return { ok: false, status: 404, error: 'Room not found or expired.' };
  const who = findByToken(room, session);
  if (!who) return { ok: false, status: 403, error: 'Not in this room.' };
  who.slot.lastSeen = now();
  return {
    ok: true,
    room: publicRoom(room),
    snapshot: room.snapshot,
    input: room.input,
    hostInput: room.hostInput || null,
  };
}

export function pingRoom(code, session, rtt) {
  const room = getRoom(code);
  if (!room) return { ok: false, status: 404, error: 'Room not found or expired.' };
  const who = findByToken(room, session);
  if (!who) return { ok: false, status: 403, error: 'Not in this room.' };
  who.slot.lastSeen = now();
  who.slot.connected = true;
  if (Number.isFinite(Number(rtt))) who.slot.ping = Math.max(0, Math.min(9999, Number(rtt)));
  touch(room);
  notify(room, 'lobby', publicRoom(room));
  return { ok: true, t: now(), room: publicRoom(room) };
}

export function leaveRoom(code, session) {
  const room = getRoom(code);
  if (!room) return { ok: true };
  const who = findByToken(room, session);
  if (!who) return { ok: true };
  who.slot.connected = false;
  who.slot.lastSeen = now();
  if (who.role === 'guest' && room.phase === 'lobby') {
    room.guest = null;
  }
  if (room.phase === 'match') {
    room.disconnect = who.role;
  }
  touch(room);
  notify(room, 'lobby', publicRoom(room));
  notify(room, 'disconnect', { role: who.role });
  if (!room.host.connected && (!room.guest || !room.guest.connected) && room.phase === 'lobby') {
    store().rooms.delete(room.code);
  }
  return { ok: true };
}

function clearRematchReady(room) {
  if (room.host) room.host.rematchReady = false;
  if (room.guest) room.guest.rematchReady = false;
}

function beginRematchKickoff(room) {
  clearRematchReady(room);
  room.phase = 'match';
  room.kickoff = true;
  room.kickoffSeq = (room.kickoffSeq || 0) + 1;
  room.rematchSeq = (room.rematchSeq || 0) + 1;
  room.continueCpu = false;
  room.disconnect = null;
  room.input = null;
  room.snapshot = null;
  room.events = [];
  if (room.host) room.host.ready = true;
  if (room.guest) room.guest.ready = true;
  touch(room);
  const payload = { room: publicRoom(room), config: matchConfig(room) };
  notify(room, 'kickoff', payload);
  notify(room, 'lobby', publicRoom(room));
  return { ok: true, ...payload };
}

export function rematchRoom(code, session) {
  const room = getRoom(code);
  if (!room) return { ok: false, status: 404, error: 'Room not found or expired.' };
  const who = findByToken(room, session);
  if (!who) return { ok: false, status: 403, error: 'Not in this room.' };
  room.phase = 'lobby';
  room.kickoff = false;
  room.rematchSeq = (room.rematchSeq || 0) + 1;
  room.snapshot = null;
  room.input = null;
  room.continueCpu = false;
  room.disconnect = null;
  if (room.host) room.host.ready = false;
  if (room.guest) room.guest.ready = false;
  clearRematchReady(room);
  touch(room);
  notify(room, 'rematch', publicRoom(room));
  notify(room, 'lobby', publicRoom(room));
  return { ok: true, room: publicRoom(room) };
}

export function rematchReady(code, session) {
  const room = getRoom(code);
  if (!room) return { ok: false, status: 404, error: 'Room not found or expired.' };
  const who = findByToken(room, session);
  if (!who) return { ok: false, status: 403, error: 'Not in this room.' };
  if (!room.guest) return { ok: false, status: 409, error: 'Waiting for a friend to join.' };
  who.slot.rematchReady = !who.slot.rematchReady;
  who.slot.lastSeen = now();
  touch(room);
  notify(room, 'rematch-ready', publicRoom(room));
  notify(room, 'lobby', publicRoom(room));
  if (room.host?.rematchReady && room.guest?.rematchReady) {
    return beginRematchKickoff(room);
  }
  return { ok: true, room: publicRoom(room) };
}

export function swapRoom(code, session) {
  const room = getRoom(code);
  if (!room) return { ok: false, status: 404, error: 'Room not found or expired.' };
  const who = findByToken(room, session);
  if (!who || who.role !== 'host') return { ok: false, status: 403, error: 'Only the host can swap sides.' };
  room.swapped = !room.swapped;
  room.swapSeq = (room.swapSeq || 0) + 1;
  clearRematchReady(room);
  touch(room);
  notify(room, 'lobby', publicRoom(room));
  if (room.phase === 'fulltime') {
    return { ok: true, room: publicRoom(room) };
  }
  return rematchRoom(code, session);
}

export function reactRoom(code, session, text) {
  const room = getRoom(code);
  if (!room) return { ok: false, status: 404, error: 'Room not found or expired.' };
  const who = findByToken(room, session);
  if (!who) return { ok: false, status: 403, error: 'Not in this room.' };
  const react = String(text || '').trim().toUpperCase();
  if (!REACTS.has(react)) return { ok: false, status: 400, error: 'Unknown reaction.' };
  who.slot.lastSeen = now();
  const payload = {
    username: who.slot.username || (who.role === 'host' ? 'Host' : 'Friend'),
    role: who.role,
    text: react,
    t: now(),
  };
  touch(room);
  notify(room, 'react', payload);
  return { ok: true, react: payload };
}

export function continueCpu(code, session) {
  const room = getRoom(code);
  if (!room) return { ok: false, status: 404, error: 'Room not found or expired.' };
  const who = findByToken(room, session);
  if (!who) return { ok: false, status: 403, error: 'Not in this room.' };
  room.continueCpu = true;
  room.disconnect = null;
  touch(room);
  notify(room, 'continue-cpu', publicRoom(room));
  notify(room, 'lobby', publicRoom(room));
  return { ok: true, room: publicRoom(room) };
}

export function subscribe(code, listener) {
  const room = getRoom(code);
  if (!room) return null;
  room.listeners.add(listener);
  return () => {
    room.listeners.delete(listener);
  };
}

export function markConnected(code, session, connected) {
  const room = getRoom(code);
  const who = findByToken(room, session);
  if (!who) return;
  who.slot.connected = !!connected;
  who.slot.lastSeen = now();
  if (!connected && room.phase === 'match') room.disconnect = who.role;
  if (connected) room.disconnect = room.disconnect === who.role ? null : room.disconnect;
  touch(room);
  notify(room, 'lobby', publicRoom(room));
}

export function handleSocketMessage(code, session, raw) {
  let msg = raw;
  if (typeof raw === 'string') {
    try {
      msg = JSON.parse(raw);
    } catch {
      return { ok: false, error: 'Invalid message.' };
    }
  }
  if (!msg || typeof msg !== 'object') return { ok: false, error: 'Invalid message.' };
  const type = String(msg.type || '');
  if (type === 'lobby') return updateLobby(code, session, msg);
  if (type === 'kickoff') return kickoffRoom(code, session);
  if (type === 'input') return setInput(code, session, msg);
  if (type === 'state') return setSnapshot(code, session, msg.snapshot || msg);
  if (type === 'ping') return pingRoom(code, session, msg.rtt);
  if (type === 'leave') return leaveRoom(code, session);
  if (type === 'rematch') return rematchRoom(code, session);
  if (type === 'rematch-ready') return rematchReady(code, session);
  if (type === 'swap') return swapRoom(code, session);
  if (type === 'continue-cpu') return continueCpu(code, session);
  if (type === 'react') return reactRoom(code, session, msg.text);
  if (type === 'hello') {
    const room = getRoom(code);
    const who = findByToken(room, session);
    if (!who) return { ok: false, status: 403, error: 'Not in this room.' };
    markConnected(code, session, true);
    return { ok: true, room: publicRoom(room), snapshot: room.snapshot, input: room.input };
  }
  return { ok: false, error: 'Unknown message.' };
}

export function roomCount() {
  sweep();
  return store().rooms.size;
}
