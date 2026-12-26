'use client';

import React, { useEffect, useState } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, RefreshCw, Save } from 'lucide-react';

/**
 * Ekranın altında sabit duran kaydet çubuğu. Kaydedilmemiş değişiklik veya
 * gösterilecek bir sonuç yokken görünmez.
 */
export default function SaveBar({ dirty, saving, onSave, onReset, status, saveLabel = 'Kaydet', dirtyText = 'Kaydedilmemiş değişiklikler var' }) {
  const [visible, setVisible] = useState(null);

  useEffect(() => {
    setVisible(status || null);
    if (!status) return undefined;
    const timer = setTimeout(() => setVisible(null), status.type === 'success' ? 4000 : 8000);
    return () => clearTimeout(timer);
  }, [status]);

  // Kayıttan sonra yeni bir değişiklik yapılırsa eski "kaydedildi" mesajı yanıltıcı olur.
  useEffect(() => {
    if (dirty) setVisible((v) => (v?.type === 'success' ? null : v));
  }, [dirty]);

  const text = visible?.text || visible?.message;
  const open = dirty || saving || Boolean(text);

  let Icon = null;
  let tone = 'text-zinc-200';
  if (text && visible.type === 'success') {
    Icon = CheckCircle2;
    tone = 'text-emerald-300';
  } else if (text && visible.type === 'warning') {
    Icon = AlertTriangle;
    tone = 'text-amber-300';
  } else if (text) {
    Icon = AlertCircle;
    tone = 'text-rose-300';
  }

  return (
    <div
      className="fixed z-30 bottom-4 left-4 right-4 lg:left-[272px] flex justify-center pointer-events-none"
      style={{ marginTop: 0 }}
    >
      <div aria-live="polite" className="w-full max-w-2xl">
        {open && (
          <div className="pointer-events-auto flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5 px-4 py-3 rounded-2xl bg-[#18181b] border border-white/[0.14] shadow-2xl animate-fadeIn">
            <span className={`flex items-center gap-2 text-xs font-medium min-w-0 ${tone}`}>
              {Icon ? (
                <Icon className="w-4 h-4 shrink-0" />
              ) : (
                <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0" />
              )}
              <span>{text || (saving ? 'Kaydediliyor...' : dirtyText)}</span>
            </span>

            {(dirty || saving) && (
              <div className="flex items-center gap-2 ml-auto">
                {onReset && (
                  <button
                    type="button"
                    onClick={onReset}
                    disabled={saving}
                    className="px-3.5 py-2 rounded-xl text-xs font-medium text-zinc-300 hover:text-white hover:bg-white/[0.06] transition-colors disabled:opacity-50"
                  >
                    Geri al
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onSave()}
                  disabled={saving}
                  className="px-4 py-2 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold flex items-center gap-2 transition-colors disabled:opacity-50"
                >
                  {saving ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                  <span>{saving ? 'Kaydediliyor...' : saveLabel}</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
