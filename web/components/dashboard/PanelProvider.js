'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { usePathname } from 'next/navigation';
import { AlertCircle, AlertTriangle, CheckCircle2, RefreshCw, X } from 'lucide-react';

const PanelContext = createContext(null);

const TOAST_STYLES = {
  success: { icon: CheckCircle2, className: 'text-emerald-400' },
  warning: { icon: AlertTriangle, className: 'text-amber-400' },
  error: { icon: AlertCircle, className: 'text-rose-400' },
};

function ConfirmDialog({ request, onClose }) {
  const ref = useRef(null);

  useEffect(() => {
    if (request && ref.current && !ref.current.open) ref.current.showModal();
  }, [request]);

  if (!request) return null;

  // Yerel <dialog>: odağı içeride tutar, Esc ile kapanır, odağı eski yerine döndürür.
  return (
    <dialog
      ref={ref}
      aria-labelledby="panel-confirm-title"
      aria-describedby={request.text ? 'panel-confirm-text' : undefined}
      onClose={() => onClose(ref.current?.returnValue === 'ok')}
      onClick={(e) => {
        if (e.target === ref.current) ref.current.close();
      }}
      className="panel-dialog w-[calc(100vw-2rem)] max-w-sm rounded-2xl bg-[#111113] border border-white/[0.12] p-0 text-zinc-100 shadow-2xl"
    >
      <div className="p-5 space-y-4">
        <div className="space-y-1.5">
          <h2 id="panel-confirm-title" className="text-sm font-semibold text-white">
            {request.title}
          </h2>
          {request.text && (
            <p id="panel-confirm-text" className="text-xs text-zinc-400 leading-relaxed whitespace-pre-line">
              {request.text}
            </p>
          )}
        </div>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            autoFocus
            onClick={() => ref.current.close()}
            className="px-4 py-2 rounded-xl bg-[#1f1f23] hover:bg-[#2a2a2f] border border-white/[0.08] text-xs font-medium text-zinc-200 transition-colors"
          >
            Vazgeç
          </button>
          <button
            type="button"
            onClick={() => ref.current.close('ok')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors ${
              request.danger
                ? 'bg-rose-600 hover:bg-rose-500 text-white'
                : 'bg-white hover:bg-zinc-200 text-zinc-950'
            }`}
          >
            {request.confirmLabel || 'Onayla'}
          </button>
        </div>
      </div>
    </dialog>
  );
}

export function PanelProvider({ moduleStatuses, refreshModuleStatuses, children }) {
  const pathname = usePathname();
  const [toasts, setToasts] = useState([]);
  const [request, setRequest] = useState(null);
  const resolver = useRef(null);
  const nextId = useRef(0);

  const dismiss = useCallback((id) => {
    setToasts((list) => list.filter((t) => t.id !== id));
  }, []);

  const toast = useCallback(
    (text, type = 'error') => {
      const id = ++nextId.current;
      setToasts((list) => [...list.slice(-2), { id, text, type }]);
      setTimeout(() => dismiss(id), type === 'success' ? 4000 : 7000);
    },
    [dismiss]
  );

  const confirm = useCallback(
    (options) =>
      new Promise((resolve) => {
        resolver.current?.(false);
        resolver.current = resolve;
        setRequest(typeof options === 'string' ? { title: options } : options);
      }),
    []
  );

  const closeConfirm = useCallback((ok) => {
    const resolve = resolver.current;
    resolver.current = null;
    setRequest(null);
    resolve?.(ok);
  }, []);

  const value = useMemo(
    () => ({ toast, confirm, moduleStatuses, refreshModuleStatuses }),
    [toast, confirm, moduleStatuses, refreshModuleStatuses]
  );

  return (
    <PanelContext.Provider value={value}>
      <LoadBoundary key={pathname}>{children}</LoadBoundary>
      <ConfirmDialog request={request} onClose={closeConfirm} />
      <div
        aria-live="polite"
        className="fixed z-[10000] right-4 left-4 sm:left-auto bottom-24 flex flex-col items-end gap-2 pointer-events-none"
      >
        {toasts.map((t) => {
          const { icon: Icon, className } = TOAST_STYLES[t.type] || TOAST_STYLES.error;
          return (
            <div
              key={t.id}
              className="pointer-events-auto w-full sm:w-auto sm:max-w-sm flex items-start gap-2.5 px-4 py-3 rounded-xl bg-[#18181b] border border-white/[0.12] shadow-2xl text-xs text-zinc-100 animate-fadeIn"
            >
              <Icon className={`w-4 h-4 mt-px shrink-0 ${className}`} />
              <span className="flex-1">{t.text}</span>
              <button
                type="button"
                aria-label="Bildirimi kapat"
                onClick={() => dismiss(t.id)}
                className="p-1 -m-1 text-zinc-400 hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </PanelContext.Provider>
  );
}

const LoadContext = createContext(() => {});

/**
 * Sayfa kayıtlı ayarları okuyamadıysa formun yerine hata gösterir; böylece
 * varsayılan değerler gerçek ayarların üzerine yanlışlıkla kaydedilemez.
 */
function LoadBoundary({ children }) {
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const fail = useCallback(
    (message) => setError(message || 'Kayıtlı ayarlar yüklenemedi.'),
    []
  );

  if (error) {
    return (
      <main className="flex-1 p-6 min-h-[60vh] flex items-center justify-center">
        <div role="alert" className="max-w-sm text-center space-y-3">
          <AlertCircle className="w-6 h-6 text-rose-400 mx-auto" />
          <h2 className="text-sm font-semibold text-white">Ayarlar yüklenemedi</h2>
          <p className="text-xs text-zinc-400 leading-relaxed">
            {error} Mevcut ayarlarınızın üzerine yazılmaması için form gösterilmiyor.
          </p>
          <button
            type="button"
            onClick={() => {
              setError(null);
              setAttempt((n) => n + 1);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Tekrar dene
          </button>
        </div>
      </main>
    );
  }

  return (
    <LoadContext.Provider value={fail}>
      <React.Fragment key={attempt}>{children}</React.Fragment>
    </LoadContext.Provider>
  );
}

export function usePanel() {
  const failLoad = useContext(LoadContext);
  return { ...useContext(PanelContext), failLoad };
}
