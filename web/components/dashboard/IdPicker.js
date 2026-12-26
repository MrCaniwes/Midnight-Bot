'use client';

import React, { useId, useState } from 'react';
import { Check, Search, X } from 'lucide-react';

/**
 * Rol/kanal çoklu seçici. Değer, botun beklediği virgüllü ID metnidir.
 * Listede bulunmayan (silinmiş ya da farklı türde) ID'ler korunur.
 */
export default function IdPicker({ label, hint, options, value, onChange, prefix = '#', emptyText = 'Hiçbiri seçilmedi' }) {
  const id = useId();
  const [query, setQuery] = useState('');
  const selected = String(value || '').split(',').map((s) => s.trim()).filter(Boolean);
  const byId = new Map(options.map((o) => [o.id, o]));
  const q = query.trim().toLocaleLowerCase('tr');
  const visible = q ? options.filter((o) => o.name.toLocaleLowerCase('tr').includes(q)) : options;

  const toggle = (optionId) => {
    const next = selected.includes(optionId)
      ? selected.filter((s) => s !== optionId)
      : [...selected, optionId];
    onChange(next.join(','));
  };

  return (
    <div role="group" aria-labelledby={`${id}-label`}>
      <span id={`${id}-label`} className="block text-xs font-medium text-zinc-300 mb-1.5">
        {label}
      </span>

      <div className="rounded-xl bg-[#161618] border border-white/[0.08] overflow-hidden">
        <div className="flex flex-wrap gap-1.5 p-2 min-h-[42px] items-center">
          {selected.length === 0 && <span className="px-1 text-xs text-zinc-500">{emptyText}</span>}
          {selected.map((s) => {
            const option = byId.get(s);
            const name = option ? `${prefix}${option.name}` : `Bilinmeyen (${s})`;
            return (
              <span
                key={s}
                className="inline-flex items-center gap-1 pl-2.5 pr-1 py-0.5 rounded-lg bg-[#1f1f23] border border-white/[0.08] text-xs text-zinc-200 max-w-full"
              >
                <span className="truncate">{name}</span>
                <button
                  type="button"
                  onClick={() => toggle(s)}
                  aria-label={`${name} seçimini kaldır`}
                  className="p-1 rounded text-zinc-400 hover:text-white"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            );
          })}
        </div>

        <div className="border-t border-white/[0.06]">
          {options.length > 6 && (
            <div className="relative border-b border-white/[0.06]">
              <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label={`${label} içinde ara`}
                placeholder="Ara..."
                className="w-full pl-8 pr-3 py-2 bg-transparent text-xs text-zinc-100 placeholder-zinc-500 outline-none"
              />
            </div>
          )}
          <div className="max-h-40 overflow-y-auto p-1">
            {visible.length === 0 && (
              <p className="px-2.5 py-2 text-xs text-zinc-500">
                {options.length === 0 ? 'Liste alınamadı.' : 'Eşleşme yok.'}
              </p>
            )}
            {visible.map((o) => {
              const checked = selected.includes(o.id);
              return (
                <button
                  key={o.id}
                  type="button"
                  role="checkbox"
                  aria-checked={checked}
                  onClick={() => toggle(o.id)}
                  className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-left text-xs text-zinc-300 hover:bg-white/[0.05] hover:text-white"
                >
                  <span className="truncate">
                    {prefix}
                    {o.name}
                  </span>
                  {checked && <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>
      </div>
      {hint && <p className="text-[12px] text-zinc-500 mt-1">{hint}</p>}
    </div>
  );
}
