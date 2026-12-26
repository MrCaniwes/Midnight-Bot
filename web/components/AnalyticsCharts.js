'use client';

import React, { useState, useEffect } from 'react';
import { Activity, MessageSquare, Volume2, UserPlus, UserMinus, TrendingUp } from 'lucide-react';

const RANGES = [
  { days: 7, label: '7 Gün' },
  { days: 14, label: '14 Gün' },
  { days: 30, label: '30 Gün' },
];

function AreaChart({ series, dataKey, color, unitLabel, gradientId }) {
  const [hoverIdx, setHoverIdx] = useState(null);

  const width = 560;
  const height = 165;
  const padX = 14;
  const padTop = 18;
  const padBottom = 26;
  const chartW = width - padX * 2;
  const chartH = height - padTop - padBottom;

  const values = series.map((s) => Number(s[dataKey]) || 0);
  const maxVal = Math.max(1, ...values);

  const points = series.map((s, idx) => {
    const x =
      series.length <= 1
        ? padX + chartW / 2
        : padX + (idx / (series.length - 1)) * chartW;
    const y = padTop + chartH - ((Number(s[dataKey]) || 0) / maxVal) * chartH;
    return { x, y, item: s, val: Number(s[dataKey]) || 0 };
  });

  const linePath = points
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');
  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(padTop + chartH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padTop + chartH).toFixed(1)} Z`
      : '';

  const hovered = hoverIdx !== null ? points[hoverIdx] : null;
  const labelStep = series.length > 14 ? 5 : series.length > 7 ? 2 : 1;

  return (
    <div className="relative">
      <div className="flex items-center justify-between text-[12px] text-zinc-400 mb-2 min-h-[18px]">
        {hovered ? (
          <div className="flex items-center gap-2">
            <span className="font-mono text-zinc-300">{hovered.item.date}</span>
            <span className="font-semibold text-white">
              {hovered.val.toLocaleString('tr-TR')} {unitLabel}
            </span>
          </div>
        ) : (
          <span className="text-zinc-500">Detay için grafik üzerinde gezinin</span>
        )}
        <span className="font-mono text-[11px] text-zinc-500">
          Zirve: {maxVal.toLocaleString('tr-TR')}
        </span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-40 overflow-visible select-none"
        onMouseLeave={() => setHoverIdx(null)}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.28" />
            <stop offset="100%" stopColor={color} stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {/* Horizontal grid lines */}
        {[0, 0.5, 1].map((ratio, i) => {
          const y = padTop + chartH * ratio;
          return (
            <line
              key={i}
              x1={padX}
              y1={y}
              x2={width - padX}
              y2={y}
              stroke="rgba(255,255,255,0.06)"
              strokeDasharray="3 3"
            />
          );
        })}

        {areaPath && <path d={areaPath} fill={`url(#${gradientId})`} />}
        {linePath && (
          <path
            d={linePath}
            fill="none"
            stroke={color}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {/* Hover vertical crosshair */}
        {hovered && (
          <line
            x1={hovered.x}
            y1={padTop}
            x2={hovered.x}
            y2={padTop + chartH}
            stroke="rgba(255,255,255,0.2)"
            strokeWidth="1"
          />
        )}

        {/* Points + hit targets + X labels */}
        {points.map((pt, idx) => {
          const isHovered = hoverIdx === idx;
          const showLabel = idx % labelStep === 0 || idx === points.length - 1;
          const slotW = series.length > 1 ? chartW / (series.length - 1) : chartW;

          return (
            <g key={pt.item.date}>
              <rect
                x={pt.x - slotW / 2}
                y={0}
                width={slotW}
                height={height}
                fill="transparent"
                onMouseEnter={() => setHoverIdx(idx)}
              />
              <circle
                cx={pt.x}
                cy={pt.y}
                r={isHovered ? 4.5 : 2.2}
                fill={isHovered ? '#ffffff' : color}
                stroke={isHovered ? color : 'none'}
                strokeWidth={isHovered ? 2 : 0}
              />
              {showLabel && (
                <text
                  x={pt.x}
                  y={height - 6}
                  textAnchor="middle"
                  fill={isHovered ? '#e4e4e7' : '#71717a'}
                  fontSize="10"
                  fontFamily="monospace"
                >
                  {pt.item.label}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function GrowthBarChart({ series }) {
  const [hoverIdx, setHoverIdx] = useState(null);
  const maxVal = Math.max(
    1,
    ...series.map((s) => Math.max(Number(s.joins) || 0, Number(s.leaves) || 0))
  );
  const hovered = hoverIdx !== null ? series[hoverIdx] : null;
  const labelStep = series.length > 14 ? 5 : series.length > 7 ? 2 : 1;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-[12px] text-zinc-400 min-h-[18px]">
        {hovered ? (
          <div className="flex items-center gap-3">
            <span className="font-mono text-zinc-300">{hovered.date}</span>
            <span className="text-emerald-400 font-semibold">+{hovered.joins} Katılan</span>
            <span className="text-rose-400 font-semibold">-{hovered.leaves} Ayrılan</span>
          </div>
        ) : (
          <span className="text-zinc-500">Günlük katılan (yeşil) ve ayrılan (kırmızı) üyeler</span>
        )}
        <span className="font-mono text-[11px] text-zinc-500">Zirve: {maxVal}</span>
      </div>

      <div
        className="h-40 flex items-end gap-1 pt-3 pb-5 border-b border-white/[0.06] relative"
        onMouseLeave={() => setHoverIdx(null)}
      >
        {series.map((item, idx) => {
          const jH = Math.max(item.joins > 0 ? 6 : 2, Math.round(((item.joins || 0) / maxVal) * 100));
          const lH = Math.max(item.leaves > 0 ? 6 : 2, Math.round(((item.leaves || 0) / maxVal) * 100));
          const isHovered = hoverIdx === idx;
          const showLabel = idx % labelStep === 0 || idx === series.length - 1;

          return (
            <div
              key={item.date}
              onMouseEnter={() => setHoverIdx(idx)}
              className={`flex-1 h-full flex flex-col items-center justify-end relative rounded-t transition-colors ${
                isHovered ? 'bg-white/[0.04]' : ''
              }`}
            >
              <div className="w-full h-full flex items-end justify-center gap-0.5 px-0.5">
                <div
                  className="w-1/2 max-w-[10px] rounded-t bg-emerald-500/80 transition-all"
                  style={{ height: `${jH}%` }}
                />
                <div
                  className="w-1/2 max-w-[10px] rounded-t bg-rose-500/75 transition-all"
                  style={{ height: `${lH}%` }}
                />
              </div>
              {showLabel && (
                <span
                  className={`absolute -bottom-5 text-[10px] font-mono ${
                    isHovered ? 'text-zinc-200' : 'text-zinc-500'
                  }`}
                >
                  {item.label}
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function AnalyticsCharts({ guildId }) {
  const [days, setDays] = useState(14);
  const [activityTab, setActivityTab] = useState('messages'); // 'messages' | 'voiceMinutes'
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!guildId) return;
    let active = true;
    setLoading(true);
    fetch(`/api/guilds/${guildId}/analytics?days=${days}`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((json) => {
        if (active && json?.series) {
          setData(json);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [guildId, days]);

  const series = data?.series || [];
  const totals = data?.totals || { messages: 0, voiceMinutes: 0, joins: 0, leaves: 0, netGrowth: 0 };

  return (
    <div className="space-y-2">
      <div className="h-6 px-1 flex flex-wrap items-center justify-between gap-2">
        <span className="text-[12px] font-semibold uppercase tracking-wider text-zinc-500 flex items-center gap-1.5">
          <Activity className="w-3.5 h-3.5" />
          <span>Aktivite & Büyüme Analitiği</span>
        </span>
        <div className="flex items-center gap-1 bg-[#111113] border border-white/[0.08] rounded-lg p-0.5">
          {RANGES.map((r) => (
            <button
              key={r.days}
              type="button"
              onClick={() => setDays(r.days)}
              className={`px-2.5 py-0.5 rounded-md text-[12px] font-medium transition-colors cursor-pointer ${
                days === r.days
                  ? 'bg-white text-zinc-950 font-semibold'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-[#111113] border border-white/[0.08] rounded-2xl p-5 space-y-5">
        {/* KPI Özet Şeridi */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3 rounded-xl bg-[#161618] border border-white/[0.06]">
            <div className="text-[12px] text-zinc-500 flex items-center gap-1.5">
              <MessageSquare className="w-3.5 h-3.5 text-zinc-400" />
              <span>Dönem Mesajı</span>
            </div>
            <div className="text-lg font-bold text-white tabular-nums mt-1">
              {totals.messages.toLocaleString('tr-TR')}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-[#161618] border border-white/[0.06]">
            <div className="text-[12px] text-zinc-500 flex items-center gap-1.5">
              <Volume2 className="w-3.5 h-3.5 text-zinc-400" />
              <span>Dönem Ses Süresi</span>
            </div>
            <div className="text-lg font-bold text-white tabular-nums mt-1">
              {totals.voiceMinutes.toLocaleString('tr-TR')} <span className="text-xs font-normal text-zinc-400">dk</span>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-[#161618] border border-white/[0.06]">
            <div className="text-[12px] text-zinc-500 flex items-center gap-1.5">
              <UserPlus className="w-3.5 h-3.5 text-emerald-400" />
              <span>Katılan / Ayrılan</span>
            </div>
            <div className="text-lg font-bold tabular-nums mt-1 flex items-center gap-2">
              <span className="text-emerald-400">+{totals.joins}</span>
              <span className="text-zinc-600 text-sm">/</span>
              <span className="text-rose-400">-{totals.leaves}</span>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-[#161618] border border-white/[0.06]">
            <div className="text-[12px] text-zinc-500 flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5 text-zinc-400" />
              <span>Net Büyüme</span>
            </div>
            <div
              className={`text-lg font-bold tabular-nums mt-1 ${
                totals.netGrowth > 0
                  ? 'text-emerald-400'
                  : totals.netGrowth < 0
                  ? 'text-rose-400'
                  : 'text-zinc-300'
              }`}
            >
              {totals.netGrowth > 0 ? `+${totals.netGrowth}` : totals.netGrowth}
            </div>
          </div>
        </div>

        {/* 2 Grafik Yan Yana */}
        {loading ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="h-52 rounded-xl bg-[#161618] border border-white/[0.06] animate-pulse" />
            <div className="h-52 rounded-xl bg-[#161618] border border-white/[0.06] animate-pulse" />
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Sol: Sohbet & Ses Grafiği */}
            <div className="p-4 rounded-xl bg-[#161618] border border-white/[0.06] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-semibold text-white">Günlük Aktivite</div>
                <div className="flex items-center gap-1 bg-[#111113] border border-white/[0.08] rounded-lg p-0.5">
                  <button
                    type="button"
                    onClick={() => setActivityTab('messages')}
                    className={`px-2 py-0.5 rounded text-[11px] font-medium cursor-pointer transition-colors ${
                      activityTab === 'messages'
                        ? 'bg-white text-zinc-950 font-semibold'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    Mesajlar
                  </button>
                  <button
                    type="button"
                    onClick={() => setActivityTab('voiceMinutes')}
                    className={`px-2 py-0.5 rounded text-[11px] font-medium cursor-pointer transition-colors ${
                      activityTab === 'voiceMinutes'
                        ? 'bg-white text-zinc-950 font-semibold'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    Ses (dk)
                  </button>
                </div>
              </div>

              <AreaChart
                series={series}
                dataKey={activityTab}
                color={activityTab === 'messages' ? '#10B981' : '#818CF8'}
                unitLabel={activityTab === 'messages' ? 'mesaj' : 'dakika'}
                gradientId={activityTab === 'messages' ? 'gradMessages' : 'gradVoice'}
              />
            </div>

            {/* Sağ: Üye Büyüme Grafiği */}
            <div className="p-4 rounded-xl bg-[#161618] border border-white/[0.06] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-semibold text-white">Üye Giriş & Çıkış</div>
                <div className="flex items-center gap-2 text-[11px] text-zinc-400">
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-emerald-400" /> Katılan
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-rose-400" /> Ayrılan
                  </span>
                </div>
              </div>

              <GrowthBarChart series={series} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
