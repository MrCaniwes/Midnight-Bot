'use client';

import { notifyModuleStatus } from '@/lib/moduleStatus';
import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import {
  RefreshCw,
  CheckCircle2,
  Plus,
  Trash2,
  Hash,
  Send,
  X,
  Radio,
  Award,
} from 'lucide-react';
import ToggleSwitch from '@/components/dashboard/ToggleSwitch';
import { usePanel } from '@/components/dashboard/PanelProvider';
import SaveBar from '@/components/dashboard/SaveBar';
import { canonical, useUnsavedGuard } from '@/components/dashboard/useSettingsForm';

const INPUT_CLASS =
  'w-full px-3 py-2 rounded-xl bg-[#161618] border border-white/[0.08] focus:border-zinc-500 text-xs text-zinc-100 placeholder-zinc-500 outline-none transition-colors';

const LABEL_CLASS = 'block text-xs font-medium text-zinc-300 mb-1.5';

const DISCORD_BUTTON_STYLES = {
  PRIMARY: 'bg-[#5865f2] hover:bg-[#4752c4]',
  SUCCESS: 'bg-[#248046] hover:bg-[#1a6334]',
  DANGER: 'bg-[#da373c] hover:bg-[#a1282c]',
  SECONDARY: 'bg-[#4e5058] hover:bg-[#6d6f78]',
};

function getDiscordButtonClass(style) {
  return DISCORD_BUTTON_STYLES[style] || DISCORD_BUTTON_STYLES.SECONDARY;
}

function ColorPickerField({ label, value, defaultHex, onChange, inputBg = 'bg-[#161618]' }) {
  return (
    <div>
      <label className={LABEL_CLASS}>{label}</label>
      <div className="flex items-center gap-2">
        <input aria-label="Renk seç"
          type="color"
          value={value || defaultHex}
          onChange={(e) => onChange(e.target.value)}
          className={`w-9 h-9 rounded-lg ${inputBg} border border-white/[0.08] p-0.5 cursor-pointer shrink-0`}
        />
        <input aria-label="Renk kodu (Hex)"
          type="text"
          value={value || defaultHex}
          onChange={(e) => onChange(e.target.value)}
          placeholder={defaultHex}
          className={`w-full px-3 py-2 rounded-xl ${inputBg} border border-white/[0.08] focus:border-zinc-500 text-xs text-zinc-100 placeholder-zinc-500 outline-none transition-colors font-mono`}
        />
      </div>
    </div>
  );
}

export default function ButtonRolesDashboardPage() {
  const { toast, confirm, failLoad } = usePanel();
  const params = useParams();
  const guildId = params?.id;

  const [guildDetails, setGuildDetails] = useState(null);
  const [panels, setPanels] = useState([]);
  const [savedPanels, setSavedPanels] = useState({}); // id -> sunucudaki son hâli
  const [activePanelId, setActivePanelId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [sending, setSending] = useState(false);
  const [saveStatus, setSaveStatus] = useState(null);
  const [sendStatus, setSendStatus] = useState(null);
  const [sectionTab, setSectionTab] = useState('general'); // 'general' | 'controls'
  const [simTab, setSimTab] = useState('message'); // 'message' | 'modal'

  const [panelForm, setPanelForm] = useState({
    id: '',
    name: '5. Seviye Rolleri',
    title: '5. Seviye Rolleri',
    description: 'Aşağıdaki Butonlara Tıklayarak İstediğiniz Renkleri Alabilirsiniz',
    mode: 'TOGGLE', // 'TOGGLE' | 'MODAL'
    messageType: 'CONTAINER', // 'CONTAINER' | 'EMBED'
    accentColor: '#E67E22',
    channelId: '',
    messageId: '',
    buttons: [
      { id: 'btn_1', label: 'Turuncu', emoji: '🟠', style: 'SECONDARY', roleId: '' },
      { id: 'btn_2', label: 'Mor', emoji: '🟣', style: 'SECONDARY', roleId: '' },
    ],
    buttonLabel: '🏆 50. Seviye Rolünü Ayarla',
    buttonEmoji: '🏆',
    buttonStyle: 'SUCCESS',
    modalTitle: 'Seviye 50 Özel Rol Ayarları',
    requiredRoleId: '',
    baseRoleId: '',
    allowGradient: true,
  });

  const [modalSimName, setModalSimName] = useState('Efsane Üye');
  const [modalSimColor1, setModalSimColor1] = useState('#FF8C00');
  const [modalSimColor2, setModalSimColor2] = useState('#9B59B6');

  useEffect(() => {
    async function loadData() {
      if (!guildId) return;
      setLoading(true);
      try {
        const detailsRes = await fetch(`/api/guilds/${guildId}/details`);
        const detailsData = await detailsRes.json();
        setGuildDetails(detailsData);

        const panelsRes = await fetch(`/api/guilds/${guildId}/buttonroles`);
        const panelsData = await panelsRes.json();
        if (!panelsRes.ok) {
          failLoad(panelsData.error);
          return;
        }

        if (Array.isArray(panelsData.panels) && panelsData.panels.length > 0) {
          setPanels(panelsData.panels);
          setSavedPanels(Object.fromEntries(panelsData.panels.map((p) => [p.id, p])));
          setActivePanelId(panelsData.panels[0].id);
          setPanelForm(panelsData.panels[0]);
        } else {
          const defaultPanel = {
            id: `brp_${Date.now()}`,
            name: '5. Seviye Renk Rolleri',
            title: '5. Seviye Rolleri',
            description: 'Aşağıdaki Butonlara Tıklayarak İstediğiniz Renkleri Alabilirsiniz',
            mode: 'TOGGLE',
            messageType: 'CONTAINER',
            accentColor: '#E67E22',
            channelId: detailsData?.textChannels?.[0]?.id || '',
            messageId: '',
            buttons: [
              { id: 'btn_1', label: 'Turuncu', emoji: '🟠', style: 'SECONDARY', roleId: '' },
              { id: 'btn_2', label: 'Mor', emoji: '🟣', style: 'SECONDARY', roleId: '' },
            ],
            buttonLabel: '🏆 50. Seviye Rolünü Ayarla',
            buttonEmoji: '🏆',
            buttonStyle: 'SUCCESS',
            modalTitle: 'Seviye 50 Özel Rol Ayarları',
            requiredRoleId: '',
            baseRoleId: '',
            allowGradient: true,
          };
          setPanels([defaultPanel]);
          setActivePanelId(defaultPanel.id);
          setPanelForm(defaultPanel);
        }
      } catch (err) {
        console.error('Veri yüklenemedi:', err);
        failLoad();
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [guildId]);

  const savedPanel = savedPanels[panelForm.id];
  const dirty = !loading && (!savedPanel || canonical(panelForm) !== canonical(savedPanel));
  useUnsavedGuard(dirty && Boolean(savedPanel));

  const confirmDiscard = async () =>
    !dirty ||
    !savedPanel ||
    confirm({
      title: 'Kaydedilmemiş değişiklikler var',
      text: `"${panelForm.name}" panelindeki değişiklikler kaybolur.`,
      confirmLabel: 'Kaydetmeden geç',
      danger: true,
    });

  const handleSwitchPanel = async (panel) => {
    if (panel.id !== panelForm.id && (await confirmDiscard())) selectPanel(panel);
  };

  const selectPanel = (panel) => {
    setActivePanelId(panel.id);
    setPanelForm(panel);
    setSaveStatus(null);
    setSendStatus(null);
    if (panel.mode !== 'MODAL') setSimTab('message');
  };

  const handleAddNewPanel = async () => {
    if (!(await confirmDiscard())) return;
    addNewPanel(panels);
  };

  const addNewPanel = (panels) => {
    setSaveStatus(null);
    setSendStatus(null);
    const isModalDefault = panels.length % 2 === 1;
    const newPanel = isModalDefault
      ? {
          id: `brp_${Date.now()}`,
          name: '50. Seviye Özel Ödülü',
          title: '🏆 50. Seviye Özel Ödülü!',
          description:
            'Sunucumuzda 50. seviyeye ulaşan efsanevi üyelerimize özel!\nAşağıdaki butonu kullanarak kendinize özel ismini ve rengini belirleyebileceğiniz özel bir rol oluşturabilirsiniz.\nFikrinizi değiştirirseniz yine aynı butondan rolünüzü güncelleyebilirsiniz.',
          mode: 'MODAL',
          messageType: 'CONTAINER',
          accentColor: '#2ECC71',
          channelId: guildDetails?.textChannels?.[0]?.id || '',
          messageId: '',
          buttons: [],
          buttonLabel: '🏆 50. Seviye Rolünü Ayarla',
          buttonEmoji: '🏆',
          buttonStyle: 'SUCCESS',
          modalTitle: 'Seviye 50 Özel Rol Ayarları',
          requiredRoleId: '',
          baseRoleId: '',
          allowGradient: true,
        }
      : {
          id: `brp_${Date.now()}`,
          name: 'Rol Alma Paneli',
          title: 'Rol Alma Paneli',
          description: 'Aşağıdaki butonlara tıklayarak dilediğiniz rolleri alabilirsiniz.',
          mode: 'TOGGLE',
          messageType: 'CONTAINER',
          accentColor: '#5865F2',
          channelId: guildDetails?.textChannels?.[0]?.id || '',
          messageId: '',
          buttons: [
            { id: `btn_${Date.now()}`, label: 'Duyuru Bildirimi', emoji: '🔔', style: 'PRIMARY', roleId: '' },
          ],
          buttonLabel: '🏆 Özel Rolünü Ayarla',
          buttonEmoji: '🏆',
          buttonStyle: 'SUCCESS',
          modalTitle: 'Özel Rol Ayarları',
          requiredRoleId: '',
          baseRoleId: '',
          allowGradient: true,
        };

    const updated = [newPanel, ...panels];
    setPanels(updated);
    setActivePanelId(newPanel.id);
    setPanelForm(newPanel);
    if (newPanel.mode !== 'MODAL') setSimTab('message');
  };

  const handleDeletePanel = async () => {
    if (!(await confirm({ title: `"${panelForm.name}" paneli silinsin mi?`, text: 'Bu işlem geri alınamaz.', confirmLabel: 'Paneli sil', danger: true }))) return;
    try {
      const res = await fetch(`/api/guilds/${guildId}/buttonroles/delete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ panelId: panelForm.id }),
      });
      if (!res.ok) throw new Error();
      const remaining = panels.filter((p) => p.id !== panelForm.id);
      setPanels(remaining);
      if (remaining.length > 0) {
        selectPanel(remaining[0]);
      } else {
        addNewPanel([]);
      }
    } catch (e) {
      toast('Panel silinemedi.');
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setSaveStatus(null);
    setSendStatus(null);
    try {
      const res = await fetch(`/api/guilds/${guildId}/buttonroles`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ panel: panelForm }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setSaveStatus({
          type: data.warning ? 'warning' : 'success',
          text: data.warning || 'Panel ayarları kaydedildi.',
        });
        setSavedPanels((prev) => ({ ...prev, [data.panel.id]: data.panel }));
        notifyModuleStatus('buttonroles', true);
        setPanels((prev) => prev.map((p) => (p.id === data.panel.id ? data.panel : p)));
        setPanelForm(data.panel);
      } else {
        setSaveStatus({ type: 'error', text: data.error || 'Kaydetme başarısız oldu.' });
      }
    } catch (err) {
      setSaveStatus({ type: 'error', text: 'Bağlantı hatası: ' + err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleSendToDiscord = async () => {
    if (!panelForm.channelId) {
      toast('Lütfen önce mesajın gönderileceği bir metin kanalı seçin.');
      return;
    }
    setSending(true);
    setSendStatus(null);
    setSaveStatus(null);
    try {
      const saveRes = await fetch(`/api/guilds/${guildId}/buttonroles`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ panel: panelForm }),
      });
      const saveData = await saveRes.json().catch(() => ({}));
      if (!saveRes.ok) {
        setSendStatus({ type: 'error', text: saveData.error || 'Panel kaydedilemediği için gönderilmedi.' });
        return;
      }
      setSavedPanels((prev) => ({ ...prev, [panelForm.id]: panelForm }));

      const res = await fetch(`/api/guilds/${guildId}/buttonroles/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ panelId: panelForm.id, channelId: panelForm.channelId }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setSendStatus({
          type: 'success',
          text: `Mesaj başarıyla #${guildDetails?.textChannels?.find((c) => c.id === panelForm.channelId)?.name || 'kanala'} gönderildi!`,
        });
        const published = { ...panelForm, messageId: data.messageId };
        setPanelForm(published);
        setPanels((prev) => prev.map((p) => (p.id === published.id ? published : p)));
        setSavedPanels((prev) => ({ ...prev, [published.id]: published }));
      } else {
        setSendStatus({ type: 'error', text: data.error || 'Mesaj gönderilemedi.' });
      }
    } catch (err) {
      setSendStatus({ type: 'error', text: 'Bota ulaşılamadı: ' + err.message });
    } finally {
      setSending(false);
    }
  };

  const handleAddButton = () => {
    if ((panelForm.buttons?.length || 0) >= 25) {
      toast('Discord bir mesajda en fazla 25 buton destekler.');
      return;
    }
    const newBtn = {
      id: `btn_${Date.now()}`,
      label: 'Yeni Rol',
      emoji: '🏷️',
      style: 'SECONDARY',
      roleId: '',
    };
    setPanelForm({
      ...panelForm,
      buttons: [...(panelForm.buttons || []), newBtn],
    });
  };

  const handleUpdateButton = (idx, field, val) => {
    const updated = [...panelForm.buttons];
    updated[idx] = { ...updated[idx], [field]: val };
    setPanelForm({ ...panelForm, buttons: updated });
  };

  const handleRemoveButton = (idx) => {
    const updated = panelForm.buttons.filter((_, i) => i !== idx);
    setPanelForm({ ...panelForm, buttons: updated });
  };

  const updateForm = (key, value) => {
    setPanelForm((prev) => ({ ...prev, [key]: value }));
  };

  const roles = guildDetails?.roles || [];
  const textChannels = guildDetails?.textChannels || [];
  const selectedChannel = textChannels.find((c) => c.id === panelForm.channelId);

  return (
    <div className="p-5 max-w-[1400px] mx-auto w-full space-y-4 animate-fadeIn">
      {/* Top Action & Panel Switcher Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0 max-w-full">
          <div className="flex items-center gap-1 overflow-x-auto p-1 rounded-xl bg-[#111113] border border-white/[0.08] subtle-scroll max-w-full">
            {panels.map((p) => {
              const isActive = p.id === activePanelId;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleSwitchPanel(p)}
                  className={`flex items-center gap-2 py-1.5 px-3 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                    isActive
                      ? 'bg-[#1f1f23] text-white border border-white/[0.08]'
                      : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                  }`}
                >
                  {p.mode === 'MODAL' ? (
                    <Award className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                  ) : (
                    <Radio className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                  )}
                  <span>{p.name || 'Panel'}</span>
                  {p.messageId && (
                    <span
                      className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0"
                      title="Discord'da Yayınlandı"
                    />
                  )}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleAddNewPanel}
            className="px-3 py-2 rounded-xl bg-[#18181b] hover:bg-[#222226] border border-white/[0.08] text-zinc-200 text-xs font-medium flex items-center gap-1.5 transition-colors shrink-0"
          >
            <Plus className="w-3.5 h-3.5 text-zinc-400" />
            <span>Yeni Panel</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleDeletePanel}
            title="Bu Paneli Sil"
            className="p-2 rounded-xl bg-[#111113] hover:bg-rose-500/10 border border-white/[0.08] hover:border-rose-500/30 text-zinc-400 hover:text-rose-400 transition-colors"
          >
            <Trash2 className="w-4 h-4" />
          </button>


          <button
            type="button"
            onClick={handleSendToDiscord}
            disabled={sending || loading || !panelForm.channelId}
            className="px-4 py-2 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-50"
          >
            {sending ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            <span>{panelForm.messageId ? "Discord'da Güncelle" : 'Kanala Gönder'}</span>
          </button>
        </div>
      </div>

      <SaveBar
        dirty={dirty}
        saving={saving}
        onSave={handleSave}
        onReset={savedPanel ? () => setPanelForm(savedPanel) : undefined}
        status={saveStatus || sendStatus}
        dirtyText={savedPanel ? undefined : 'Bu panel henüz kaydedilmedi'}
      />

      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start animate-pulse">
          <div className="lg:col-span-7 h-[460px] rounded-2xl bg-[#111113] border border-white/[0.08]" />
          <div className="lg:col-span-5 h-[380px] rounded-2xl bg-[#111113] border border-white/[0.08]" />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* LEFT COLUMN: Configuration Studio (7 Cols) */}
          <div className="lg:col-span-7 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[12px] font-semibold uppercase tracking-wider text-zinc-500">
                PANEL YAPILANDIRMASI
              </span>

              <div className="inline-flex items-center bg-[#111113] p-0.5 rounded-lg border border-white/[0.08] text-xs font-medium">
                {[
                  { id: 'general', label: 'Genel & Mesaj' },
                  {
                    id: 'controls',
                    label:
                      panelForm.mode === 'TOGGLE'
                        ? `Butonlar (${panelForm.buttons?.length || 0})`
                        : 'Modal & Yetki',
                  },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setSectionTab(tab.id)}
                    className={`px-3 py-1 rounded-md transition-colors ${
                      sectionTab === tab.id
                        ? 'bg-[#1f1f23] text-white border border-white/[0.08]'
                        : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-2xl bg-[#111113] border border-white/[0.08] p-4 space-y-4">
              {/* TAB 1: Genel & Mesaj */}
              {sectionTab === 'general' && (
                <div className="space-y-4 animate-fadeIn">
                  {/* Çalışma Modu Seçici */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {[
                      {
                        id: 'TOGGLE',
                        icon: Radio,
                        title: '1. Normal Buton Rol',
                        desc: 'Basınca rol verilir, tekrar basınca geri alınır.',
                      },
                      {
                        id: 'MODAL',
                        icon: Award,
                        title: '2. Modallı Özel Rol',
                        desc: 'Üye açılan formdan kendi özel rol adını ve rengini belirler.',
                      },
                    ].map((m) => {
                      const active = panelForm.mode === m.id;
                      const Icon = m.icon;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            updateForm('mode', m.id);
                            if (m.id !== 'MODAL') setSimTab('message');
                          }}
                          className={`flex flex-col items-start p-3.5 rounded-xl border text-left transition-colors ${
                            active
                              ? 'bg-[#1c1c20] border-white/25 text-white'
                              : 'bg-[#161618] border-white/[0.06] text-zinc-400 hover:border-white/[0.14] hover:text-zinc-200'
                          }`}
                        >
                          <div className="flex items-center justify-between w-full mb-2">
                            <div className="w-7 h-7 rounded-lg bg-[#242429] border border-white/[0.08] flex items-center justify-center text-zinc-300">
                              <Icon className="w-3.5 h-3.5" />
                            </div>
                            <span
                              className={`text-[11px] font-medium px-2 py-0.5 rounded-md ${
                                active
                                  ? 'bg-white text-zinc-950 font-semibold'
                                  : 'bg-[#111113] text-zinc-500 border border-white/[0.06]'
                              }`}
                            >
                              {active ? 'Aktif Mod' : 'Seç'}
                            </span>
                          </div>
                          <span className="font-semibold text-xs text-zinc-100">{m.title}</span>
                          <span className="text-[12px] text-zinc-500 mt-1 leading-relaxed">
                            {m.desc}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="border-t border-white/[0.06]" />

                  {/* Panel Adı + Kanal */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label htmlFor="buttonroles-alan-1" className={LABEL_CLASS}>
                        Panel Adı <span className="text-zinc-500 font-normal">(İç Tanım)</span>
                      </label>
                      <input id="buttonroles-alan-1"
                        type="text"
                        value={panelForm.name}
                        onChange={(e) => updateForm('name', e.target.value)}
                        className={INPUT_CLASS}
                        placeholder="Örn: 5. Seviye Renk Rolleri"
                      />
                    </div>

                    <div>
                      <label htmlFor="buttonroles-alan-2" className={LABEL_CLASS}>Hedef Metin Kanalı *</label>
                      <select id="buttonroles-alan-2"
                        value={panelForm.channelId}
                        onChange={(e) => updateForm('channelId', e.target.value)}
                        className={INPUT_CLASS}
                      >
                        <option value="">Bir kanal seçin...</option>
                        {textChannels.map((ch) => (
                          <option key={ch.id} value={ch.id}>
                            #{ch.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Mesaj Formatı + Vurgu Rengi */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label htmlFor="buttonroles-alan-3" className={LABEL_CLASS}>Mesaj Formatı</label>
                      <select id="buttonroles-alan-3"
                        value={panelForm.messageType}
                        onChange={(e) => updateForm('messageType', e.target.value)}
                        className={INPUT_CLASS}
                      >
                        <option value="CONTAINER">Components V2 (ContainerBuilder)</option>
                        <option value="EMBED">Standart Rich Embed</option>
                      </select>
                    </div>

                    <ColorPickerField
                      label="Vurgu Rengi (Hex)"
                      value={panelForm.accentColor}
                      defaultHex="#E67E22"
                      onChange={(val) => updateForm('accentColor', val)}
                    />
                  </div>

                  <div>
                    <label htmlFor="buttonroles-alan-4" className={LABEL_CLASS}>Mesaj Başlığı</label>
                    <input id="buttonroles-alan-4"
                      type="text"
                      value={panelForm.title}
                      onChange={(e) => updateForm('title', e.target.value)}
                      className={INPUT_CLASS}
                      placeholder="Örn: 5. Seviye Rolleri"
                    />
                  </div>

                  <div>
                    <label htmlFor="buttonroles-alan-5" className={LABEL_CLASS}>Mesaj Açıklaması</label>
                    <textarea id="buttonroles-alan-5"
                      rows={3}
                      value={panelForm.description}
                      onChange={(e) => updateForm('description', e.target.value)}
                      className={`${INPUT_CLASS} resize-none leading-relaxed`}
                      placeholder="Aşağıdaki butonlara tıklayarak istediğiniz renkleri alabilirsiniz"
                    />
                  </div>

                  <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between text-[12px]">
                    {panelForm.messageId ? (
                      <span className="text-emerald-400 font-medium flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        Discord&apos;da yayınlandı (ID: {panelForm.messageId.slice(0, 10)}...)
                      </span>
                    ) : (
                      <span className="text-zinc-500">Henüz Discord kanalına gönderilmedi.</span>
                    )}
                    <button
                      type="button"
                      onClick={() => setSectionTab('controls')}
                      className="text-zinc-300 hover:text-white underline underline-offset-4 transition-colors"
                    >
                      {panelForm.mode === 'TOGGLE' ? 'Butonları Düzenle →' : 'Modal Ayarlarına Git →'}
                    </button>
                  </div>
                </div>
              )}

              {/* TAB 2: Butonlar veya Modal Ayarları */}
              {sectionTab === 'controls' && (
                <div className="space-y-4 animate-fadeIn">
                  {panelForm.mode === 'TOGGLE' ? (
                    <>
                      <div className="flex items-center justify-between">
                        <div>
                          <h3 className="text-xs font-semibold text-zinc-100">
                            Buton & Rol Listesi ({panelForm.buttons?.length || 0}/25)
                          </h3>
                          <p className="text-[12px] text-zinc-500 mt-0.5">
                            Tıklandığında verilecek veya alınacak rolleri yapılandırın
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={handleAddButton}
                          className="px-3 py-1.5 rounded-xl bg-[#18181b] hover:bg-[#222226] border border-white/[0.08] text-zinc-200 text-xs font-medium flex items-center gap-1.5 transition-colors"
                        >
                          <Plus className="w-3.5 h-3.5 text-zinc-400" />
                          <span>Buton Ekle</span>
                        </button>
                      </div>

                      <div className="space-y-2.5 max-h-[470px] overflow-y-auto subtle-scroll pr-1">
                        {panelForm.buttons?.map((btn, idx) => (
                          <div
                            key={btn.id || idx}
                            className="p-3.5 rounded-xl bg-[#161618] border border-white/[0.06] space-y-3"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-medium text-zinc-300 flex items-center gap-2">
                                <span className="w-5 h-5 rounded-md bg-[#242429] border border-white/[0.08] text-zinc-300 flex items-center justify-center text-[11px] font-mono">
                                  {idx + 1}
                                </span>
                                Buton #{idx + 1}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleRemoveButton(idx)}
                                className="p-1.5 rounded-lg bg-[#111113] hover:bg-rose-500/10 border border-white/[0.06] hover:border-rose-500/30 text-zinc-400 hover:text-rose-400 transition-colors"
                                title="Butonu Sil"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                              <div>
                                <label htmlFor={`buttonroles-alan-6-${btn.id || idx}`} className="block text-[12px] font-medium text-zinc-400 mb-1">
                                  Buton Başlığı
                                </label>
                                <input id={`buttonroles-alan-6-${btn.id || idx}`}
                                  type="text"
                                  value={btn.label}
                                  onChange={(e) => handleUpdateButton(idx, 'label', e.target.value)}
                                  className="w-full px-3 py-1.5 rounded-lg bg-[#111113] border border-white/[0.08] focus:border-zinc-500 text-xs text-zinc-100 outline-none"
                                  placeholder="Örn: Turuncu"
                                />
                              </div>

                              <div>
                                <label htmlFor={`buttonroles-alan-7-${btn.id || idx}`} className="block text-[12px] font-medium text-zinc-400 mb-1">
                                  Emoji
                                </label>
                                <input id={`buttonroles-alan-7-${btn.id || idx}`}
                                  type="text"
                                  value={btn.emoji || ''}
                                  onChange={(e) => handleUpdateButton(idx, 'emoji', e.target.value)}
                                  className="w-full px-3 py-1.5 rounded-lg bg-[#111113] border border-white/[0.08] focus:border-zinc-500 text-xs text-zinc-100 outline-none"
                                  placeholder="🟠"
                                />
                              </div>

                              <div>
                                <label htmlFor={`buttonroles-alan-8-${btn.id || idx}`} className="block text-[12px] font-medium text-zinc-400 mb-1">
                                  Buton Rengi
                                </label>
                                <select id={`buttonroles-alan-8-${btn.id || idx}`}
                                  value={btn.style || 'SECONDARY'}
                                  onChange={(e) => handleUpdateButton(idx, 'style', e.target.value)}
                                  className="w-full px-3 py-1.5 rounded-lg bg-[#111113] border border-white/[0.08] focus:border-zinc-500 text-xs text-zinc-100 outline-none"
                                >
                                  <option value="SECONDARY">Gri (Secondary)</option>
                                  <option value="PRIMARY">Mavi (Primary)</option>
                                  <option value="SUCCESS">Yeşil (Success)</option>
                                  <option value="DANGER">Kırmızı (Danger)</option>
                                </select>
                              </div>
                            </div>

                            <div>
                              <label htmlFor={`buttonroles-alan-9-${btn.id || idx}`} className="block text-[12px] font-medium text-zinc-400 mb-1">
                                Verilecek / Alınacak Discord Rolü *
                              </label>
                              <select id={`buttonroles-alan-9-${btn.id || idx}`}
                                value={btn.roleId || ''}
                                onChange={(e) => handleUpdateButton(idx, 'roleId', e.target.value)}
                                className="w-full px-3 py-2 rounded-lg bg-[#111113] border border-white/[0.08] focus:border-zinc-500 text-xs text-zinc-100 outline-none"
                              >
                                <option value="">Bir rol seçin...</option>
                                {roles.map((r) => (
                                  <option key={r.id} value={r.id}>
                                    @{r.name}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>
                        ))}

                        {(!panelForm.buttons || panelForm.buttons.length === 0) && (
                          <div className="text-center py-8 text-xs text-zinc-500 border border-dashed border-white/[0.08] rounded-xl">
                            Henüz bir buton eklenmedi. &ldquo;Buton Ekle&rdquo; ile ilk rol butonunuzu oluşturun.
                          </div>
                        )}
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                        <div className="sm:col-span-2">
                          <label htmlFor="buttonroles-alan-10" className={LABEL_CLASS}>Aksiyon Buton Metni</label>
                          <input id="buttonroles-alan-10"
                            type="text"
                            value={panelForm.buttonLabel || ''}
                            onChange={(e) => updateForm('buttonLabel', e.target.value)}
                            className={INPUT_CLASS}
                            placeholder="🏆 50. Seviye Rolünü Ayarla"
                          />
                        </div>

                        <div>
                          <label htmlFor="buttonroles-alan-11" className={LABEL_CLASS}>Buton Emojisi</label>
                          <input id="buttonroles-alan-11"
                            type="text"
                            value={panelForm.buttonEmoji || ''}
                            onChange={(e) => updateForm('buttonEmoji', e.target.value)}
                            className={INPUT_CLASS}
                            placeholder="🏆"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <div>
                          <label htmlFor="buttonroles-alan-12" className={LABEL_CLASS}>Açılacak Modal Form Başlığı</label>
                          <input id="buttonroles-alan-12"
                            type="text"
                            value={panelForm.modalTitle || ''}
                            onChange={(e) => updateForm('modalTitle', e.target.value)}
                            className={INPUT_CLASS}
                            placeholder="Seviye 50 Özel Rol Ayarları"
                          />
                        </div>

                        <div>
                          <label htmlFor="buttonroles-alan-13" className={LABEL_CLASS}>Buton Rengi</label>
                          <select id="buttonroles-alan-13"
                            value={panelForm.buttonStyle || 'SUCCESS'}
                            onChange={(e) => updateForm('buttonStyle', e.target.value)}
                            className={INPUT_CLASS}
                          >
                            <option value="SUCCESS">Yeşil (Success)</option>
                            <option value="PRIMARY">Mavi (Primary)</option>
                            <option value="SECONDARY">Gri (Secondary)</option>
                            <option value="DANGER">Kırmızı (Danger)</option>
                          </select>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <div>
                          <label htmlFor="buttonroles-alan-14" className={LABEL_CLASS}>
                            Gerekli Rol <span className="text-zinc-500 font-normal">(Kimler Kullanabilir?)</span>
                          </label>
                          <select id="buttonroles-alan-14"
                            value={panelForm.requiredRoleId || ''}
                            onChange={(e) => updateForm('requiredRoleId', e.target.value)}
                            className={INPUT_CLASS}
                          >
                            <option value="">Herkes kullanabilir (Rol sınırı yok)</option>
                            {roles.map((r) => (
                              <option key={r.id} value={r.id}>
                                @{r.name}
                              </option>
                            ))}
                          </select>
                          <p className="text-[12px] text-zinc-500 mt-1">
                            Örn: 50. Seviye veya Sunucu Takviyecisi (Booster).
                          </p>
                        </div>

                        <div>
                          <label htmlFor="buttonroles-alan-15" className={LABEL_CLASS}>
                            Pozisyon Referans Rolü <span className="text-zinc-500 font-normal">(Taban)</span>
                          </label>
                          <select id="buttonroles-alan-15"
                            value={panelForm.baseRoleId || ''}
                            onChange={(e) => updateForm('baseRoleId', e.target.value)}
                            className={INPUT_CLASS}
                          >
                            <option value="">Botun en yüksek rolünün hemen altına</option>
                            {roles.map((r) => (
                              <option key={r.id} value={r.id}>
                                @{r.name} (Bu rolün hemen üstüne)
                              </option>
                            ))}
                          </select>
                          <p className="text-[12px] text-zinc-500 mt-1">
                            Yeni roller bu rolün hemen üst sırasına yerleştirilir.
                          </p>
                        </div>
                      </div>

                      <div className="border-t border-white/[0.06]" />

                      <div
                        onClick={() => updateForm('allowGradient', panelForm.allowGradient === false)}
                        className="p-3.5 rounded-xl bg-[#161618] border border-white/[0.08] hover:border-white/[0.14] flex items-center justify-between gap-4 transition-colors cursor-pointer select-none"
                      >
                        <div>
                          <div className="text-xs font-medium text-zinc-100">Gradyan Rol Desteği</div>
                          <p className="text-[12px] text-zinc-500 mt-0.5">
                            Sunucuda 3 takviyeli Gradyan Rol özelliği aktifse çift renkli geçiş uygulanır
                          </p>
                        </div>
                        <ToggleSwitch label="Gradyan Rol Desteği"
                          enabled={panelForm.allowGradient !== false}
                          onClick={(e) => {
                            e.stopPropagation();
                            updateForm('allowGradient', panelForm.allowGradient === false);
                          }}
                        />
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* RIGHT COLUMN: Sticky Live Preview (5 Cols, compact height) */}
          <div className="lg:col-span-5 lg:sticky lg:top-5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-semibold uppercase tracking-wider text-zinc-500">
                CANLI ÖNİZLEME
              </span>
              <span className="inline-flex items-center gap-1 text-[12px] font-mono text-zinc-400 bg-[#111113] border border-white/[0.08] px-2 py-0.5 rounded-md">
                <Hash className="w-3 h-3 text-zinc-500" />
                {selectedChannel ? selectedChannel.name : 'rol-al'}
              </span>
            </div>

            <div className="rounded-2xl bg-[#111113] border border-white/[0.08] p-4 space-y-3">
              {panelForm.mode === 'MODAL' && (
                <div className="grid grid-cols-2 gap-1 bg-[#161618] p-1 rounded-xl border border-white/[0.06] text-xs font-medium">
                  {[
                    { id: 'message', label: 'Mesaj Kartı' },
                    { id: 'modal', label: 'Modal Formu' },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setSimTab(tab.id)}
                      className={`py-1.5 px-2 rounded-lg transition-colors ${
                        simTab === tab.id
                          ? 'bg-[#242429] text-white border border-white/[0.08]'
                          : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              )}

              {/* Discord Chat / Modal Area */}
              <div className="p-3.5 rounded-xl bg-[#161618] border border-white/[0.06] space-y-3">
                {simTab === 'message' || panelForm.mode === 'TOGGLE' ? (
                  <>
                    {/* Bot Header */}
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-full bg-[#242429] border border-white/[0.08] flex items-center justify-center text-white font-semibold text-xs">
                        M
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-semibold text-white">Midnight Bot</span>
                        <span className="px-1.5 py-0.5 rounded bg-[#5865F2] text-white text-[10px] font-bold uppercase tracking-wider">
                          BOT
                        </span>
                        <span className="text-[11px] text-zinc-500 ml-1">Bugün 17:26</span>
                      </div>
                    </div>

                    {/* Message Card */}
                    {(() => {
                      const isContainer = panelForm.messageType === 'CONTAINER';
                      return (
                        <div
                          className={`rounded-xl bg-[#1c1d22] border border-white/[0.08] p-3.5 space-y-2.5 relative overflow-hidden ${
                            !isContainer ? 'border-l-4' : ''
                          }`}
                          style={
                            !isContainer
                              ? { borderLeftColor: panelForm.accentColor || '#E67E22' }
                              : undefined
                          }
                        >
                          {isContainer && (
                            <>
                              <div
                                className="absolute top-0 left-0 right-0 h-1"
                                style={{ backgroundColor: panelForm.accentColor || '#E67E22' }}
                              />
                              <div className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold tracking-wider bg-white/[0.05] text-zinc-400 border border-white/[0.08] uppercase">
                                COMPONENTS V2 • CONTAINER
                              </div>
                            </>
                          )}

                          <div className="text-xs font-semibold text-white">
                            {panelForm.title || 'Rol Paneli'}
                          </div>
                          <div className="text-xs text-zinc-300 leading-relaxed whitespace-pre-wrap break-words">
                            {panelForm.description || 'Aşağıdaki butonlara tıklayarak rol alabilirsiniz.'}
                          </div>

                          {panelForm.mode === 'TOGGLE' ? (
                            <div className="flex flex-wrap gap-1.5 pt-1">
                              {panelForm.buttons?.map((btn, idx) => (
                                <button
                                  key={btn.id || idx}
                                  type="button"
                                  className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 text-white transition-colors ${getDiscordButtonClass(
                                    btn.style
                                  )}`}
                                >
                                  {btn.emoji && <span className="leading-none">{btn.emoji}</span>}
                                  <span>{btn.label || 'Rol'}</span>
                                </button>
                              ))}
                            </div>
                          ) : (
                            <div className="pt-1 space-y-1">
                              <button
                                type="button"
                                onClick={() => setSimTab('modal')}
                                className={`px-3.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 text-white transition-colors ${getDiscordButtonClass(
                                  panelForm.buttonStyle || 'SUCCESS'
                                )}`}
                              >
                                {panelForm.buttonEmoji && (
                                  <span className="leading-none">{panelForm.buttonEmoji}</span>
                                )}
                                <span>{panelForm.buttonLabel || '🏆 50. Seviye Rolünü Ayarla'}</span>
                              </button>
                              <span className="text-[11px] text-zinc-500 block">
                                (Form penceresini görmek için butona tıklayın)
                              </span>
                            </div>
                          )}
                        </div>
                      );
                    })()}
                  </>
                ) : (
                  /* MODAL POPUP SIMULATOR */
                  <div className="bg-[#1c1d22] border border-white/[0.08] rounded-xl p-4 space-y-3.5 animate-fadeIn">
                    <div className="flex items-center justify-between pb-2.5 border-b border-white/[0.06]">
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="w-6 h-6 rounded-full bg-[#242429] border border-white/[0.08] flex items-center justify-center text-white text-[11px] font-semibold shrink-0">
                          M
                        </div>
                        <span className="text-xs font-semibold text-white truncate">
                          {panelForm.modalTitle || 'Seviye 50 Özel Rol Ayarları'}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSimTab('message')}
                        className="text-zinc-400 hover:text-white p-1 rounded transition-colors"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="p-2.5 bg-amber-500/10 border border-amber-500/20 rounded-lg text-[12px] text-amber-300 leading-relaxed">
                      Bu form Midnight Bot uygulamasına gönderilecek. Hassas bilgilerinizi paylaşmadığınızdan emin olun.
                    </div>

                    <div className="space-y-3">
                      <div>
                        <label htmlFor="buttonroles-alan-16" className="block text-[12px] font-medium text-zinc-300 mb-1">
                          Rol İsmi <span className="text-rose-400">*</span>
                        </label>
                        <input id="buttonroles-alan-16"
                          type="text"
                          value={modalSimName}
                          onChange={(e) => setModalSimName(e.target.value)}
                          className="w-full bg-[#111113] border border-white/[0.08] rounded-lg px-3 py-1.5 text-xs text-white outline-none focus:border-zinc-500"
                        />
                      </div>

                      <ColorPickerField
                        label="1. Renk (Hex Kodu)"
                        value={modalSimColor1}
                        defaultHex="#FF8C00"
                        onChange={setModalSimColor1}
                        inputBg="bg-[#111113]"
                      />

                      <ColorPickerField
                        label="2. Renk (Opsiyonel)"
                        value={modalSimColor2}
                        defaultHex="#9B59B6"
                        onChange={setModalSimColor2}
                        inputBg="bg-[#111113]"
                      />

                      <div className="p-2.5 bg-[#111113] rounded-lg border border-white/[0.06] text-center space-y-1">
                        <span className="text-[11px] text-zinc-500 uppercase font-semibold tracking-wider block">
                          Oluşacak Rol Görünümü
                        </span>
                        <span
                          className="font-bold text-sm inline-block"
                          style={{
                            background: modalSimColor2
                              ? `linear-gradient(90deg, ${modalSimColor1}, ${modalSimColor2})`
                              : modalSimColor1,
                            WebkitBackgroundClip: 'text',
                            WebkitTextFillColor: 'transparent',
                          }}
                        >
                          @{modalSimName || 'Özel Rol'}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/[0.06]">
                      <button
                        type="button"
                        onClick={() => setSimTab('message')}
                        className="px-3 py-1.5 text-xs text-zinc-400 hover:text-white transition-colors"
                      >
                        İptal
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          toast(
                            `Canlı Simülatör:\nRol İsmi: ${modalSimName}\nRenkler: ${modalSimColor1} ${
                              modalSimColor2 ? '/ ' + modalSimColor2 : ''
                            }`,
                            'success'
                          );
                          setSimTab('message');
                        }}
                        className="px-3.5 py-1.5 bg-[#5865f2] hover:bg-[#4752c4] text-white text-xs font-medium rounded-lg transition-colors"
                      >
                        Gönder
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Footer Status Strip */}
              <div className="pt-2.5 border-t border-white/[0.06] text-[12px] text-zinc-400 flex items-center justify-between flex-wrap gap-2">
                <span>
                  Mod:{' '}
                  <strong className="text-zinc-200 font-medium">
                    {panelForm.mode === 'MODAL' ? 'Özel Rol Modal' : `Buton Rol (${panelForm.buttons?.length || 0})`}
                  </strong>
                </span>
                <div className="flex items-center gap-2.5">
                  <span className="font-mono text-[11px] text-zinc-400 bg-[#161618] px-2 py-0.5 rounded border border-white/[0.06]">
                    {panelForm.messageType === 'CONTAINER' ? 'Components V2' : 'Embed'}
                  </span>
                  <span
                    className={`font-medium flex items-center gap-1.5 ${
                      panelForm.messageId ? 'text-emerald-400' : 'text-zinc-500'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        panelForm.messageId ? 'bg-emerald-400' : 'bg-zinc-600'
                      }`}
                    />
                    {panelForm.messageId ? 'Yayında' : 'Taslak'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
