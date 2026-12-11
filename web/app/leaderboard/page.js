'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Trophy, Sparkles, ArrowRight, Shield } from 'lucide-react';

export default function LeaderboardIndexPage() {
  const router = useRouter();
  const [guildIdInput, setGuildIdInput] = useState('');

  const handleGo = (e) => {
    e.preventDefault();
    const trimmed = guildIdInput.trim();
    if (trimmed) {
      router.push(`/leaderboard/${trimmed}`);
    }
  };

  return (
    <div className="min-h-screen bg-[#07090e] text-slate-100 font-['Nunito'] flex flex-col items-center justify-center p-6">
      <div className="max-w-md w-full p-8 rounded-3xl bg-gradient-to-b from-slate-900/90 to-[#0c0f18]/90 border border-slate-800 shadow-2xl text-center space-y-6">
        <div className="w-16 h-16 rounded-3xl bg-gradient-to-tr from-amber-500 to-yellow-600 flex items-center justify-center text-white mx-auto shadow-xl shadow-amber-500/20">
          <Trophy className="w-8 h-8" />
        </div>

        <div className="space-y-2">
          <h1 className="text-2xl font-black text-white tracking-tight">
            Canlı Liderlik Tablosu
          </h1>
          <p className="text-xs text-slate-400">
            Sıralamasını görüntülemek istediğiniz Discord sunucusunun ID numarasını girin veya bot komutundaki bağlantıya tıklayın.
          </p>
        </div>

        <form onSubmit={handleGo} className="space-y-3">
          <input
            type="text"
            placeholder="Sunucu ID (Örn: 123456789...)"
            value={guildIdInput}
            onChange={(e) => setGuildIdInput(e.target.value)}
            className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-800 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-colors text-center font-mono"
          />

          <button
            type="submit"
            className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white text-xs font-extrabold shadow-lg shadow-indigo-600/30 transition-all cursor-pointer"
          >
            <span>Sıralamayı Görüntüle</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <div className="pt-4 border-t border-slate-800/80 text-xs text-slate-500">
          <Link href="/" className="hover:text-indigo-400 transition-colors">
            ← Ana Sayfaya Dön
          </Link>
        </div>
      </div>
    </div>
  );
}
