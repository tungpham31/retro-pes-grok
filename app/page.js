import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { cookieName, isValidSession, passwordConfigured } from '../lib/auth.js';
import LockScreen from './lock-screen.js';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const jar = await cookies();
  const token = jar.get(cookieName())?.value;
  // Local/dev fallback: this VM never receives the published secret.
  if (!passwordConfigured() || await isValidSession(token)) redirect('/play/');
  return <LockScreen />;
}
