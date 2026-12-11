import { NextResponse } from 'next/server';
import { botApiHeaders } from '@/lib/botFetch';
import { cookies } from 'next/headers';

const BOT_API_URL = process.env.BOT_API_URL || 'http://localhost:4000';

export async function POST(request) {
  const cookieStore = cookies();
  const session = cookieStore.get('midnight_user');
  if (!session?.value) {
    return NextResponse.json({ error: 'Yetkisiz erişim.' }, { status: 401 });
  }

  try {
    const body = await request.json();

    const botRes = await fetch(`${BOT_API_URL}/api/ai/test`, {
      method: 'POST',
      headers: botApiHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(body),
    });

    if (botRes.ok) {
      const data = await botRes.json();
      return NextResponse.json(data);
    }

    return NextResponse.json(
      { success: false, error: `Bot API ${botRes.status}` },
      { status: botRes.status }
    );
  } catch (err) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
