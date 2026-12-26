const STORAGE_KEY = 'retro-pes-keys';

export const DEFAULT_KEYS = {
  moveUp: 'ArrowUp',
  moveDown: 'ArrowDown',
  moveLeft: 'ArrowLeft',
  moveRight: 'ArrowRight',
  pass: 'KeyS',
  shoot: 'KeyD',
  lob: 'KeyA',
  through: 'KeyQ',
  sprint: 'KeyW',
  skill: 'KeyE',
  close: 'KeyC',
  cancel: 'KeyX',
  gkRush: 'KeyG',
};

export const ACTIONS = [
  { id: 'pass', label: 'PASS / PRESS / TACKLE' },
  { id: 'shoot', label: 'SHOOT / CLEAR' },
  { id: 'lob', label: 'LOB / CROSS / SLIDE' },
  { id: 'through', label: 'THROUGH BALL' },
  { id: 'sprint', label: 'SPRINT' },
  { id: 'skill', label: 'SWITCH / FEINT / ONE-TWO' },
  { id: 'close', label: 'CLOSE CONTROL / FINESSE / SHIELD' },
  { id: 'cancel', label: 'SUPER CANCEL' },
  { id: 'gkRush', label: 'GK RUSH (ALT)' },
  { id: 'moveUp', label: 'MOVE UP' },
  { id: 'moveDown', label: 'MOVE DOWN' },
  { id: 'moveLeft', label: 'MOVE LEFT' },
  { id: 'moveRight', label: 'MOVE RIGHT' },
];

const ACTION_IDS = ACTIONS.map((action) => action.id);
const RESERVED = new Set([
  'Escape',
  'KeyP',
  'KeyM',
  'KeyR',
  'KeyV',
  'Enter',
  'Tab',
  'ShiftLeft',
  'ShiftRight',
  'ControlLeft',
  'ControlRight',
  'MetaLeft',
  'MetaRight',
  'AltLeft',
  'AltRight',
  'Digit1',
  'Digit2',
  'Digit3',
  'Digit4',
  'BracketLeft',
  'BracketRight',
  'Minus',
  'Equal',
]);

let current = { ...DEFAULT_KEYS };
const listeners = new Set();

function clone(map) {
  return { ...map };
}

function validCode(code) {
  return typeof code === 'string' && /^[A-Za-z][A-Za-z0-9]+$/.test(code);
}

function uniqueBindings(map) {
  const seen = new Set();
  for (const id of ACTION_IDS) {
    const code = map[id];
    if (!validCode(code) || seen.has(code) || RESERVED.has(code)) return false;
    seen.add(code);
  }
  return true;
}

function readStored() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return clone(DEFAULT_KEYS);
    const parsed = JSON.parse(raw);
    const next = clone(DEFAULT_KEYS);
    for (const id of ACTION_IDS) {
      if (validCode(parsed?.[id])) next[id] = parsed[id];
    }
    return uniqueBindings(next) ? next : clone(DEFAULT_KEYS);
  } catch {
    return clone(DEFAULT_KEYS);
  }
}

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
  } catch {
    // Private mode can block storage; keep the in-memory map for this visit.
  }
}

function emit() {
  for (const listener of listeners) listener(clone(current));
}

export function loadKeymap() {
  current = readStored();
  emit();
  return clone(current);
}

export function getKeymap() {
  return clone(current);
}

export function codeFor(action) {
  return current[action] || DEFAULT_KEYS[action];
}

export function labelFor(code) {
  if (!code) return '';
  if (code.startsWith('Key') && code.length === 4) return code.slice(3);
  if (code.startsWith('Digit') && code.length === 6) return code.slice(5);
  if (code.startsWith('Numpad')) return `NUM ${code.slice(6)}`;
  const named = {
    ArrowUp: '↑',
    ArrowDown: '↓',
    ArrowLeft: '←',
    ArrowRight: '→',
    Space: 'SPACE',
    ShiftLeft: 'SHIFT',
    ShiftRight: 'SHIFT',
    ControlLeft: 'CTRL',
    ControlRight: 'CTRL',
    Backspace: 'BACKSPACE',
    CapsLock: 'CAPS',
  };
  return named[code] || code.replace(/Left$|Right$/, '').toUpperCase();
}

export function actionLabel(action) {
  return labelFor(codeFor(action));
}

export function legendText({ mute = false } = {}) {
  const move = ['moveUp', 'moveDown', 'moveLeft', 'moveRight'].every((id) => codeFor(id) === DEFAULT_KEYS[id])
    ? 'ARROWS MOVE'
    : `${actionLabel('moveUp')}${actionLabel('moveLeft')}${actionLabel('moveDown')}${actionLabel('moveRight')} MOVE`;
  const parts = [
    move,
    `${actionLabel('pass')} PASS`,
    `${actionLabel('shoot')} SHOOT`,
    `${actionLabel('lob')} LOB`,
    `${actionLabel('lob')}×2 DRIVEN / ${actionLabel('lob')}×3 CUTBACK`,
    `${actionLabel('through')} THROUGH`,
    `${actionLabel('sprint')} SPRINT`,
    `${actionLabel('skill')} SWITCH/FEINT`,
    `${actionLabel('skill')}+${actionLabel('pass')} ONE-TWO`,
    `${actionLabel('skill')}+${actionLabel('through')} LOB THROUGH`,
    `${actionLabel('skill')}+${actionLabel('lob')} EARLY CROSS`,
    `${actionLabel('skill')}+${actionLabel('shoot')} CHIP`,
    `${actionLabel('close')}+${actionLabel('shoot')} FINESSE`,
    `${actionLabel('sprint')}+${actionLabel('close')} / W+SHIFT SUPER CANCEL`,
    `${actionLabel('through')} GK RUSH`,
  ];
  if (mute) parts.push('M MUTE');
  return parts.join(' · ');
}

export function reservedReason(code) {
  if (code === 'Escape') return 'ESC cancels listening and stays Pause.';
  if (code === 'KeyP') return 'P stays Pause.';
  if (code === 'KeyM') return 'M stays Mute.';
  if (code === 'KeyR') return 'R stays Instant Replay.';
  if (code === 'KeyV') return 'V stays the live Camera toggle.';
  if (code === 'Enter') return 'ENTER stays menu confirm.';
  if (code === 'ShiftLeft' || code === 'ShiftRight') return 'SHIFT stays the extra Sprint key.';
  if (code === 'ControlLeft' || code === 'ControlRight') return 'CTRL stays the extra Close Control key.';
  if (code === 'Digit1') return '1 stays Counter Attack.';
  if (code === 'Digit2') return '2 stays Wing Play.';
  if (code === 'Digit3') return '3 stays All-Out Attack.';
  if (code === 'Digit4') return '4 stays Offside Trap.';
  if (code === 'BracketLeft') return '[ stays Mentality Down.';
  if (code === 'BracketRight') return '] stays Mentality Up.';
  if (code === 'Minus') return '- stays Mentality Down.';
  if (code === 'Equal') return '= stays Mentality Up.';
  if (RESERVED.has(code)) return 'That key is reserved.';
  return '';
}

export function bindAction(action, code) {
  if (!ACTION_IDS.includes(action)) return { ok: false, warning: 'Unknown action.' };
  const reserved = reservedReason(code);
  if (reserved) return { ok: false, warning: reserved };
  if (!validCode(code)) return { ok: false, warning: 'That key cannot be bound.' };
  if (current[action] === code) return { ok: true, swapped: null };

  const other = ACTION_IDS.find((id) => current[id] === code);
  if (other) {
    const previous = current[action];
    current[action] = code;
    current[other] = previous;
    persist();
    emit();
    return { ok: true, swapped: other };
  }

  current[action] = code;
  persist();
  emit();
  return { ok: true, swapped: null };
}

export function resetKeymap() {
  current = clone(DEFAULT_KEYS);
  persist();
  emit();
  return clone(current);
}

export function onKeymapChange(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function boundCodes() {
  return ACTION_IDS.map((id) => current[id]);
}

loadKeymap();
