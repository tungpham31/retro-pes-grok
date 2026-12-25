const USERNAME_RE = /^[A-Za-z0-9][A-Za-z0-9 _-]{0,18}[A-Za-z0-9]$|^[A-Za-z0-9]{2}$/;

export function normalizeUsername(raw) {
  if (typeof raw !== 'string') return '';
  return raw.trim().replace(/\s+/g, ' ');
}

export function isValidUsername(raw) {
  const name = normalizeUsername(raw);
  return name.length >= 2 && name.length <= 20 && USERNAME_RE.test(name);
}

export function usernameKey(raw) {
  return normalizeUsername(raw).toLowerCase();
}
