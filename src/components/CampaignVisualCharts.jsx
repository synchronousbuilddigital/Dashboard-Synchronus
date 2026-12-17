import React, { useState } from 'react';
import { BarChart3, TrendingUp, PieChart, Filter, Smartphone } from 'lucide-react';

function fmtCurrency(val) {
  return `₹${Number(val || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

function fmtNum(val) {
  return Number(val || 0).toLocaleString('en-IN');
}

export default function CampaignVisualCharts({
  title,
  campaigns = [],
  dailyLogs = [],
  funnelRows = [],
  acquisitionRows = [],
  showFunnel = false,
  showAcquisition = false,
  isDark = true
}) {
  const [hoveredCampIdx, setHoveredCampIdx] = useState(null);
  const [hoveredDayIdx, setHoveredDayIdx] = useState(null);
  const [barMetric, setBarMetric] = useState('spend'); // 'spend' | 'clicks' | 'conversions' | 'impressions'

  const cardSurface = isDark ? 'bg-[#1d1c2c] border-white/5' : 'bg-white border-black/5';
  const subSurface = isDark ? 'bg-[#13141c] border-white/10' : 'bg-zinc-50 border-zinc-200';
  const pillActive = isDark ? 'bg-white text-zinc-950 font-bold' : 'bg-[#19181d] text-white font-bold';

  // 1. Campaign Bar Chart data
  const sortedCampaigns = [...campaigns]
    .sort((a, b) => Number(b[barMetric] || 0) - Number(a[barMetric] || 0))
    .slice(0, 10);
  const maxBarVal = Math.max(1, ...sortedCampaigns.map((c) => Number(c[barMetric] || 0)));

  // 2. Daily Trend Chart data (sorted chronologically)
  const sortedDaily = [...dailyLogs].sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const maxDailySpend = Math.max(1, ...sortedDaily.map((d) => Number(d.spend || 0)));
  const maxDailyClicks = Math.max(1, ...sortedDaily.map((d) => Number(d.clicks || 0)));

  // 3. Breakdown by Platform & Objective
  const platformSplit = campaigns.reduce((acc, c) => {
    const k = c.platform || 'Other';
    if (!acc[k]) acc[k] = { spend: 0, clicks: 0, conversions: 0, count: 0 };
    acc[k].spend += Number(c.spend || 0);
    acc[k].clicks += Number(c.clicks || 0);
    acc[k].conversions += Number(c.conversions || 0);
    acc[k].count += 1;
    return acc;
  }, {});
  const totalSpendAll = Math.max(1, Object.values(platformSplit).reduce((s, v) => s + v.spend, 0));

  const objectiveSplit = campaigns.reduce((acc, c) => {
    const k = c.objective || 'Other';
    if (!acc[k]) acc[k] = { spend: 0, conversions: 0, count: 0 };
    acc[k].spend += Number(c.spend || 0);
    acc[k].conversions += Number(c.conversions || 0);
    acc[k].count += 1;
    return acc;
  }, {});

  // SVG polyline helper for Daily Trend
  const buildPolyline = (items, getter, maxVal, width = 620, height = 170, padX = 20, padY = 18) => {
    if (items.length === 0) return '';
    if (items.length === 1) {
      const y = height - padY - (getter(items[0]) / maxVal) * (height - padY * 2);
      return `${padX},${y} ${width - padX},${y}`;
    }
    return items
      .map((item, idx) => {
        const x = padX + (idx / (items.length - 1)) * (width - padX * 2);
        const y = height - padY - (getter(item) / maxVal) * (height - padY * 2);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  };

  const sortedAcq = [...acquisitionRows].sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const maxAcq = Math.max(1, ...sortedAcq.map((a) => Math.max(Number(a.allDevices || 0), Number(a.loginCount || 0))));

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Chart 1: Campaign Comparison Bar Chart */}
        <div className={`lg:col-span-7 p-5 rounded-3xl border shadow-xl ${cardSurface}`}>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-indigo-400" />
              <h3 className="text-sm font-extrabold tracking-tight">{title} — Campaign Comparison</h3>
            </div>
            <div className={`flex items-center p-1 rounded-full border ${subSurface}`}>
              {[
                { id: 'spend', label: 'Spend' },
                { id: 'clicks', label: 'Clicks' },
                { id: 'conversions', label: 'Conv.' },
                { id: 'impressions', label: 'Impr.' }
              ].map((m) => (
                <button
                  key={m.id}
                  onClick={() => setBarMetric(m.id)}
                  className={`px-2.5 py-1 rounded-full text-[11px] transition-all ${
                    barMetric === m.id ? pillActive : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {sortedCampaigns.length === 0 ? (
            <p className="text-xs text-zinc-400 py-10 text-center">No campaigns match this filter yet.</p>
          ) : (
            <div className="space-y-2.5">
              {sortedCampaigns.map((c, idx) => {
                const val = Number(c[barMetric] || 0);
                const pct = Math.max(3, Math.round((val / maxBarVal) * 100));
                const isHovered = hoveredCampIdx === idx;
                const barGradient =
                  c.platform === 'Google'
                    ? 'from-emerald-500 to-teal-400'
                    : c.platform === 'Meta'
                    ? 'from-indigo-500 to-purple-500'
                    : 'from-amber-500 to-rose-500';
                return (
                  <div
                    key={c.id}
                    onMouseEnter={() => setHoveredCampIdx(idx)}
                    onMouseLeave={() => setHoveredCampIdx(null)}
                    className={`p-2 rounded-2xl transition-colors ${
                      isHovered ? (isDark ? 'bg-white/5' : 'bg-zinc-100') : ''
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs mb-1 gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                            c.platform === 'Google'
                              ? 'bg-emerald-500/15 text-emerald-400'
                              : 'bg-indigo-500/15 text-indigo-400'
                          }`}
                        >
                          {c.platform}
                        </span>
                        <span className="font-semibold truncate">{c.campaignName}</span>
                        <span className="text-[10px] text-zinc-500 hidden sm:inline">({c.clientName})</span>
                      </div>
                      <span className="font-mono font-bold shrink-0">
                        {barMetric === 'spend' ? fmtCurrency(val) : fmtNum(val)}
                      </span>
                    </div>
                    <div className={`w-full h-2.5 rounded-full overflow-hidden ${isDark ? 'bg-white/5' : 'bg-zinc-200'}`}>
                      <div
                        className={`h-full rounded-full bg-gradient-to-r ${barGradient} transition-all duration-500`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    {isHovered && (
                      <div className="flex flex-wrap gap-3 mt-1.5 text-[10px] text-zinc-400 font-mono">
                        <span>Spend: {fmtCurrency(c.spend)}</span>
                        <span>Impr: {fmtNum(c.impressions)}</span>
                        <span>Clicks: {fmtNum(c.clicks)}</span>
                        <span>CTR: {c.ctr}%</span>
                        <span>Conv: {fmtNum(c.conversions)}</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Chart 2: Breakdown by Platform & Objective */}
        <div className={`lg:col-span-5 p-5 rounded-3xl border shadow-xl flex flex-col justify-between ${cardSurface}`}>
          <div>
            <div className="flex items-center gap-2 mb-4">
              <PieChart className="w-4 h-4 text-purple-400" />
              <h3 className="text-sm font-extrabold tracking-tight">Platform &amp; Objective Split</h3>
            </div>

            {/* Platform Split */}
            <div className="space-y-3 mb-5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">Spend by Platform</div>
              <div className="w-full h-4 rounded-full overflow-hidden flex bg-zinc-800/40">
                {Object.entries(platformSplit).map(([plat, stats], pIdx) => {
                  const pct = (stats.spend / totalSpendAll) * 100;
                  const barBg =
                    plat === 'Google'
                      ? 'bg-emerald-500'
                      : plat === 'Meta'
                      ? 'bg-indigo-500'
                      : ['bg-amber-500', 'bg-rose-500', 'bg-sky-500', 'bg-purple-500'][pIdx % 4];
                  return (
                    <div
                      key={plat}
                      style={{ width: `${pct}%` }}
                      title={`${plat}: ${fmtCurrency(stats.spend)} (${pct.toFixed(1)}%)`}
                      className={barBg}
                    />
                  );
                })}
              </div>
              <div className="grid grid-cols-2 gap-2">
                {Object.entries(platformSplit).map(([plat, stats]) => (
                  <div key={plat} className={`p-3 rounded-2xl border ${subSurface}`}>
                    <div className="flex items-center justify-between mb-1">
                      <span className={`text-xs font-extrabold ${
                        plat === 'Google'
                          ? 'text-emerald-400'
                          : plat === 'Meta'
                          ? 'text-indigo-400'
                          : 'text-amber-400'
                      }`}>
                        {plat} Ads
                      </span>
                      <span className="text-[10px] text-zinc-400">{stats.count} camps</span>
                    </div>
                    <div className="text-sm font-black font-mono">{fmtCurrency(stats.spend)}</div>
                    <div className="text-[10px] text-zinc-400 mt-0.5">
                      {fmtNum(stats.clicks)} clicks • {fmtNum(stats.conversions)} conv
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Objective Split */}
            <div className="space-y-2">
              <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">By Objective</div>
              {Object.entries(objectiveSplit).map(([obj, stats]) => {
                const pct = Math.round((stats.spend / totalSpendAll) * 100);
                return (
                  <div key={obj} className="flex items-center justify-between text-xs py-1">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0" />
                      <span className="font-semibold truncate">{obj}</span>
                      <span className="text-[10px] text-zinc-500">({stats.count})</span>
                    </div>
                    <div className="flex items-center gap-2 font-mono shrink-0">
                      <span className="text-zinc-400 text-[11px]">{pct}%</span>
                      <span className="font-bold">{fmtCurrency(stats.spend)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Unified Split-Card: Daily Spend & Clicks + Secondary Visual (App Acquisition / Funnel) */}
      {(sortedDaily.length > 0 || (showFunnel && funnelRows.length > 0) || (showAcquisition && sortedAcq.length > 0)) && (() => {
        const hasDaily = sortedDaily.length > 0;
        const hasFunnel = showFunnel && funnelRows.length > 0;
        const hasAcq = showAcquisition && sortedAcq.length > 0;
        const hasTwoHalves = hasDaily && (hasFunnel || hasAcq);

        return (
          <div className={`rounded-3xl border shadow-xl overflow-hidden ${cardSurface}`}>
            <div className={`grid grid-cols-1 ${hasTwoHalves ? 'lg:grid-cols-2 lg:divide-x divide-zinc-200/60 dark:divide-white/10' : ''}`}>
              {/* Left Half: Daily Spend & Clicks Trend */}
              {hasDaily && (
                <div className="p-5 flex flex-col justify-between">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2">
                      <TrendingUp className="w-4 h-4 text-sky-400" />
                      <h3 className="text-sm font-extrabold tracking-tight">
                        Daily Spend &amp; Clicks ({sortedDaily.length}d)
                      </h3>
                    </div>
                    <div className="flex items-center gap-3 text-[11px] font-bold">
                      <span className="flex items-center gap-1.5 text-indigo-400">
                        <span className="w-2 h-2 rounded-full bg-indigo-500" /> Spend (₹)
                      </span>
                      <span className="flex items-center gap-1.5 text-emerald-400">
                        <span className="w-2 h-2 rounded-full bg-emerald-400" /> Clicks
                      </span>
                    </div>
                  </div>

                  <div className="relative w-full">
                    {(() => {
                      const xMin = 48;
                      const xMax = 598;
                      const yTop = 14;
                      const yBot = 152;
                      const plotW = xMax - xMin;
                      const plotH = yBot - yTop;
                      const toPts = (getter, maxVal) => {
                        if (sortedDaily.length === 1) {
                          const y = yBot - (getter(sortedDaily[0]) / maxVal) * plotH;
                          return `${xMin},${y.toFixed(1)} ${xMax},${y.toFixed(1)}`;
                        }
                        return sortedDaily
                          .map((d, idx) => {
                            const x = xMin + (idx / (sortedDaily.length - 1)) * plotW;
                            const y = yBot - (getter(d) / maxVal) * plotH;
                            return `${x.toFixed(1)},${y.toFixed(1)}`;
                          })
                          .join(' ');
                      };
                      const tickSteps = [0, 0.25, 0.5, 0.75, 1];
                      const xTickCount = Math.min(6, sortedDaily.length);
                      const xTickIndices = xTickCount <= 1
                        ? [0]
                        : Array.from({ length: xTickCount }, (_, i) =>
                            Math.round((i / (xTickCount - 1)) * (sortedDaily.length - 1))
                          );
                      const axisColor = isDark ? 'rgba(255,255,255,0.22)' : 'rgba(0,0,0,0.25)';
                      const gridColor = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';
                      const labelColor = isDark ? '#9ca3af' : '#6b7280';

                      return (
                        <svg viewBox="0 0 640 180" className="w-full h-44 overflow-visible">
                          {/* Horizontal grid lines + Y-axis labels */}
                          {tickSteps.map((g) => {
                            const y = yBot - g * plotH;
                            const spendVal = Math.round(maxDailySpend * g);
                            const clicksVal = Math.round(maxDailyClicks * g);
                            return (
                              <g key={g}>
                                <line
                                  x1={xMin}
                                  x2={xMax}
                                  y1={y}
                                  y2={y}
                                  stroke={g === 0 ? axisColor : gridColor}
                                  strokeDasharray={g === 0 ? undefined : '4 4'}
                                />
                                {/* Left Y-axis: Spend (₹) */}
                                <text
                                  x={xMin - 6}
                                  y={y + 3}
                                  textAnchor="end"
                                  fontSize="9"
                                  fontFamily="monospace"
                                  fill="#818cf8"
                                >
                                  ₹{spendVal >= 1000 ? `${(spendVal / 1000).toFixed(1)}k` : spendVal}
                                </text>
                                {/* Right Y-axis: Clicks */}
                                {(g === 0 || g === 0.5 || g === 1) && (
                                  <text
                                    x={xMax + 6}
                                    y={y + 3}
                                    textAnchor="start"
                                    fontSize="9"
                                    fontFamily="monospace"
                                    fill="#34d399"
                                  >
                                    {clicksVal >= 1000 ? `${(clicksVal / 1000).toFixed(1)}k` : clicksVal}
                                  </text>
                                )}
                              </g>
                            );
                          })}

                          {/* Left & Right Y-Axis Lines + Bottom X-Axis Line */}
                          <line x1={xMin} x2={xMin} y1={yTop} y2={yBot} stroke={axisColor} strokeWidth="1" />
                          <line x1={xMax} x2={xMax} y1={yTop} y2={yBot} stroke={axisColor} strokeWidth="1" />
                          <line x1={xMin} x2={xMax} y1={yBot} y2={yBot} stroke={axisColor} strokeWidth="1" />

                          {/* X-axis Date Ticks & Labels */}
                          {xTickIndices.map((idx) => {
                            const x = sortedDaily.length === 1
                              ? (xMin + xMax) / 2
                              : xMin + (idx / (sortedDaily.length - 1)) * plotW;
                            const dt = String(sortedDaily[idx]?.date || '');
                            const shortDt = dt.length >= 10 ? dt.slice(5) : dt;
                            return (
                              <g key={`xt-${idx}`}>
                                <line x1={x} x2={x} y1={yBot} y2={yBot + 4} stroke={axisColor} />
                                <text
                                  x={x}
                                  y={yBot + 15}
                                  textAnchor="middle"
                                  fontSize="9"
                                  fontFamily="monospace"
                                  fill={labelColor}
                                >
                                  {shortDt}
                                </text>
                              </g>
                            );
                          })}

                          {/* Spend line */}
                          <polyline
                            fill="none"
                            stroke="#6366f1"
                            strokeWidth="2.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            points={toPts((d) => Number(d.spend || 0), maxDailySpend)}
                          />

                          {/* Clicks line */}
                          <polyline
                            fill="none"
                            stroke="#34d399"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            points={toPts((d) => Number(d.clicks || 0), maxDailyClicks)}
                          />

                          {/* Interactive points */}
                          {sortedDaily.map((d, idx) => {
                            const x = sortedDaily.length === 1
                              ? (xMin + xMax) / 2
                              : xMin + (idx / (sortedDaily.length - 1)) * plotW;
                            const ySpend = yBot - (Number(d.spend || 0) / maxDailySpend) * plotH;
                            const yClicks = yBot - (Number(d.clicks || 0) / maxDailyClicks) * plotH;
                            const active = hoveredDayIdx === idx;
                            return (
                              <g
                                key={d.id}
                                onMouseEnter={() => setHoveredDayIdx(idx)}
                                onMouseLeave={() => setHoveredDayIdx(null)}
                                className="cursor-pointer"
                              >
                                <rect x={x - 8} y={yTop} width="16" height={plotH} fill="transparent" />
                                <circle cx={x} cy={ySpend} r={active ? 5.5 : 2.5} fill="#6366f1" />
                                <circle cx={x} cy={yClicks} r={active ? 5 : 2} fill="#34d399" />
                              </g>
                            );
                          })}
                        </svg>
                      );
                    })()}

                    {hoveredDayIdx !== null && sortedDaily[hoveredDayIdx] && (
                      <div className={`mt-2 px-3 py-1.5 rounded-2xl border text-[11px] flex flex-wrap items-center justify-between gap-2 ${subSurface}`}>
                        <span className="font-bold">
                          {sortedDaily[hoveredDayIdx].date} ({sortedDaily[hoveredDayIdx].day})
                        </span>
                        <div className="flex flex-wrap gap-3 font-mono">
                          <span className="text-indigo-400 font-bold">Spend: {fmtCurrency(sortedDaily[hoveredDayIdx].spend)}</span>
                          <span className="text-emerald-400 font-bold">Clicks: {fmtNum(sortedDaily[hoveredDayIdx].clicks)}</span>
                          <span>CTR: {sortedDaily[hoveredDayIdx].ctr}%</span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Right Half: SEEMEE Funnel or Bworth App Acquisition */}
              {hasFunnel && (
                <div className="p-5 flex flex-col justify-between">
                  <div className="flex items-center gap-2 mb-3">
                    <Filter className="w-4 h-4 text-purple-400" />
                    <h3 className="text-sm font-extrabold tracking-tight">SEEMEE Purchase Funnel</h3>
                  </div>
                  <div className="space-y-2.5">
                    {funnelRows.map((f, idx) => {
                      const maxCount = Math.max(1, Number(funnelRows[0]?.eventCount || 1));
                      const pct = Math.max(4, Math.round((Number(f.eventCount || 0) / maxCount) * 100));
                      const colors = [
                        'from-indigo-500 to-blue-500',
                        'from-purple-500 to-indigo-500',
                        'from-amber-500 to-orange-500',
                        'from-pink-500 to-rose-500',
                        'from-emerald-500 to-teal-400'
                      ];
                      return (
                        <div key={f.id} className="space-y-1">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-bold truncate">{f.stage}</span>
                            <div className="flex items-center gap-2.5 font-mono shrink-0">
                              <span className="text-purple-400 font-bold">
                                {(Number(f.convRateViews || 0) * 100).toFixed(2)}%
                              </span>
                              <span className="font-black text-xs">{fmtNum(f.eventCount)}</span>
                            </div>
                          </div>
                          <div className={`w-full h-2.5 rounded-full overflow-hidden ${isDark ? 'bg-white/5' : 'bg-zinc-200'}`}>
                            <div
                              className={`h-full rounded-full bg-gradient-to-r ${colors[idx % colors.length]}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {hasAcq && (
                <div className="p-5 flex flex-col justify-between">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2">
                      <Smartphone className="w-4 h-4 text-emerald-400" />
                      <h3 className="text-sm font-extrabold tracking-tight">Bworth App Acquisition &amp; Logins</h3>
                    </div>
                    <div className="flex items-center gap-3 text-[11px] font-bold">
                      <span className="flex items-center gap-1.5 text-emerald-400">
                        <span className="w-2 h-2 rounded-full bg-emerald-500" /> Installs
                      </span>
                      <span className="flex items-center gap-1.5 text-amber-400">
                        <span className="w-2 h-2 rounded-full bg-amber-400" /> Logins
                      </span>
                    </div>
                  </div>
                  <div className="flex items-end gap-1.5 overflow-x-auto pt-2 pb-1">
                    {sortedAcq.map((a) => {
                      const instH = Math.max(4, Math.round((Number(a.allDevices || 0) / maxAcq) * 100));
                      const logH = Math.max(2, Math.round((Number(a.loginCount || 0) / maxAcq) * 100));
                      return (
                        <div
                          key={a.id}
                          title={`${a.date}: ${a.allDevices} installs, ${a.loginCount} logins${a.notes ? ' • ' + a.notes : ''}`}
                          className="min-w-[26px] flex-1 flex flex-col items-center justify-end group"
                        >
                          <div className="w-full flex items-end justify-center gap-0.5 h-32">
                            <div
                              className="w-2 rounded-t-md bg-emerald-500/85 group-hover:bg-emerald-400 transition-all"
                              style={{ height: `${instH}%` }}
                            />
                            <div
                              className="w-1.5 rounded-t-md bg-amber-400/85 group-hover:bg-amber-300 transition-all"
                              style={{ height: `${logH}%` }}
                            />
                          </div>
                          <span className="text-[9px] font-mono text-zinc-400 mt-1.5 truncate w-full text-center">
                            {a.date.slice(5)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        );
      })()}
    </div>
  );
}
