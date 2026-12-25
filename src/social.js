import { isValidUsername, normalizeUsername } from '../lib/username.js';
import { paintMatchRecord } from './record.js';

const STORAGE_KEY = 'retro-pes-username';
const HEARTBEAT_MS = 30000;
const FIRST_BEAT_MS = 4000;
const MAX_TICK_SEC = 65;

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatPlaytime(totalSeconds) {
  const seconds = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const minutes = Math.floor(seconds / 60);
  if (minutes < 1) return seconds > 0 ? '< 1 min' : '0 min';
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}

function rankBadge(rank) {
  if (rank === 1) return 'gold';
  if (rank === 2) return 'silver';
  if (rank === 3) return 'bronze';
  return '';
}

export function createSocial({ onLockChange } = {}) {
  const modal = document.getElementById('name-modal');
  const form = document.getElementById('name-form');
  const input = document.getElementById('player-name');
  const errorEl = document.getElementById('name-error');
  const listEl = document.getElementById('leaderboard-list');
  const youEl = document.getElementById('leaderboard-you');
  const statusEl = document.getElementById('leaderboard-status');

  let username = '';
  let changing = false;
  let lastBeat = 0;
  let heartbeatTimer = 0;
  let firstBeatTimer = 0;
  let sending = false;

  function savedName() {
    try {
      const stored = normalizeUsername(localStorage.getItem(STORAGE_KEY) || '');
      return isValidUsername(stored) ? stored : '';
    } catch {
      return '';
    }
  }

  function persist(name) {
    try {
      localStorage.setItem(STORAGE_KEY, name);
    } catch {
      // Private mode can block storage; keep the in-memory name for this visit.
    }
  }

  function paintPills() {
    document.querySelectorAll('[data-player-pill]').forEach((el) => {
      if (!username) {
        el.classList.add('hidden');
        el.textContent = '';
        return;
      }
      el.classList.remove('hidden');
      el.innerHTML = `Playing as <b>${escapeHtml(username)}</b> <span>(Change)</span>`;
    });
  }

  function setLocked(locked) {
    document.body.classList.toggle('name-locked', locked);
    onLockChange?.(locked);
  }

  function showModal(prefill = '') {
    changing = Boolean(username);
    modal.classList.remove('hidden');
    modal.setAttribute('aria-hidden', 'false');
    input.value = prefill || username;
    errorEl.textContent = '';
    errorEl.classList.remove('visible');
    setLocked(true);
    requestAnimationFrame(() => {
      input.focus();
      input.select();
    });
  }

  function hideModal() {
    modal.classList.add('hidden');
    modal.setAttribute('aria-hidden', 'true');
    setLocked(false);
  }

  function applyName(raw) {
    const name = normalizeUsername(raw);
    if (!isValidUsername(name)) {
      errorEl.textContent = 'Use 2–20 letters, numbers, spaces, _ or -';
      errorEl.classList.add('visible');
      input.focus();
      return false;
    }
    username = name;
    persist(name);
    paintPills();
    hideModal();
    startTracking();
    return true;
  }

  function elapsedSeconds() {
    if (!lastBeat) return 0;
    return Math.max(0, Math.min(MAX_TICK_SEC, Math.round((Date.now() - lastBeat) / 1000)));
  }

  async function sendHeartbeat({ beacon = false } = {}) {
    if (!username) return;
    const seconds = elapsedSeconds();
    if (seconds < 1 && !beacon) return;
    const payload = JSON.stringify({ username, seconds: Math.max(seconds, beacon ? 1 : seconds) });
    lastBeat = Date.now();
    if (beacon && navigator.sendBeacon) {
      const blob = new Blob([payload], { type: 'application/json' });
      navigator.sendBeacon('/api/playtime/', blob);
      return;
    }
    if (sending) return;
    sending = true;
    try {
      await fetch('/api/playtime/', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: payload,
        keepalive: true,
      });
    } catch {
      // Keep playing even if a heartbeat misses.
    } finally {
      sending = false;
    }
  }

  function startTracking() {
    if (!username) return;
    lastBeat = Date.now();
    clearTimeout(firstBeatTimer);
    clearInterval(heartbeatTimer);
    firstBeatTimer = window.setTimeout(() => {
      if (document.visibilityState === 'visible') sendHeartbeat();
    }, FIRST_BEAT_MS);
    heartbeatTimer = window.setInterval(() => {
      if (document.visibilityState === 'visible') sendHeartbeat();
    }, HEARTBEAT_MS);
  }

  function flushHidden() {
    if (!username) return;
    if (document.visibilityState === 'hidden') sendHeartbeat({ beacon: true });
  }

  function renderBoard(data) {
    const entries = Array.isArray(data?.entries) ? data.entries : [];
    const you = data?.you || null;
    if (!entries.length) {
      listEl.innerHTML = '<div class="lb-empty">NO PLAYTIME YET · BE THE FIRST</div>';
    } else {
      listEl.innerHTML = entries.map((row) => {
        const mine = you && row.username.toLowerCase() === you.username.toLowerCase();
        const medal = rankBadge(row.rank);
        return `<div class="lb-row${mine ? ' you' : ''}" data-username="${escapeHtml(row.username)}" data-seconds="${row.seconds}">
          <span class="lb-rank ${medal}">#${row.rank}</span>
          <span class="lb-name">${escapeHtml(row.username)}</span>
          <span class="lb-time">${escapeHtml(row.minutesLabel || formatPlaytime(row.seconds))}</span>
        </div>`;
      }).join('');
    }
    if (you) {
      youEl.textContent = `YOU  #${you.rank}  ${you.username}  ·  ${you.minutesLabel || formatPlaytime(you.seconds)}`;
      youEl.classList.remove('hidden');
    } else if (username) {
      youEl.textContent = `YOU  ${username}  ·  warming up`;
      youEl.classList.remove('hidden');
    } else {
      youEl.classList.add('hidden');
    }
  }

  async function refreshLeaderboard() {
    paintMatchRecord(document.getElementById('leaderboard-record'));
    statusEl.textContent = 'LOADING LIVE RANKS…';
    try {
      if (username) await sendHeartbeat();
      const query = username ? `?username=${encodeURIComponent(username)}` : '';
      const response = await fetch(`/api/leaderboard/${query}`, { cache: 'no-store' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'unavailable');
      renderBoard(data);
      statusEl.textContent = 'TOP 20 · MOST MINUTES PLAYED';
    } catch {
      statusEl.textContent = 'LEADERBOARD UNAVAILABLE';
      listEl.innerHTML = '<div class="lb-empty">COULD NOT LOAD RANKS</div>';
    }
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    applyName(input.value);
  });

  document.querySelectorAll('[data-player-pill]').forEach((el) => {
    el.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      showModal(username);
    });
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushHidden();
    else if (username) lastBeat = Date.now();
  });
  window.addEventListener('pagehide', flushHidden);

  username = savedName();
  paintPills();
  if (username) {
    hideModal();
    startTracking();
  } else {
    showModal();
  }

  return {
    get username() {
      return username;
    },
    get locked() {
      return !modal.classList.contains('hidden');
    },
    refreshLeaderboard,
    sendHeartbeat,
  };
}
