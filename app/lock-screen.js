'use client';

import { useState } from 'react';

export default function LockScreen() {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function onSubmit(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/unlock/', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      if (response.ok) {
        window.location.assign('/play/');
        return;
      }
      const data = await response.json().catch(() => ({}));
      setError(data.error || 'Wrong password. Try again.');
    } catch {
      setError('Could not unlock. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="lock-screen">
      <form className="lock-panel" onSubmit={onSubmit}>
        <p className="lock-eyebrow">CLASSIC ARCADE FOOTBALL</p>
        <h1 className="lock-title">retro-pes</h1>
        <label className="lock-label" htmlFor="password">
          PASSWORD
        </label>
        <input
          id="password"
          className="lock-input"
          type="password"
          name="password"
          autoComplete="current-password"
          autoFocus
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <button className="lock-enter" type="submit" disabled={busy}>
          {busy ? 'CHECKING…' : 'ENTER'}
        </button>
        <p className={`lock-error${error ? ' visible' : ''}`} role="alert">
          {error || ' '}
        </p>
      </form>
    </main>
  );
}
