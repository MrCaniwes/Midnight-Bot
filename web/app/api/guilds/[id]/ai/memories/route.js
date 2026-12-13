import { NextResponse } from 'next/server';

const AI_DISABLED_RESPONSE = {
  success: false,
  disabled: true,
  error: 'Yapay Zeka (AI Asistan) modülü sistem yöneticisi tarafından global olarak devre dışı bırakılmıştır.',
};

export async function GET() {
  return NextResponse.json(AI_DISABLED_RESPONSE, { status: 403 });
}

export async function POST() {
  return NextResponse.json(AI_DISABLED_RESPONSE, { status: 403 });
}

export async function DELETE() {
  return NextResponse.json(AI_DISABLED_RESPONSE, { status: 403 });
}
