import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function HomePage({ searchParams }) {
  const params = await searchParams;
  const room = typeof params?.room === 'string' ? params.room.trim() : '';
  const mode = typeof params?.mode === 'string' ? params.mode.trim() : '';
  const query = new URLSearchParams();
  if (room) query.set('room', room);
  if (mode) query.set('mode', mode);
  const suffix = query.toString();
  redirect(suffix ? `/play/?${suffix}` : '/play/');
}
