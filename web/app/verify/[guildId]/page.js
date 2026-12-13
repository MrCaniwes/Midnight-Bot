'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import {
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Loader2,
  LogIn,
  ArrowRight,
  ExternalLink,
} from 'lucide-react';

export default function GuildWebVerifyPage() {
  const params = useParams();
  const guildId = params?.guildId;

  const [loading, setLoading] = useState(true);
  const [info, setInfo] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [verifiedDone, setVerifiedDone] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState('');

  const turnstileRef = useRef(null);
  const widgetIdRef = useRef(null);

  const loadInfo = async () => {
    if (!guildId) return;
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await fetch(`/api/verify/${guildId}`, { cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data.error || 'Doğrulama bilgileri alınamadı.');
        return;
      }
      setInfo(data);
      if (data.alreadyVerified) {
        setVerifiedDone(true);
      }
    } catch {
      setErrorMsg('Sunucuya bağlanırken hata oluştu.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInfo();
  }, [guildId]);

  useEffect(() => {
    const canRenderWidget =
      info &&
      info.enabled &&
      info.user &&
      info.isMember &&
      !info.alreadyVerified &&
      !verifiedDone &&
      info.turnstileSiteKey;

    if (!canRenderWidget) return;

    const renderWidget = () => {
      if (!window.turnstile || !turnstileRef.current) return;
      if (widgetIdRef.current !== null) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {}
        widgetIdRef.current = null;
      }
      widgetIdRef.current = window.turnstile.render(turnstileRef.current, {
        sitekey: info.turnstileSiteKey,
        theme: 'dark',
        callback: (token) => {
          setTurnstileToken(token);
          setErrorMsg('');
        },
        'expired-callback': () => setTurnstileToken(''),
        'error-callback': () => setTurnstileToken(''),
      });
    };

    if (window.turnstile) {
      renderWidget();
      return;
    }

    const scriptId = 'cf-turnstile-script';
    let script = document.getElementById(scriptId);
    if (!script) {
      script = document.createElement('script');
      script.id = scriptId;
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }
    script.addEventListener('load', renderWidget);
    return () => {
      script.removeEventListener('load', renderWidget);
    };
  }, [info, verifiedDone]);

  const handleCompleteVerify = async () => {
    if (!turnstileToken) {
      setErrorMsg('Lütfen Cloudflare "Ben robot değilim" testini tamamlayın.');
      return;
    }
    setSubmitting(true);
    setErrorMsg('');
    try {
      const res = await fetch(`/api/verify/${guildId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ turnstileToken }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Doğrulama tamamlanamadı.');
        if (window.turnstile && widgetIdRef.current !== null) {
          try {
            window.turnstile.reset(widgetIdRef.current);
          } catch {}
        }
        setTurnstileToken('');
        return;
      }
      setVerifiedDone(true);
    } catch {
      setErrorMsg('Doğrulama sırasında bağlantı hatası oluştu.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[100dvh] bg-[#09090b] text-zinc-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-[#111113] border border-white/[0.08] p-6 space-y-5">
        {/* Sunucu Başlık */}
        <div className="flex items-center gap-3.5 pb-4 border-b border-white/[0.06]">
          <div className="w-12 h-12 rounded-xl bg-[#161618] border border-white/[0.08] flex items-center justify-center overflow-hidden shrink-0">
            {info?.guildIcon ? (
              <img src={info.guildIcon} alt={info.guildName} className="w-full h-full object-cover" />
            ) : (
              <ShieldCheck className="w-6 h-6 text-zinc-300" />
            )}
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              Sunucu Doğrulama
            </div>
            <h1 className="text-base font-bold text-white truncate">
              {info?.guildName || 'Discord Sunucusu'}
            </h1>
          </div>
        </div>

        {loading ? (
          <div className="py-10 flex flex-col items-center gap-3 text-xs text-zinc-400">
            <Loader2 className="w-6 h-6 animate-spin text-zinc-300" />
            <span>Doğrulama durumu kontrol ediliyor...</span>
          </div>
        ) : verifiedDone ? (
          <div className="py-6 text-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div className="text-base font-bold text-white">Doğrulama Tamamlandı!</div>
            <p className="text-xs text-zinc-400 leading-relaxed">
              Sunucu rolünüz tanımlandı. Şimdi Discord uygulamasına dönüp kanallara erişebilirsiniz.
            </p>
            <a
              href={`https://discord.com/channels/${guildId}`}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold"
            >
              <span>Discord&apos;a Dön</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        ) : info && !info.enabled ? (
          <div className="p-4 rounded-xl bg-[#161618] border border-white/[0.08] text-xs text-zinc-300">
            Bu sunucuda web doğrulama sistemi şu anda aktif değil.
          </div>
        ) : (
          <div className="space-y-4">
            {/* Adım 1: Discord OAuth */}
            <div className="p-4 rounded-xl bg-[#161618] border border-white/[0.06] space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-white">
                  1. Discord Hesabı Girişi
                </span>
                {info?.user ? (
                  <span className="text-[11px] font-medium text-emerald-400">Bağlandı</span>
                ) : (
                  <span className="text-[11px] text-zinc-500">Bekliyor</span>
                )}
              </div>

              {info?.user ? (
                <div className="flex items-center gap-2.5 text-xs text-zinc-200">
                  {info.user.avatar && (
                    <img
                      src={info.user.avatar}
                      alt={info.user.username}
                      className="w-6 h-6 rounded-full border border-white/10"
                    />
                  )}
                  <span className="font-medium truncate">{info.user.username}</span>
                </div>
              ) : (
                <a
                  href={`/api/auth/login?redirect=${encodeURIComponent(`/verify/${guildId}`)}`}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold transition-colors"
                >
                  <LogIn className="w-4 h-4" />
                  <span>Discord ile Giriş Yap</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </a>
              )}
            </div>

            {info?.user && !info.isMember && (
              <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-300 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>Giriş yaptığınız Discord hesabı bu sunucunun üyesi değil.</span>
              </div>
            )}

            {/* Adım 2: Cloudflare Turnstile */}
            {info?.user && info.isMember && (
              <div className="p-4 rounded-xl bg-[#161618] border border-white/[0.06] space-y-3">
                <div className="text-xs font-semibold text-white">
                  2. Cloudflare Robot Doğrulaması
                </div>

                {!info.turnstileSiteKey ? (
                  <div className="text-[11px] text-amber-300">
                    Panel ortam değişkenlerinde <code>TURNSTILE_SITE_KEY</code> tanımlı değil.
                  </div>
                ) : (
                  <>
                    <div ref={turnstileRef} className="min-h-[68px]" />
                    <button
                      type="button"
                      onClick={handleCompleteVerify}
                      disabled={submitting || !turnstileToken}
                      className="w-full py-2.5 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold disabled:opacity-50 cursor-pointer"
                    >
                      {submitting ? 'Doğrulanıyor...' : 'Doğrulamayı Tamamla & Rol Al'}
                    </button>
                  </>
                )}
              </div>
            )}

            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-300 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}
          </div>
        )}

        <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between text-[11px] text-zinc-500">
          <span>Midnight Bot Güvenlik</span>
          <Link href="/" className="hover:text-zinc-300">
            Ana Sayfa
          </Link>
        </div>
      </div>
    </div>
  );
}
