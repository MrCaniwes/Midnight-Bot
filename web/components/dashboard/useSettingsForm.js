'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { usePanel } from './PanelProvider';

/** Anahtar sırasından ve null/''/undefined farkından etkilenmeyen karşılaştırma metni. */
export function canonical(value) {
  return JSON.stringify(value, (_key, v) => {
    if (v === null || v === '') return undefined;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      return Object.fromEntries(Object.keys(v).sort().map((k) => [k, v[k]]));
    }
    return v;
  });
}

/** Kaydedilmemiş değişiklik varken sekme kapatmayı ve panel içi bağlantıları sorar. */
export function useUnsavedGuard(dirty) {
  const router = useRouter();
  const { confirm } = usePanel();

  useEffect(() => {
    if (!dirty) return undefined;

    const onBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    const onClick = async (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const link = e.target.closest?.('a[href]');
      if (!link || (link.target && link.target !== '_self') || link.hasAttribute('download')) return;
      const url = new URL(link.href, window.location.href);
      if (url.origin !== window.location.origin || url.pathname === window.location.pathname) return;

      e.preventDefault();
      e.stopPropagation();
      const leave = await confirm({
        title: 'Kaydedilmemiş değişiklikler var',
        text: 'Bu sayfadan ayrılırsanız yaptığınız değişiklikler kaybolur.',
        confirmLabel: 'Kaydetmeden ayrıl',
        danger: true,
      });
      if (leave) router.push(url.pathname + url.search + url.hash);
    };

    window.addEventListener('beforeunload', onBeforeUnload);
    window.addEventListener('click', onClick, true);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      window.removeEventListener('click', onClick, true);
    };
  }, [dirty, confirm, router]);
}

/**
 * Ayar formunun son kaydedilen hâlini tutar.
 * - markSaved(value): value kaydedildi. Değer verilmezse, bir sonraki çizimdeki
 *   (sunucudan dönen) değer kaydedilmiş sayılır.
 * - rebase(server): sunucudaki yeni değerleri alır, kullanıcının kaydetmediği
 *   değişiklikleri korur.
 */
export function useSettingsForm(value, setValue, ready) {
  const [baseline, setBaseline] = useState(null);
  const [syncTick, setSyncTick] = useState(0);
  const latest = useRef(value);
  latest.current = value;

  useEffect(() => {
    if (ready) setBaseline(latest.current);
  }, [ready, syncTick]);

  const dirty = useMemo(
    () => Boolean(ready && baseline && canonical(value) !== canonical(baseline)),
    [ready, baseline, value]
  );

  const markSaved = useCallback((saved) => {
    if (saved) setBaseline(saved);
    else setSyncTick((n) => n + 1);
  }, []);

  const reset = useCallback(() => {
    if (baseline) setValue(baseline);
  }, [baseline, setValue]);

  const rebase = useCallback(
    (server) => {
      const base = baseline || latest.current;
      const edits = {};
      for (const key of Object.keys(latest.current)) {
        if (canonical({ v: latest.current[key] }) !== canonical({ v: base[key] })) {
          edits[key] = latest.current[key];
        }
      }
      const next = { ...base, ...server };
      setBaseline(next);
      setValue({ ...next, ...edits });
    },
    [baseline, setValue]
  );

  useUnsavedGuard(dirty);

  return { dirty, markSaved, reset, rebase };
}
