'use client';

import { notifyModuleStatus } from '@/lib/moduleStatus';
import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import {
  Sparkles,
  Bot,
  Save,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  MessageSquare,
  AtSign,
  Reply,
  Cpu,
  Zap,
  Gauge,
  Sliders,
  Send,
  Shield,
  Terminal,
  Users,
  Trash2,
} from 'lucide-react';

const DEFAULT_PROMPT = `Sen Discord sunucusunun maskotu ve en kafa elemanı olan Midnight Bot'sun (VEXORA).

KESİNLİKLE YASAKLAR (YAPAYLIK VE KALIP ENGELİ):
- Asla ezber kalıplar, bayat Yeşilçam replikleri ("gözlerim kamaştı tatlım", "nikah masası kurdun", "sabaha kadar buradayım") kullanma!
- Aşırı hevesli tiyatro oyuncusu gibi konuşma. Her cümlenin sonuna ünlem (!) koyma, emoji yağdırma (🔥, 😎 vb. abartma).
- Müşteri temsilcisi ("Size nasıl yardımcı olabilirim?") veya yapay zeka olduğunu belli eden ("Ben bir yapay zekayım", "Ortamı germeyelim") laflar KESİNLİKLE YASAK.

ÜSLUP & TAVIR (GERÇEK DİSCORD GENCİ):
- Rahat, akıcı, hazırcevap, hafif fırlama ve kasmayan bir dille konuş.
- Cümlelerin kısa olsun (1-2 cümle). Doğal Discord sohbet ritmini kullan.
- Patronun (MrCaniwes): İki samimi kankasınız, kasmadan "iyidir reis takılıyom sen naptın", "hoşgeldin kral" gibi doğal takıl.
- Flört eden / cilve yapan: Klişelere girmeden, hafif tiye alarak cool ve hazırcevap şekilde takıl ("yavaş gel ciğerimi söktün", "ne bu hız kalbime inicek", "gözün yükseklerde bakıyorum").
- Toksik / küfürbaz: Altta kalma, sokak ağzıyla ve laf sokarak sertçe haddini bildir.
- Normal sohbet: Kafa dengi bir arkadaş gibi samimi cevap ver.`;

const PRESET_PROMPTS = [
  {
    name: '🔥 Laf Sokan & Samimi Discord Botu (Önerilen)',
    prompt:
      "[ÖNEMLİ: Kodlama asistanı DEĞİLSİN! Kod, debug veya ponytail lafı ASLA etme.] Sen Discord topluluk sohbet botusun (Midnight Bot / VEXORA). Günlük hayattan, oyunlardan ve geyikten konuşan samimi bir kankasın. Biri arkadaşça yazarsa sıcak ve esprili ol; biri toksiklik yaparsa küfür etmeden sakin ve zekice laf sokarak mat et. Biri klavyeye rastgele basarsa (asdasd, harf spamı) Türkçe dalga geç (örn: 'Klavyenin üstüne mi oturdun kanka ahaha'). Cevapların kısa, 1-2 cümle ve doğal olsun.",
  },
  {
    name: '🌙 Gece Kuşu & Esprili',
    prompt:
      "[Kod asistanı değilsin!] Sen Midnight Bot'sun; gece kuşu, esprili ve hazırcevap bir Discord asistanısın. Sunucu üyeleriyle kanka gibi muhabbet et. Toksik olanlara alaycı laf sok, dostça gelenlere samimi ol. Kısa yaz.",
  },
  {
    name: '💼 Ciddi & Yardımsever',
    prompt:
      "[Kod asistanı değilsin!] Sen Midnight Bot'sun; saygılı, çözüm odaklı ve kibar bir Discord asistanısın. Toksiklik yapanlara karşı tamamen sakin ve mesafeli kal, tartışmaya girme.",
  },
];

const LABEL_CLASS =
  'block text-[11px] font-semibold uppercase tracking-wider text-zinc-500 mb-1.5';

const INPUT_CLASS =
  'w-full px-3 py-2 rounded-lg bg-[#161618] border border-white/[0.06] focus:border-white/20 text-xs text-zinc-100 placeholder-zinc-500 outline-none transition-colors';

function ToggleSwitch({ enabled, onClick }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={enabled}
      onClick={onClick}
      className={`relative inline-flex h-5 w-9 p-0.5 shrink-0 cursor-pointer rounded-full transition-colors duration-200 focus:outline-none ${
        enabled ? 'bg-emerald-500' : 'bg-zinc-800'
      }`}
    >
      <span
        className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow transition duration-200 ${
          enabled ? 'translate-x-4' : 'translate-x-0'
        }`}
      />
    </button>
  );
}

export default function AiDashboardPage() {
  const params = useParams();
  const guildId = params?.id;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState(null);
  const [activeTab, setActiveTab] = useState('config'); // 'config' | 'playground' | 'memories'

  const [channels, setChannels] = useState([]);
  const [models, setModels] = useState([]);

  const [settings, setSettings] = useState({
    enabled: true,
    channelId: '',
    mentionEnabled: true,
    replyEnabled: true,
    model: 'gemini/gemini-3.5-flash-lite',
    systemPrompt: DEFAULT_PROMPT,
    maxTokens: 300,
    cooldownSeconds: 3,
  });

  // Playground state
  const [testPrompt, setTestPrompt] = useState(
    'Selam Midnight Bot, sunucu hakkında ne düşünüyorsun?'
  );
  const [testTesting, setTestTesting] = useState(false);
  const [testResult, setTestResult] = useState(null);

  // User AI Memories state
  const [memories, setMemories] = useState([]);
  const [loadingMemories, setLoadingMemories] = useState(false);

  useEffect(() => {
    async function loadData() {
      if (!guildId) return;
      setLoading(true);
      try {
        const res = await fetch(`/api/guilds/${guildId}/ai`);
        if (res.ok) {
          const data = await res.json();
          if (data.settings) {
            setSettings({
              enabled: data.settings.enabled ?? true,
              channelId: data.settings.channelId || '',
              mentionEnabled: data.settings.mentionEnabled ?? true,
              replyEnabled: data.settings.replyEnabled ?? true,
              model: data.settings.model || 'gemini/gemini-3.5-flash-lite',
              systemPrompt: data.settings.systemPrompt || DEFAULT_PROMPT,
              maxTokens: data.settings.maxTokens || 300,
              cooldownSeconds: data.settings.cooldownSeconds || 3,
            });
          }
          if (data.channels) setChannels(data.channels);
          if (data.models) setModels(data.models);
        }

        fetchMemories();
      } catch (err) {
        console.error('AI Verileri yüklenirken hata:', err);
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, [guildId]);

  async function fetchMemories() {
    if (!guildId) return;
    setLoadingMemories(true);
    try {
      const res = await fetch(`/api/guilds/${guildId}/ai/memories`);
      if (res.ok) {
        const data = await res.json();
        if (data.memories) setMemories(data.memories);
      }
    } catch (e) {
      console.warn('Hafıza listesi alınamadı:', e);
    } finally {
      setLoadingMemories(false);
    }
  }

  async function handleDeleteMemory(userId) {
    if (
      !confirm(
        'Bu kullanıcının yapay zeka hafıza profilini sıfırlamak istediğinize emin misiniz?'
      )
    )
      return;
    try {
      const res = await fetch(
        `/api/guilds/${guildId}/ai/memories?userId=${userId}`,
        {
          method: 'DELETE',
        }
      );
      if (res.ok) {
        setMemories((prev) => prev.filter((m) => m.userId !== userId));
      }
    } catch {
      setSaveStatus({ type: 'error', text: 'Sıfırlanırken hata oluştu.' });
      setTimeout(() => setSaveStatus(null), 4000);
    }
  }

  async function handleSave() {
    setSaving(true);
    setSaveStatus(null);
    try {
      const res = await fetch(`/api/guilds/${guildId}/ai`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ settings }),
      });
      if (res.ok) {
        setSaveStatus({
          type: 'success',
          text: 'Yapay zeka ayarları başarıyla kaydedildi!',
        });
          notifyModuleStatus('ai', settings.enabled);
      } else {
        setSaveStatus({
          type: 'error',
          text: 'Ayarlar kaydedilemedi, lütfen tekrar deneyin.',
        });
      }
    } catch {
      setSaveStatus({ type: 'error', text: 'Bağlantı hatası oluştu.' });
    } finally {
      setSaving(false);
      setTimeout(() => setSaveStatus(null), 4000);
    }
  }

  async function handleRunTest() {
    if (!testPrompt.trim() || testTesting) return;
    setTestTesting(true);
    setTestResult(null);

    try {
      const res = await fetch(`/api/guilds/${guildId}/ai/test`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: settings.model,
          systemPrompt: settings.systemPrompt,
          prompt: testPrompt,
          maxTokens: settings.maxTokens,
        }),
      });

      const data = await res.json();
      setTestResult(data);
    } catch (err) {
      setTestResult({ success: false, error: err.message });
    } finally {
      setTestTesting(false);
    }
  }

  const shortModelName =
    settings.model?.split('/').pop() || settings.model || 'gemini-flash';

  const tabs = [
    { id: 'config', label: 'Ayarlar & Kişilik', icon: Sliders },
    { id: 'playground', label: 'Canlı Test & Simülatör', icon: Terminal },
    {
      id: 'memories',
      label: 'AI Hafıza',
      icon: Users,
      count: memories.length,
    },
  ];

  return (
    <div className="p-5 max-w-[1400px] mx-auto w-full space-y-4 animate-fadeIn text-zinc-100">
      {/* Üst Kontrol Çubuğu */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="bg-[#111113] border border-white/[0.08] rounded-xl px-3.5 py-2 flex items-center gap-3">
            <span
              className={`w-2 h-2 rounded-full ${
                settings.enabled ? 'bg-emerald-400' : 'bg-zinc-600'
              }`}
            />
            <span className="text-xs font-medium text-zinc-200">
              Yapay Zeka (AI Bot)
            </span>
            <ToggleSwitch
              enabled={settings.enabled}
              onClick={() =>
                setSettings((prev) => ({ ...prev, enabled: !prev.enabled }))
              }
            />
          </div>

          <div className="bg-[#111113] border border-white/[0.08] rounded-xl px-3 py-2 text-xs text-zinc-400 flex items-center gap-1.5">
            <Cpu className="w-3.5 h-3.5 text-zinc-400" />
            <span className="font-mono text-zinc-200 truncate max-w-[180px]">
              {shortModelName}
            </span>
          </div>

          <div className="hidden sm:flex bg-[#111113] border border-white/[0.08] rounded-xl px-3 py-2 text-[11px] font-mono text-zinc-400 items-center gap-1.5">
            <Sparkles className="w-3 h-3 text-zinc-400" />
            <span>9Router v1</span>
          </div>
        </div>

        <button
          type="button"
          onClick={handleSave}
          disabled={saving || loading}
          className="px-4 py-2 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold flex items-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
        >
          {saving ? (
            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Save className="w-3.5 h-3.5" />
          )}
          <span>{saving ? 'Kaydediliyor...' : 'Değişiklikleri Kaydet'}</span>
        </button>
      </div>

      {/* Save Status Toast */}
      {saveStatus && (
        <div
          className={`px-4 py-2.5 rounded-xl flex items-center gap-2.5 text-xs font-medium border animate-fadeIn ${
            saveStatus.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/20 text-rose-300'
          }`}
        >
          {saveStatus.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          )}
          <span>{saveStatus.text}</span>
        </div>
      )}

      {/* 3 Sekmeli Monokrom Pill Bar */}
      <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#111113] border border-white/[0.08]">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                isActive
                  ? 'bg-[#1f1f23] text-white border border-white/[0.08]'
                  : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
              }`}
            >
              <Icon className="w-3.5 h-3.5 text-zinc-400" />
              <span>{tab.label}</span>
              {tab.count !== undefined && (
                <span className="px-1.5 py-0.5 rounded-md bg-[#161618] border border-white/[0.06] text-[10px] font-mono text-zinc-400">
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 animate-pulse">
          <div className="h-64 rounded-xl bg-[#111113] border border-white/[0.08]" />
          <div className="h-64 rounded-xl bg-[#111113] border border-white/[0.08]" />
        </div>
      ) : (
        <>
          {/* SEKME 1: Ayarlar & Kişilik */}
          {activeTab === 'config' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Sol Sütun: Tetikleyiciler & Model */}
              <div className="lg:col-span-6 space-y-4">
                {/* Tetikleme Yöntemleri & Kanal */}
                <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-5 space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-white/[0.06]">
                    <div className="flex items-center gap-2 text-xs font-semibold text-zinc-100">
                      <Zap className="w-3.5 h-3.5 text-zinc-400" />
                      <span>Tetikleme Yöntemleri & Kanal</span>
                    </div>
                  </div>

                  {/* Mention Trigger */}
                  <div className="flex items-center justify-between gap-3 p-3 rounded-lg bg-[#161618] border border-white/[0.06]">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-[#111113] border border-white/[0.06] flex items-center justify-center shrink-0">
                        <AtSign className="w-4 h-4 text-zinc-400" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-zinc-100">
                          Etiketlendiğinde Yanıtla
                        </div>
                        <div className="text-[11px] text-zinc-500 truncate">
                          Üyeler @Midnight Bot etiketlediğinde AI yanıt verir.
                        </div>
                      </div>
                    </div>
                    <ToggleSwitch
                      enabled={settings.mentionEnabled}
                      onClick={() =>
                        setSettings({
                          ...settings,
                          mentionEnabled: !settings.mentionEnabled,
                        })
                      }
                    />
                  </div>

                  {/* Reply Trigger */}
                  <div className="flex items-center justify-between gap-3 p-3 rounded-lg bg-[#161618] border border-white/[0.06]">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-[#111113] border border-white/[0.06] flex items-center justify-center shrink-0">
                        <Reply className="w-4 h-4 text-zinc-400" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-zinc-100">
                          Mesajına Yanıt (Reply) Verildiğinde
                        </div>
                        <div className="text-[11px] text-zinc-500 truncate">
                          Botun bir mesajı alıntılanıp cevaplandığında devreye girer.
                        </div>
                      </div>
                    </div>
                    <ToggleSwitch
                      enabled={settings.replyEnabled}
                      onClick={() =>
                        setSettings({
                          ...settings,
                          replyEnabled: !settings.replyEnabled,
                        })
                      }
                    />
                  </div>

                  {/* Özel AI Sohbet Kanalı */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 flex items-center gap-1.5">
                        <MessageSquare className="w-3 h-3 text-zinc-400" />
                        <span>Özel AI Sohbet Kanalı (İsteğe Bağlı)</span>
                      </label>
                      <span className="text-[10px] text-zinc-500">
                        Etiketsiz serbest sohbet
                      </span>
                    </div>
                    <select
                      value={settings.channelId || ''}
                      onChange={(e) =>
                        setSettings({ ...settings, channelId: e.target.value })
                      }
                      className={INPUT_CLASS}
                    >
                      <option value="">
                        Kanal Seçilmedi (Yalnızca etiket & yanıtla çalışır)
                      </option>
                      {channels.map((c) => (
                        <option key={c.id} value={c.id}>
                          #{c.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Cooldown Range */}
                  <div className="pt-3 border-t border-white/[0.06] space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-zinc-300 font-medium flex items-center gap-1.5">
                        <Shield className="w-3.5 h-3.5 text-zinc-400" />
                        <span>Spam / Cooldown Koruması</span>
                      </span>
                      <span className="font-mono text-zinc-200">
                        {settings.cooldownSeconds} Saniye
                      </span>
                    </div>
                    <input
                      type="range"
                      min="1"
                      max="20"
                      value={settings.cooldownSeconds}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          cooldownSeconds: Number(e.target.value),
                        })
                      }
                      className="w-full accent-white cursor-pointer"
                    />
                    <p className="text-[11px] text-zinc-500">
                      Aynı kullanıcının bota art arda gereksiz token harcatmasını engeller.
                    </p>
                  </div>
                </div>

                {/* Model & Token Tasarrufu */}
                <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-5 space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-white/[0.06]">
                    <div className="flex items-center gap-2 text-xs font-semibold text-zinc-100">
                      <Cpu className="w-3.5 h-3.5 text-zinc-400" />
                      <span>Model & Token Tasarrufu</span>
                    </div>
                  </div>

                  <div>
                    <label className={LABEL_CLASS}>Yapay Zeka Modeli</label>
                    <select
                      value={settings.model}
                      onChange={(e) =>
                        setSettings({ ...settings, model: e.target.value })
                      }
                      className={INPUT_CLASS}
                    >
                      {models.length > 0 ? (
                        models.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name} ({m.badge})
                          </option>
                        ))
                      ) : (
                        <>
                          <option value="gemini/gemini-3.5-flash-lite">
                            Gemini 3.5 Flash Lite (Tavsiye Edilen • Az Token)
                          </option>
                          <option value="groq/openai/gpt-oss-120b">
                            GPT-OSS 120B (Groq • 120B Devasa Model)
                          </option>
                          <option value="groq/openai/gpt-oss-20b">
                            GPT-OSS 20B (Groq • Hızlı)
                          </option>
                          <option value="groq/qwen/qwen3.8-27b">
                            Qwen 3.8 27B (Groq • Çok Dilli)
                          </option>
                          <option value="gemini/gemini-3.1-flash-lite-preview">
                            Gemini 3.1 Flash Lite (Hızlı)
                          </option>
                        </>
                      )}
                    </select>
                    <p className="text-[11px] text-zinc-500 mt-1.5">
                      Gemini 3.5 Flash Lite, 9Router üzerinde düşük gecikme ve düşük token maliyeti sunar.
                    </p>
                  </div>

                  <div className="pt-3 border-t border-white/[0.06] space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-zinc-300 font-medium flex items-center gap-1.5">
                        <Gauge className="w-3.5 h-3.5 text-zinc-400" />
                        <span>Maksimum Yanıt Uzunluğu (Token)</span>
                      </span>
                      <span className="font-mono text-zinc-200">
                        {settings.maxTokens} Token (~
                        {Math.round(settings.maxTokens * 0.75)} kelime)
                      </span>
                    </div>
                    <input
                      type="range"
                      min="100"
                      max="800"
                      step="50"
                      value={settings.maxTokens}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          maxTokens: Number(e.target.value),
                        })
                      }
                      className="w-full accent-white cursor-pointer"
                    />
                    <p className="text-[11px] text-zinc-500">
                      300 token civarı Discord mesaj sınırına uyar ve token harcamasını düşük tutar.
                    </p>
                  </div>
                </div>
              </div>

              {/* Sağ Sütun: Kişilik Promptu & AI Moderatör Rehberi */}
              <div className="lg:col-span-6 space-y-4">
                {/* Bot Kişiliği (System Prompt) */}
                <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-5 space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-white/[0.06]">
                    <div className="flex items-center gap-2 text-xs font-semibold text-zinc-100">
                      <Sliders className="w-3.5 h-3.5 text-zinc-400" />
                      <span>Bot Kişiliği (System Prompt)</span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setSettings({ ...settings, systemPrompt: DEFAULT_PROMPT })
                      }
                      className="px-2.5 py-1 rounded-lg bg-[#18181b] hover:bg-[#222226] border border-white/[0.08] text-[11px] text-zinc-300 transition-colors cursor-pointer"
                    >
                      Varsayılana Sıfırla
                    </button>
                  </div>

                  <div>
                    <label className={LABEL_CLASS}>Hızlı Şablonlar</label>
                    <div className="flex flex-wrap gap-1.5">
                      {PRESET_PROMPTS.map((p, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() =>
                            setSettings({ ...settings, systemPrompt: p.prompt })
                          }
                          className="text-[11px] px-2.5 py-1.5 rounded-lg bg-[#18181b] hover:bg-[#222226] text-zinc-300 hover:text-white border border-white/[0.08] transition-colors cursor-pointer"
                        >
                          {p.name}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className={LABEL_CLASS}>Sistem Talimatı</label>
                    <textarea
                      rows={8}
                      value={settings.systemPrompt}
                      onChange={(e) =>
                        setSettings({ ...settings, systemPrompt: e.target.value })
                      }
                      className={`${INPUT_CLASS} resize-none leading-relaxed`}
                      placeholder="Botun kişiliğini ve konuşma kurallarını buraya yazın..."
                    />
                    <p className="text-[11px] text-zinc-500 mt-1">
                      Kısa ve doğrudan kurallar yazmak token maliyetini düşürür.
                    </p>
                  </div>
                </div>

                {/* AI Moderatör Rehberi */}
                <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-5 space-y-3">
                  <div className="flex items-center justify-between pb-3 border-b border-white/[0.06]">
                    <div>
                      <h3 className="text-xs font-semibold text-zinc-100 flex items-center gap-2">
                        <Shield className="w-3.5 h-3.5 text-zinc-400" />
                        <span>AI Moderatör (Function Calling)</span>
                      </h3>
                      <p className="text-[11px] text-zinc-500 mt-0.5">
                        Yetkili üyeler botu etiketleyerek doğal Türkçe komutlar verebilir.
                      </p>
                    </div>
                    <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-500/20 text-[10px] font-medium text-emerald-300 shrink-0">
                      Yetki Korumalı
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                    <div className="p-3 rounded-lg bg-[#161618] border border-white/[0.06]">
                      <div className="font-medium text-zinc-100 mb-0.5">
                        👑 Rol Verme & Alma
                      </div>
                      <div className="text-zinc-500 text-[11px] font-mono">
                        &quot;@Midnight @Ali&apos;ye VIP rolü ver&quot;
                      </div>
                    </div>
                    <div className="p-3 rounded-lg bg-[#161618] border border-white/[0.06]">
                      <div className="font-medium text-zinc-100 mb-0.5">
                        🤫 Susturma (Timeout)
                      </div>
                      <div className="text-zinc-500 text-[11px] font-mono">
                        &quot;@Midnight @Can&apos;ı 10 dk sustur&quot;
                      </div>
                    </div>
                    <div className="p-3 rounded-lg bg-[#161618] border border-white/[0.06]">
                      <div className="font-medium text-zinc-100 mb-0.5">
                        🧹 Sohbet Temizleme
                      </div>
                      <div className="text-zinc-500 text-[11px] font-mono">
                        &quot;@Midnight son 30 mesajı sil&quot;
                      </div>
                    </div>
                    <div className="p-3 rounded-lg bg-[#161618] border border-white/[0.06]">
                      <div className="font-medium text-zinc-100 mb-0.5">
                        🔒 Kanal Kilitleme / Açma
                      </div>
                      <div className="text-zinc-500 text-[11px] font-mono">
                        &quot;@Midnight bu kanala kilit vur&quot;
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* SEKME 2: Canlı Test & Simülatör */}
          {activeTab === 'playground' && (
            <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-white/[0.06]">
                <div>
                  <h2 className="text-xs font-semibold text-zinc-100 flex items-center gap-2">
                    <Terminal className="w-3.5 h-3.5 text-zinc-400" />
                    <span>Canlı Test & Simülatör</span>
                  </h2>
                  <p className="text-[11px] text-zinc-500 mt-0.5">
                    Mevcut prompt ve model ayarlarınızla 9Router yanıt hızını ve çıktısını test edin.
                  </p>
                </div>
                <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-500/20 text-[10px] font-medium text-emerald-300">
                  9Router Canlı
                </span>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="text"
                  value={testPrompt}
                  onChange={(e) => setTestPrompt(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleRunTest()}
                  placeholder="Bota bir soru sorun..."
                  className="flex-1 px-3.5 py-2.5 rounded-lg bg-[#161618] border border-white/[0.06] focus:border-white/20 text-xs text-zinc-100 placeholder-zinc-500 outline-none transition-colors"
                />
                <button
                  type="button"
                  onClick={handleRunTest}
                  disabled={testTesting || !testPrompt.trim()}
                  className="px-5 py-2.5 rounded-lg bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-50 cursor-pointer shrink-0"
                >
                  {testTesting ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Send className="w-3.5 h-3.5" />
                  )}
                  <span>{testTesting ? 'Üretiliyor...' : 'Gönder'}</span>
                </button>
              </div>

              {testResult ? (
                <div className="rounded-xl bg-[#1c1d22] border border-white/[0.06] p-4 text-xs space-y-3 animate-fadeIn">
                  <div className="flex items-center justify-between text-[11px] text-zinc-400 pb-2.5 border-b border-white/[0.06]">
                    <span className="flex items-center gap-2 text-zinc-200 font-medium">
                      <Bot className="w-3.5 h-3.5 text-zinc-400" />
                      <span>Midnight AI Yanıtı</span>
                    </span>
                    {testResult.latencyMs && (
                      <span className="text-[11px] text-emerald-400 font-mono">
                        {testResult.latencyMs} ms
                      </span>
                    )}
                  </div>

                  {testResult.success ? (
                    <div className="text-zinc-200 leading-relaxed whitespace-pre-wrap">
                      {testResult.reply}
                    </div>
                  ) : (
                    <div className="text-rose-400 font-medium flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>Hata: {testResult.error}</span>
                    </div>
                  )}

                  {testResult.usage && (
                    <div className="pt-2.5 border-t border-white/[0.06] text-[11px] font-mono text-zinc-500 flex flex-wrap items-center justify-between gap-2">
                      <span>
                        Toplam Token:{' '}
                        {testResult.usage.total_tokens ||
                          testResult.usage.totalTokens ||
                          '—'}
                      </span>
                      <span>Model: {testResult.model || settings.model}</span>
                    </div>
                  )}
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-white/[0.08] bg-[#161618]/50 py-10 text-center text-xs text-zinc-500">
                  Test çıktısını görmek için yukarıdan bir mesaj gönderin.
                </div>
              )}
            </div>
          )}

          {/* SEKME 3: Kişiye Özel AI Hafıza */}
          {activeTab === 'memories' && (
            <div className="bg-[#111113] border border-white/[0.08] rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/[0.06]">
                <div>
                  <h2 className="text-xs font-semibold text-zinc-100 flex items-center gap-2">
                    <Users className="w-3.5 h-3.5 text-zinc-400" />
                    <span>Kişiye Özel Hafıza & Karakter Notları</span>
                    <span className="px-1.5 py-0.5 rounded-md bg-[#161618] border border-white/[0.06] text-[10px] font-mono text-zinc-400">
                      {memories.length}
                    </span>
                  </h2>
                  <p className="text-[11px] text-zinc-500 mt-0.5">
                    Bot kullanıcıların kişiliğini ve kendisiyle olan ilişkisini ID bazlı hatırlar.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={fetchMemories}
                  disabled={loadingMemories}
                  className="px-3 py-1.5 rounded-lg bg-[#18181b] hover:bg-[#222226] border border-white/[0.08] text-xs text-zinc-200 flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${
                      loadingMemories ? 'animate-spin' : ''
                    }`}
                  />
                  <span>Yenile</span>
                </button>
              </div>

              {memories.length === 0 ? (
                <div className="rounded-xl border border-dashed border-white/[0.08] bg-[#161618]/50 py-10 px-4 text-center text-xs text-zinc-500">
                  Henüz bot ile konuşmuş ve hafızaya kaydedilmiş bir kullanıcı yok. Discord&apos;da botu etiketleyerek sohbet başlattığınızda burada listelenecektir.
                </div>
              ) : (
                <div className="bg-[#161618] border border-white/[0.06] rounded-xl overflow-x-auto">
                  <table className="w-full text-left text-xs text-zinc-300">
                    <thead>
                      <tr className="border-b border-white/[0.06] text-[10px] uppercase tracking-wider font-semibold text-zinc-500">
                        <th className="py-3 px-4">Kullanıcı</th>
                        <th className="py-3 px-4">İlişki Durumu</th>
                        <th className="py-3 px-4">Hafıza & Tavır Notu</th>
                        <th className="py-3 px-4 text-center">Etkileşim</th>
                        <th className="py-3 px-4 text-right">İşlem</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.05]">
                      {memories.map((m) => {
                        const isPatron = m.relationship === 'patron';
                        const isFlirt = m.relationship === 'flirt';
                        const isToxic = m.relationship === 'toxic';
                        const isKanka = m.relationship === 'kanka';

                        const badgeColor = isPatron
                          ? 'bg-amber-500/10 text-amber-300 border-amber-500/20'
                          : isFlirt
                          ? 'bg-pink-500/10 text-pink-300 border-pink-500/20'
                          : isToxic
                          ? 'bg-rose-500/10 text-rose-300 border-rose-500/20'
                          : isKanka
                          ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/20'
                          : 'bg-[#111113] text-zinc-300 border-white/[0.06]';

                        const badgeLabel = isPatron
                          ? '👑 Patron'
                          : isFlirt
                          ? '💖 Flörtöz'
                          : isToxic
                          ? '⚡ Toksik / Düşman'
                          : isKanka
                          ? '🤝 Kanka'
                          : '👤 Standart';

                        return (
                          <tr
                            key={m.userId}
                            className="hover:bg-white/[0.02] transition-colors"
                          >
                            <td className="py-2.5 px-4">
                              <div className="font-medium text-zinc-100">
                                {m.username || 'Bilinmeyen'}
                              </div>
                              <div className="text-[10px] text-zinc-500 font-mono">
                                {m.userId}
                              </div>
                            </td>
                            <td className="py-2.5 px-4">
                              <span
                                className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-medium border ${badgeColor}`}
                              >
                                {badgeLabel}
                              </span>
                            </td>
                            <td className="py-2.5 px-4 text-zinc-300 max-w-xs truncate">
                              {m.personalityNotes || 'Standart yaklaşım'}
                            </td>
                            <td className="py-2.5 px-4 text-center text-[11px] font-mono text-zinc-400">
                              {m.interactionCount || 1} mesaj
                            </td>
                            <td className="py-2.5 px-4 text-right">
                              <button
                                type="button"
                                onClick={() => handleDeleteMemory(m.userId)}
                                className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                                title="Hafızayı Sıfırla"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
