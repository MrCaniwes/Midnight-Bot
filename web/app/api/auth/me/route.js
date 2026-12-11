import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verifySession } from '@/lib/session';

export async function GET() {
  const cookieStore = cookies();
  const session = cookieStore.get('midnight_user');

  if (!session?.value) {
    return NextResponse.json({ user: null });
  }

  try {
    const user = await verifySession(session.value);
    if (!user || !user.id) {
      return NextResponse.json({ user: null });
    }
    if (user.avatar && !user.avatar.startsWith('http')) {
      const ext = user.avatar.startsWith('a_') ? 'gif' : 'png';
      user.avatar = `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.${ext}?size=128`;
    }
    return NextResponse.json({ user });
  } catch {
    return NextResponse.json({ user: null });
  }
}
