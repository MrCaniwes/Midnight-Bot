'use client';

import React, { useEffect, useState, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import {
  Shield,
  Lock,
  ArrowRight,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  ArrowLeft,
  Server,
  Zap,
} from 'lucide-react';

function LoginContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const redirectTarget = searchParams.get('redirect') || '/dashboard';
  const authWarning = searchParams.get('auth_warning');
  const authError = searchParams.get('auth_error');

  const [checking, setChecking] = useState(true);

  // Check if user is already logged in
  useEffect(() => {
    async function checkExistingSession() {
      try {
        const res = await fetch('/api/auth/me');
        const data = await res.json();
        if (data.user) {
          router.replace(redirectTarget);
          return;
        }
      } catch (err) {
        console.warn('Oturum kontrolü:', err);
      } finally {
        setChecking(false);
      }
    }
    checkExistingSession();
  }, [redirectTarget, router]);

  const loginUrl = `/api/auth/login?redirect=${encodeURIComponent(redirectTarget)}`;

  return (
    <div className="min-h-screen bg-[#07090e] text-slate-100 flex flex-col justify-between font-['Nunito'] selection:bg-indigo-500/30 selection:text-indigo-200 relative overflow-hidden">
      {/* Background Glow Orbs */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
        <div className="absolute -top-40 -left-40 w-[30rem] h-[30rem] bg-indigo-600/15 rounded-full blur-3xl animate-pulse" />
        <div className="absolute top-1/2 -right-40 w-[28rem] h-[28rem] bg-purple-600/15 rounded-full blur-3xl" />
        <div className="absolute -bottom-40 left-1/3 w-[32rem] h-[32rem] bg-blue-600/10 rounded-full blur-3xl" />
      </div>

      {/* Top Header */}
      <header className="relative z-10 w-full px-6 py-5 flex items-center justify-between border-b border-slate-800/60 bg-[#07090e]/80 backdrop-blur-md">
        <Link href="/" className="flex items-center gap-2.5 group">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-indigo-600 via-indigo-500 to-purple-500 flex items-center justify-center shadow-lg shadow-indigo-500/25 group-hover:scale-105 transition-transform">
            <Shield className="w-5 h-5 text-white" />
          </div>
          <span className="font-extrabold text-base tracking-tight text-white group-hover:text-indigo-300 transition-colors">
            Midnight Bot
          </span>
        </Link>

        <Link
          href="/"
          className="flex items-center gap-1.5 text-xs font-bold text-slate-400 hover:text-white transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Ana Sayfaya Dön</span>
        </Link>
      </header>

      {/* Main Login Card */}
      <main className="relative z-10 flex-1 flex items-center justify-center p-6">
        <div className="max-w-md w-full">
          {/* Card Wrapper */}
          <div className="p-8 sm:p-10 rounded-3xl bg-gradient-to-b from-[#0f1424] to-[#090b14] border border-indigo-500/30 shadow-2xl shadow-indigo-500/10 backdrop-blur-xl relative">
            <div className="absolute -top-3 right-8 px-3 py-1 rounded-full bg-indigo-500/20 border border-indigo-500/40 text-indigo-300 text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5">
              <Lock className="w-3 h-3" />
              <span>Güvenli Panel Girişi</span>
            </div>

            {/* Icon Banner */}
            <div className="text-center space-y-3">
              <div className="w-16 h-16 rounded-3xl bg-gradient-to-tr from-indigo-600 via-indigo-500 to-purple-600 flex items-center justify-center mx-auto shadow-xl shadow-indigo-600/30 ring-4 ring-indigo-500/20 animate-bounce duration-1000">
                <Shield className="w-8 h-8 text-white" />
              </div>

              <h1 className="text-2xl font-black text-white tracking-tight">
                Yönetim Paneline Giriş
              </h1>
              <p className="text-xs text-slate-400 leading-relaxed max-w-sm mx-auto">
                Sunucu ayarlarını, karşılama mesajlarını, otorolü ve özel duyuruları yapılandırmak için Discord hesabınız ile oturum açın.
              </p>
            </div>

            {/* Error / Warning Notice */}
            {authWarning === 'need_secret' && (
              <div className="mt-5 p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-semibold flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold">OAuth Yapılandırma Gerekli:</span>
                  <p className="text-[11px] text-amber-400/90 mt-0.5">
                    Ortam değişkenlerinde <code className="font-mono bg-black/40 px-1 py-0.5 rounded">DISCORD_CLIENT_SECRET</code> tanımlanmamış.
                  </p>
                </div>
              </div>
            )}

            {authError && (
              <div className="mt-5 p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs font-semibold flex items-center gap-2.5">
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                <span>Giriş başarısız oldu: {authError}</span>
              </div>
            )}

            {/* Highlights */}
            <div className="my-6 p-4 rounded-2xl bg-[#080a12]/80 border border-slate-800/80 space-y-2.5 text-xs text-slate-300">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Yalnızca yetkili olduğunuz sunucuları yönetin</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Components V2 ve zengin sistem kontrolleri</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Discord OAuth2 ile %100 güvenli oturum</span>
              </div>
            </div>

            {/* CTA: Discord Login Button */}
            <a
              href={loginUrl}
              className="w-full group flex items-center justify-center gap-3 py-3.5 px-6 rounded-2xl bg-[#5865F2] hover:bg-[#4752C4] text-white text-sm font-extrabold shadow-xl shadow-[#5865F2]/25 transition-all hover:scale-[1.02] active:scale-[0.98]"
            >
              {/* Discord SVG Logo */}
              <svg className="w-5 h-5 fill-current" viewBox="0 0 127.14 96.36">
                <path d="M107.7,8.07A105.15,105.15,0,0,0,81.47,0a72.06,72.06,0,0,0-3.36,6.83A97.68,97.68,0,0,0,49,6.83,72.37,72.37,0,0,0,45.64,0,105.89,105.89,0,0,0,19.39,8.09C2.79,32.65-1.71,56.6.54,80.21h0A105.73,105.73,0,0,0,32.71,96.36,77.7,77.7,0,0,0,39.6,85.25a68.42,68.42,0,0,1-10.85-5.18c.91-.66,1.8-1.34,2.66-2a75.57,75.57,0,0,0,64.32,0c.87.71,1.76,1.39,2.66,2a68.68,68.68,0,0,1-10.87,5.19,77,77,0,0,0,6.89,11.1A105.25,105.25,0,0,0,126.6,80.22h0C129.24,52.84,122.09,29.11,107.7,8.07ZM42.45,65.69C36.18,65.69,31,60,31,53s5-12.74,11.43-12.74S54,45.91,53.89,53,48.84,65.69,42.45,65.69Zm42.24,0C78.41,65.69,73.25,60,73.25,53s5-12.74,11.44-12.74S96.23,45.91,96.12,53,91.08,65.69,84.69,65.69Z" />
              </svg>
              <span>Discord ile Giriş Yap</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </a>

            <p className="text-[11px] text-slate-500 text-center mt-4">
              Giriş yaparak Midnight Bot Hizmet Şartları ve Gizlilik Politikasını kabul etmiş olursunuz.
            </p>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="relative z-10 text-center py-4 text-xs text-slate-600">
        © 2026 Midnight Bot. Tüm hakları saklıdır.
      </footer>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#07090e] flex items-center justify-center text-slate-400 text-xs">
          Yükleniyor...
        </div>
      }
    >
      <LoginContent />
    </Suspense>
  );
}
