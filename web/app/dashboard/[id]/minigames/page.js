'use client';

import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import {
  Gamepad2,
  Type,
  Bomb,
  Save,
  RefreshCw,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Trophy,
  Coins,
  Hash,
} from 'lucide-react';

function OtorolSwitch({ checked, onChange, activeLabel = 'Açık', inactiveLabel = 'Kapalı' }) {
  return (
    <div className="flex items-center gap-2 shrink-0">
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={onChange}
        className={`relative inline-flex h-5 w-9 p-0.5 shrink-0 cursor-pointer rounded-full transition-colors duration-200 focus:outline-none ${
          checked ? 'bg-white' : 'bg-zinc-700'
        }`}
      >
        <span
          className={`pointer-events-none inline-block h-4 w-4 transform rounded-full shadow transition duration-200 ${
            checked ? 'translate-x-4 bg-zinc-950' : 'translate-x-0 bg-white'
          }`}
        />
      </button>
      <span className={`text-[11px] font-medium w-10 ${checked ? 'text-emerald-400' : 'text-zinc-500'}`}>
        {checked ? activeLabel : inactiveLabel}
      </span>
    </div>
  );
}

function isBomTargetPreview(num, bomNumber, includeDigit) {
  if (!num || num <= 0) return false;
  if (num % bomNumber === 0) return true;
  if (includeDigit && String(num).includes(String(bomNumber))) return true;
  return false;
}

export default function MiniGamesPage() {
  const params = useParams();
  const guildId = params?.id;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [resettingWord, setResettingWord] = useState(false);
  const [resettingBom, setResettingBom] = useState(false);
  const [startWordInput, setStartWordInput] = useState('');
  const [textChannels, setTextChannels] = useState([]);
  const [statusMsg, setStatusMsg] = useState(null);

  const [settings, setSettings] = useState({
    wordEnabled: false,
    wordChannelId: '',
    wordAllowSelfPlay: false,
    wordTdkCheck: true,
    wordResetOnMistake: false,
    wordRewardCoins: 0,
    wordCurrentWord: '',
    wordCurrentLetter: '',
    wordStreak: 0,
    wordHighScore: 0,
    wordUsedWords: [],
    bomEnabled: false,
    bomChannelId: '',
    bomNumber: 5,
    bomIncludeDigit: false,
    bomAllowSelfPlay: false,
    bomResetOnMistake: true,
    bomRewardCoins: 0,
    bomCurrentNumber: 0,
    bomHighScore: 0,
  });

  useEffect(() => {
    if (!guildId) return;
    setLoading(true);
    fetch(`/api/guilds/${guildId}/minigames`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((data) => {
        if (data?.settings) setSettings((prev) => ({ ...prev, ...data.settings }));
        if (Array.isArray(data?.textChannels)) setTextChannels(data.textChannels);
      })
      .catch(() => {
        setStatusMsg({ type: 'error', text: 'Sohbet oyunları verileri yüklenemedi.' });
      })
      .finally(() => setLoading(false));
  }, [guildId]);

  const emitModuleStatus = (s) => {
    try {
      window.dispatchEvent(
        new CustomEvent('midnight-module-status', {
          detail: {
            module: 'minigames',
            enabled: Boolean(s?.wordEnabled || s?.bomEnabled),
          },
        })
      );
    } catch {}
  };

  const handleSave = async () => {
    setSaving(true);
    setStatusMsg(null);
    try {
      const res = await fetch(`/api/guilds/${guildId}/minigames`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'save-settings', settings }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStatusMsg({ type: 'error', text: data.error || 'Ayarlar kaydedilemedi.' });
        return;
      }
      if (data.settings) {
        setSettings((prev) => ({ ...prev, ...data.settings }));
        emitModuleStatus(data.settings);
      }
      setStatusMsg({ type: 'success', text: 'Sohbet oyunları ayarları kaydedildi.' });
    } catch {
      setStatusMsg({ type: 'error', text: 'Sunucuyla iletişim kurulurken hata oluştu.' });
    } finally {
      setSaving(false);
    }
  };

  const handleResetWord = async (e) => {
    e.preventDefault();
    setResettingWord(true);
    setStatusMsg(null);
    try {
      const res = await fetch(`/api/guilds/${guildId}/minigames`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'reset-word',
          startWord: startWordInput.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStatusMsg({ type: 'error', text: data.error || 'Kelime oyunu sıfırlanamadı.' });
        return;
      }
      if (data.settings) setSettings((prev) => ({ ...prev, ...data.settings }));
      setStartWordInput('');
      setStatusMsg({ type: 'success', text: 'Kelime Oyunu turu sıfırlandı.' });
    } catch {
      setStatusMsg({ type: 'error', text: 'Sıfırlama sırasında hata oluştu.' });
    } finally {
      setResettingWord(false);
    }
  };

  const handleResetBom = async () => {
    setResettingBom(true);
    setStatusMsg(null);
    try {
      const res = await fetch(`/api/guilds/${guildId}/minigames`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reset-bom' }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStatusMsg({ type: 'error', text: data.error || 'BOM oyunu sıfırlanamadı.' });
        return;
      }
      if (data.settings) setSettings((prev) => ({ ...prev, ...data.settings }));
      setStatusMsg({ type: 'success', text: 'BOM Oyunu sayacı sıfırlandı.' });
    } catch {
      setStatusMsg({ type: 'error', text: 'Sıfırlama sırasında hata oluştu.' });
    } finally {
      setResettingBom(false);
    }
  };

  if (loading) {
    return (
      <div className="p-6 max-w-[1400px] mx-auto w-full flex items-center justify-center min-h-[360px]">
        <Loader2 className="w-6 h-6 animate-spin text-zinc-400" />
      </div>
    );
  }

  const nextBomNumber = (settings.bomCurrentNumber || 0) + 1;
  const nextIsBom = isBomTargetPreview(
    nextBomNumber,
    Number(settings.bomNumber || 5),
    Boolean(settings.bomIncludeDigit)
  );
  const usedWordsCount = Array.isArray(settings.wordUsedWords) ? settings.wordUsedWords.length : 0;

  return (
    <div className="p-6 max-w-[1400px] mx-auto w-full space-y-5 animate-fadeIn">
      {/* Üst Çubuk — Otorol Stili Pill Anahtarlar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Kelime Oyunu Pill */}
          <div className="flex items-center gap-3 px-3.5 py-2 rounded-xl bg-[#111113] border border-white/[0.08]">
            <span className="text-xs font-medium text-zinc-200 flex items-center gap-1.5">
              <Type className="w-3.5 h-3.5 text-zinc-400" />
              <span>Kelime Oyunu</span>
            </span>
            <OtorolSwitch
              checked={settings.wordEnabled}
              onChange={() => setSettings((s) => ({ ...s, wordEnabled: !s.wordEnabled }))}
              activeLabel="Aktif"
              inactiveLabel="Kapalı"
            />
          </div>

          {/* BOM Oyunu Pill */}
          <div className="flex items-center gap-3 px-3.5 py-2 rounded-xl bg-[#111113] border border-white/[0.08]">
            <span className="text-xs font-medium text-zinc-200 flex items-center gap-1.5">
              <Bomb className="w-3.5 h-3.5 text-zinc-400" />
              <span>BOM Oyunu</span>
            </span>
            <OtorolSwitch
              checked={settings.bomEnabled}
              onChange={() => setSettings((s) => ({ ...s, bomEnabled: !s.bomEnabled }))}
              activeLabel="Aktif"
              inactiveLabel="Kapalı"
            />
          </div>
        </div>

        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold px-4 py-2 rounded-xl flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
        >
          {saving ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
          <span>{saving ? 'Kaydediliyor...' : 'Değişiklikleri Kaydet'}</span>
        </button>
      </div>

      {/* Durum Bildirimi */}
      {statusMsg && (
        <div
          className={`px-4 py-2.5 rounded-xl flex items-center gap-2.5 text-xs font-medium border animate-fadeIn ${
            statusMsg.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/20 text-rose-300'
          }`}
        >
          {statusMsg.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          )}
          <span>{statusMsg.text}</span>
        </div>
      )}

      {/* 2 Sütun Oyun Kartları */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* KELİME OYUNU KARTI */}
        <div className="bg-[#111113] border border-white/[0.08] rounded-2xl p-5 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#161618] border border-white/[0.08] flex items-center justify-center text-zinc-200">
                  <Type className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-white">Kelime Türetme Oyunu</h2>
                  <p className="text-xs text-zinc-500">
                    Son harften yeni Türkçe kelime türetin, TDK sözlüğü ile doğrulayın.
                  </p>
                </div>
              </div>
              <span className="px-2 py-0.5 rounded-md bg-[#161618] border border-white/[0.08] text-[10px] font-mono text-zinc-400 shrink-0">
                {usedWordsCount} kelime
              </span>
            </div>

            {/* Canlı İstatistik Şeridi */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div className="p-2.5 rounded-xl bg-[#161618] border border-white/[0.06]">
                <div className="text-[10px] text-zinc-500">Son Kelime</div>
                <div className="text-xs font-semibold text-white truncate mt-0.5">
                  {settings.wordCurrentWord || 'Yok'}
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-[#161618] border border-white/[0.06]">
                <div className="text-[10px] text-zinc-500">Sıradaki Harf</div>
                <div className="text-xs font-bold text-emerald-400 mt-0.5 uppercase">
                  {settings.wordCurrentLetter ? settings.wordCurrentLetter.toLocaleUpperCase('tr-TR') : 'Serbest'}
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-[#161618] border border-white/[0.06]">
                <div className="text-[10px] text-zinc-500">Seri</div>
                <div className="text-xs font-bold text-white mt-0.5">{settings.wordStreak || 0}</div>
              </div>
              <div className="p-2.5 rounded-xl bg-[#161618] border border-white/[0.06]">
                <div className="text-[10px] text-zinc-500 flex items-center gap-1">
                  <Trophy className="w-3 h-3 text-amber-400" /> Rekor
                </div>
                <div className="text-xs font-bold text-amber-300 mt-0.5">{settings.wordHighScore || 0}</div>
              </div>
            </div>

            {/* Oyun Kanalı */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-zinc-300 flex items-center gap-1.5">
                <Hash className="w-3.5 h-3.5 text-zinc-500" />
                <span>Kelime Oyunu Kanalı</span>
              </label>
              <select
                value={settings.wordChannelId}
                onChange={(e) => setSettings((s) => ({ ...s, wordChannelId: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#161618] border border-white/[0.08] text-xs text-zinc-200 focus:outline-none"
              >
                <option value="">Kanal seçin...</option>
                {textChannels.map((ch) => (
                  <option key={ch.id} value={ch.id}>
                    #{ch.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Kurallar / Switchler */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-[#161618] border border-white/[0.06]">
                <div>
                  <div className="text-xs font-medium text-zinc-200">TDK Sözlük Doğrulaması</div>
                  <div className="text-[11px] text-zinc-500">
                    Yazılan kelimelerin TDK güncel Türkçe sözlükte varlığını kontrol eder.
                  </div>
                </div>
                <OtorolSwitch
                  checked={settings.wordTdkCheck}
                  onChange={() => setSettings((s) => ({ ...s, wordTdkCheck: !s.wordTdkCheck }))}
                />
              </div>

              <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-[#161618] border border-white/[0.06]">
                <div>
                  <div className="text-xs font-medium text-zinc-200">Hata Yapılınca Seriyi Sıfırla</div>
                  <div className="text-[11px] text-zinc-500">
                    Kapalıysa yanlış mesaj 4 saniye içinde silinir ve oyun kaldığı yerden sürer.
                  </div>
                </div>
                <OtorolSwitch
                  checked={settings.wordResetOnMistake}
                  onChange={() => setSettings((s) => ({ ...s, wordResetOnMistake: !s.wordResetOnMistake }))}
                />
              </div>

              <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-[#161618] border border-white/[0.06]">
                <div>
                  <div className="text-xs font-medium text-zinc-200">Aynı Kişi Üst Üste Yazabilsin</div>
                  <div className="text-[11px] text-zinc-500">
                    Kapalıysa her üye sırasını beklemek zorundadır.
                  </div>
                </div>
                <OtorolSwitch
                  checked={settings.wordAllowSelfPlay}
                  onChange={() => setSettings((s) => ({ ...s, wordAllowSelfPlay: !s.wordAllowSelfPlay }))}
                />
              </div>
            </div>

            {/* Coin Ödülü */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-zinc-300 flex items-center gap-1.5">
                <Coins className="w-3.5 h-3.5 text-amber-400" />
                <span>Doğru Kelime Coin Ödülü (0 = Kapalı)</span>
              </label>
              <input
                type="number"
                min={0}
                max={5000}
                value={settings.wordRewardCoins}
                onChange={(e) =>
                  setSettings((s) => ({
                    ...s,
                    wordRewardCoins: Math.max(0, Math.min(5000, Number(e.target.value) || 0)),
                  }))
                }
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#161618] border border-white/[0.08] text-xs text-zinc-200 focus:outline-none"
              />
            </div>
          </div>

          {/* Tur Sıfırlama */}
          <form onSubmit={handleResetWord} className="pt-3 border-t border-white/[0.06] flex flex-wrap gap-2">
            <input
              type="text"
              placeholder="Opsiyonel başlangıç kelimesi (örn: kalem)..."
              value={startWordInput}
              onChange={(e) => setStartWordInput(e.target.value)}
              className="flex-1 min-w-[180px] px-3 py-2 rounded-xl bg-[#161618] border border-white/[0.08] text-xs text-zinc-200 focus:outline-none"
            />
            <button
              type="submit"
              disabled={resettingWord}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#18181b] hover:bg-[#222226] text-zinc-200 border border-white/[0.08] text-xs font-medium disabled:opacity-50 cursor-pointer"
            >
              <RotateCcw className={`w-3.5 h-3.5 ${resettingWord ? 'animate-spin' : ''}`} />
              <span>Turu Sıfırla</span>
            </button>
          </form>
        </div>

        {/* BOM OYUNU KARTI */}
        <div className="bg-[#111113] border border-white/[0.08] rounded-2xl p-5 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#161618] border border-white/[0.08] flex items-center justify-center text-zinc-200">
                  <Bomb className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-white">BOM Sayma Oyunu</h2>
                  <p className="text-xs text-zinc-500">
                    1&apos;den başlayarak sırayla sayın; seçilen sayının katlarında sayı yerine BOM yazın.
                  </p>
                </div>
              </div>
              <span className="px-2 py-0.5 rounded-md bg-[#161618] border border-white/[0.08] text-[10px] font-mono text-zinc-400 shrink-0">
                {settings.bomNumber || 5}&apos;in katları
              </span>
            </div>

            {/* Canlı İstatistik Şeridi */}
            <div className="grid grid-cols-3 gap-2">
              <div className="p-2.5 rounded-xl bg-[#161618] border border-white/[0.06]">
                <div className="text-[10px] text-zinc-500">Mevcut Sayı</div>
                <div className="text-xs font-bold text-white mt-0.5">{settings.bomCurrentNumber || 0}</div>
              </div>
              <div className="p-2.5 rounded-xl bg-[#161618] border border-white/[0.06]">
                <div className="text-[10px] text-zinc-500">Sıradaki Hamle</div>
                <div className={`text-xs font-bold mt-0.5 ${nextIsBom ? 'text-amber-300' : 'text-emerald-400'}`}>
                  {nextIsBom ? `BOM 💣 (${nextBomNumber})` : nextBomNumber}
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-[#161618] border border-white/[0.06]">
                <div className="text-[10px] text-zinc-500 flex items-center gap-1">
                  <Trophy className="w-3 h-3 text-amber-400" /> Rekor
                </div>
                <div className="text-xs font-bold text-amber-300 mt-0.5">{settings.bomHighScore || 0}</div>
              </div>
            </div>

            {/* Oyun Kanalı */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-zinc-300 flex items-center gap-1.5">
                <Hash className="w-3.5 h-3.5 text-zinc-500" />
                <span>BOM Oyunu Kanalı</span>
              </label>
              <select
                value={settings.bomChannelId}
                onChange={(e) => setSettings((s) => ({ ...s, bomChannelId: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#161618] border border-white/[0.08] text-xs text-zinc-200 focus:outline-none"
              >
                <option value="">Kanal seçin...</option>
                {textChannels.map((ch) => (
                  <option key={ch.id} value={ch.id}>
                    #{ch.name}
                  </option>
                ))}
              </select>
            </div>

            {/* BOM Katı Seçimi */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-medium text-zinc-300">BOM Kat Sayısı (2 - 20)</label>
                <div className="flex items-center gap-1.5">
                  {[3, 5, 7].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setSettings((s) => ({ ...s, bomNumber: preset }))}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                        Number(settings.bomNumber) === preset
                          ? 'bg-white text-zinc-950 border-white'
                          : 'bg-[#161618] text-zinc-400 border-white/[0.08] hover:text-zinc-200'
                      }`}
                    >
                      {preset}&apos;in Katı
                    </button>
                  ))}
                </div>
              </div>
              <input
                type="number"
                min={2}
                max={20}
                value={settings.bomNumber}
                onChange={(e) =>
                  setSettings((s) => ({
                    ...s,
                    bomNumber: Math.max(2, Math.min(20, Number(e.target.value) || 5)),
                  }))
                }
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#161618] border border-white/[0.08] text-xs text-zinc-200 focus:outline-none"
              />
            </div>

            {/* Kurallar / Switchler */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-[#161618] border border-white/[0.06]">
                <div>
                  <div className="text-xs font-medium text-zinc-200">Rakamı İçeren Sayılar da BOM Sayılsın</div>
                  <div className="text-[11px] text-zinc-500">
                    Örneğin BOM sayısı 5 iken 15, 25 gibi katların yanı sıra 51, 52 de BOM olur.
                  </div>
                </div>
                <OtorolSwitch
                  checked={settings.bomIncludeDigit}
                  onChange={() => setSettings((s) => ({ ...s, bomIncludeDigit: !s.bomIncludeDigit }))}
                />
              </div>

              <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-[#161618] border border-white/[0.06]">
                <div>
                  <div className="text-xs font-medium text-zinc-200">Hata Yapılınca Sayacı Sıfırla</div>
                  <div className="text-[11px] text-zinc-500">
                    Açıkken hatalı hamlede BOM patlar ve sayaç 1&apos;den başlar.
                  </div>
                </div>
                <OtorolSwitch
                  checked={settings.bomResetOnMistake}
                  onChange={() => setSettings((s) => ({ ...s, bomResetOnMistake: !s.bomResetOnMistake }))}
                />
              </div>

              <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-[#161618] border border-white/[0.06]">
                <div>
                  <div className="text-xs font-medium text-zinc-200">Aynı Kişi Üst Üste Sayabilsin</div>
                  <div className="text-[11px] text-zinc-500">
                    Kapalıysa oyuncular sırayla sayı yazmak zorundadır.
                  </div>
                </div>
                <OtorolSwitch
                  checked={settings.bomAllowSelfPlay}
                  onChange={() => setSettings((s) => ({ ...s, bomAllowSelfPlay: !s.bomAllowSelfPlay }))}
                />
              </div>
            </div>

            {/* Coin Ödülü */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-zinc-300 flex items-center gap-1.5">
                <Coins className="w-3.5 h-3.5 text-amber-400" />
                <span>Doğru BOM Coin Ödülü (0 = Kapalı)</span>
              </label>
              <input
                type="number"
                min={0}
                max={5000}
                value={settings.bomRewardCoins}
                onChange={(e) =>
                  setSettings((s) => ({
                    ...s,
                    bomRewardCoins: Math.max(0, Math.min(5000, Number(e.target.value) || 0)),
                  }))
                }
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#161618] border border-white/[0.08] text-xs text-zinc-200 focus:outline-none"
              />
            </div>
          </div>

          {/* Sayacı Sıfırla */}
          <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between gap-3">
            <span className="text-[11px] text-zinc-500 flex items-center gap-1.5">
              <Gamepad2 className="w-3.5 h-3.5" />
              <span>Sunucuda `/oyun durum` ve `/oyun sifirla` desteklenir.</span>
            </span>
            <button
              type="button"
              onClick={handleResetBom}
              disabled={resettingBom}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#18181b] hover:bg-[#222226] text-zinc-200 border border-white/[0.08] text-xs font-medium disabled:opacity-50 cursor-pointer shrink-0"
            >
              <RotateCcw className={`w-3.5 h-3.5 ${resettingBom ? 'animate-spin' : ''}`} />
              <span>Sayacı Sıfırla</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
