import { NextResponse } from 'next/server';

const BOT_API_URL = process.env.BOT_API_URL || 'http://localhost:4000';
const BOT_API_SECRET = process.env.BOT_API_SECRET || '';

export async function GET() {
  try {
    const res = await fetch(`${BOT_API_URL}/api/public/stats`, {
      headers: { 'x-api-key': BOT_API_SECRET },
      cache: 'no-store',
    });
    if (res.ok) {
      const data = await res.json();
      return NextResponse.json({
        moduleCount: Number(data.moduleCount) || 22,
        commandCount: Number(data.commandCount) || 44,
        guildCount: Number(data.guildCount) || 0,
      });
    }
  } catch {}

  return NextResponse.json({
    moduleCount: 22,
    commandCount: 44,
    guildCount: 0,
  });
}
