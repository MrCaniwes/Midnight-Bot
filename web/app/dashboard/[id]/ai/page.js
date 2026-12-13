'use client';

import React from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Lock, ArrowLeft, Wand2 } from 'lucide-react';

export default function AiAssistantDisabledPage() {
  const params = useParams();
  const guildId = params?.id;

  return (
    <div className="min-h-[65vh] flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-2xl bg-[#111113] border border-white/[0.08] p-7 text-center space-y-5">
        <div className="w-12 h-12 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-400 flex items-center justify-center mx-auto">
          <Lock className="w-6 h-6" />
        </div>

        <div className="space-y-2">
          <h1 className="text-lg font-bold text-white">
            AI Asistan Modülü Devre Dışı
          </h1>
          <p className="text-xs text-zinc-400 leading-relaxed">
            Yapay Zeka sohbet asistanı (<code>/ai</code>, etiket ve kanal yanıtları) sistem yöneticisi tarafından global olarak kapatılmıştır. Tüm API ve veritabanı uç noktaları devre dışıdır; sunucu tasarımı için{' '}
            <strong className="text-zinc-200">AI Sunucu Mimarı</strong> kullanılabilir.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
          <Link
            href={`/dashboard/${guildId}`}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#18181b] hover:bg-[#222226] border border-white/[0.08] text-zinc-200 text-xs font-medium transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Genel Bakışa Dön</span>
          </Link>

          <Link
            href={`/dashboard/${guildId}/server-builder`}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold transition-colors"
          >
            <Wand2 className="w-3.5 h-3.5" />
            <span>AI Sunucu Mimarı</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
