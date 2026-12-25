import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function HomePage({ searchParams }) {
  const params = await searchParams;
  const room = typeof params?.room === 'string' ? params.room.trim() : '';
  redirect(room ? `/play/?room=${encodeURIComponent(room)}` : '/play/');
}
