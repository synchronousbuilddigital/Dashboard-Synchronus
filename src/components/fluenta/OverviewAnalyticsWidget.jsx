import React, { useState, useMemo, useEffect } from 'react';
import { BarChart3, CheckSquare, Users, Film, Megaphone, ArrowUpRight } from 'lucide-react';

export default function OverviewAnalyticsWidget({
  tasks = [],
  posts = [],
  reels = [],
  members = [],
  adCampaigns = [],
  clients = [],
  isDark = true,
  onNavigateTab,
  allowedViews = ['ads', 'tasks', 'team', 'content'],
  defaultView = 'ads',
  scopeLabel = ''
}) {
  const [view, setView] = useState(defaultView);
  const [hoveredIdx, setHoveredIdx] = useState(null);

  useEffect(() => {
    if (!allowedViews.includes(view)) {
      setView(allowedViews.includes(defaultView) ? defaultView : (allowedViews[0] || 'tasks'));
    }
  }, [allowedViews, defaultView, view]);

  const cardSurface = isDark ? 'bg-[#141414] border-[#242424]' : 'bg-white border-black/5';
  const subSurface = isDark ? 'bg-[#0F0F0F] border-[#222222]' : 'bg-zinc-50 border-zinc-200';
  const activeTabCls = isDark ? 'bg-[#E04F26] text-[#F7F4EE] font-bold shadow-sm' : 'bg-[#19181d] text-white font-bold shadow-sm';

  // 1. Ads & Revenue Analytics
  const adsData = useMemo(() => {
    const totalSpend = adCampaigns.reduce((s, c) => s + Number(c.spend || 0), 0);
    const totalClicks = adCampaigns.reduce((s, c) => s + Number(c.clicks || 0), 0);
    const totalConv = adCampaigns.reduce((s, c) => s + Number(c.conversions || 0), 0);
    const byPlatform = adCampaigns.reduce((acc, c) => {
      const k = c.platform || 'Other';
      if (!acc[k]) acc[k] = { spend: 0, clicks: 0, conversions: 0, count: 0 };
      acc[k].spend += Number(c.spend || 0);
      acc[k].clicks += Number(c.clicks || 0);
      acc[k].conversions += Number(c.conversions || 0);
      acc[k].count += 1;
      return acc;
    }, {});
    const byClient = adCampaigns.reduce((acc, c) => {
      const k = c.clientName || 'Other';
      if (!acc[k]) acc[k] = { spend: 0, conversions: 0, count: 0 };
      acc[k].spend += Number(c.spend || 0);
      acc[k].conversions += Number(c.conversions || 0);
      acc[k].count += 1;
      return acc;
    }, {});
    const topCampaigns = [...adCampaigns]
      .sort((a, b) => Number(b.spend || 0) - Number(a.spend || 0))
      .slice(0, 5);
    const maxCampSpend = Math.max(1, ...topCampaigns.map((c) => Number(c.spend || 0)));
    return { totalSpend, totalClicks, totalConv, byPlatform, byClient, topCampaigns, maxCampSpend };
  }, [adCampaigns]);

  // 2. Task Pipeline Analytics
  const taskData = useMemo(() => {
    const byCol = tasks.reduce((acc, t) => {
      const col = t.column || 'BACKLOG';
      acc[col] = (acc[col] || 0) + 1;
      return acc;
    }, {});
    const byCat = tasks.reduce((acc, t) => {
      const cat = t.category || 'GENERAL';
      acc[cat] = (acc[cat] || 0) + 1;
      return acc;
    }, {});
    const total = Math.max(1, tasks.length);
    const completed = byCol['COMPLETE'] || 0;
    const completionPct = Math.round((completed / total) * 100);
    return { byCol, byCat, total: tasks.length, completed, completionPct };
  }, [tasks]);

  // 3. Team Performance Analytics
  const teamData = useMemo(() => {
    const sorted = [...members].sort((a, b) => Number(b.performanceRate || 0) - Number(a.performanceRate || 0));
    const avgRate = members.length
      ? Math.round(members.reduce((s, m) => s + Number(m.performanceRate || 0), 0) / members.length)
      : 0;
    return { sorted, avgRate };
  }, [members]);

  // 4. Content & Brand Sync Analytics
  const contentData = useMemo(() => {
    const postsByCompany = posts.reduce((acc, p) => {
      const k = p.company || 'Other';
      acc[k] = (acc[k] || 0) + 1;
      return acc;
    }, {});
    const postsByStatus = posts.reduce((acc, p) => {
      const k = p.status || 'PENDING';
      acc[k] = (acc[k] || 0) + 1;
      return acc;
    }, {});
    const reelsByCat = reels.reduce((acc, r) => {
      const k = r.category || 'GENERAL';
      acc[k] = (acc[k] || 0) + 1;
      return acc;
    }, {});
    return { postsByCompany, postsByStatus, reelsByCat };
  }, [posts, reels]);

  const options = [
    { id: 'ads', label: 'Ad Spend & Conv.', icon: Megaphone },
    { id: 'tasks', label: 'Task Pipeline', icon: CheckSquare },
    { id: 'team', label: 'Team Scores', icon: Users },
    { id: 'content', label: 'Social & Brands', icon: Film }
  ].filter((opt) => allowedViews.includes(opt.id));

  return (
    <div className={`p-6 rounded-3xl border shadow-xl ${cardSurface}`}>
      {/* Header + View Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <div className="flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-indigo-400" />
            <h2 className="text-lg font-extrabold tracking-tight">Live Workspace Analytics</h2>
            {scopeLabel && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/15 text-indigo-400 border border-indigo-500/20">
                {scopeLabel}
              </span>
            )}
          </div>
          <p className="text-xs text-zinc-400 mt-0.5">
            {scopeLabel
              ? `Filtered analytics tailored for ${scopeLabel}`
              : 'Switch views below to visualize real database metrics across Ads, Tasks, Team, and Content'}
          </p>
        </div>

        <select aria-label="Analytics view" className={`phone-picker hidden ${subSurface}`}
          value={view} onChange={(event) => { setView(event.target.value); setHoveredIdx(null); }}>
          {options.map(opt => <option key={opt.id} value={opt.id}>{opt.label}</option>)}
        </select>
        <div className={`analytics-tabs flex flex-wrap items-center p-1 rounded-full border gap-1 ${subSurface}`}>
          {options.map((opt) => {
            const Icon = opt.icon;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => { setView(opt.id); setHoveredIdx(null); }}
                className={`px-3 py-1.5 rounded-full text-[11px] flex items-center gap-1.5 transition-all ${
                  view === opt.id ? activeTabCls : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* VIEW 1: AD SPEND & CONVERSIONS */}
      {view === 'ads' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className={`p-3.5 rounded-2xl border ${subSurface}`}>
              <div className="text-[10px] font-bold uppercase text-zinc-400">Total Ad Spend</div>
              <div className="text-xl font-black font-mono mt-0.5">
                ₹{adsData.totalSpend.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
              </div>
              <div className="text-[10px] text-zinc-400 mt-0.5">{adCampaigns.length} campaigns</div>
            </div>
            <div className={`p-3.5 rounded-2xl border ${subSurface}`}>
              <div className="text-[10px] font-bold uppercase text-zinc-400">Platform Split</div>
              <div className="flex items-center gap-3 mt-1 text-xs font-mono font-bold">
                {Object.entries(adsData.byPlatform).map(([plat, st]) => (
                  <span key={plat} className={plat === 'Google' ? (isDark ? 'text-[#8E96A0]' : 'text-emerald-400') : (isDark ? 'text-[#E04F26]' : 'text-blue-400')}>
                    {plat}: ₹{st.spend.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                  </span>
                ))}
              </div>
              <div className="w-full h-1.5 rounded-full overflow-hidden flex mt-2 bg-white/[0.06]">
                {Object.entries(adsData.byPlatform).map(([plat, st], idx) => (
                  <div
                    key={plat}
                    style={{ width: `${(st.spend / Math.max(1, adsData.totalSpend)) * 100}%` }}
                    className={plat === 'Google' ? 'bg-emerald-500/85' : plat === 'Meta' ? 'bg-blue-500' : ['bg-zinc-400', 'bg-sky-500'][idx % 2]}
                  />
                ))}
              </div>
            </div>
            <div className={`p-3.5 rounded-2xl border ${subSurface}`}>
              <div className="text-[10px] font-bold uppercase text-zinc-400">Total Conversions</div>
              <div className="text-xl font-black font-mono text-emerald-400 mt-0.5">
                {adsData.totalConv.toLocaleString('en-IN')}
              </div>
              <div className="text-[10px] text-zinc-400 mt-0.5">
                {adsData.totalClicks.toLocaleString('en-IN')} total clicks
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              <span>Top 5 Campaigns by Spend</span>
              {onNavigateTab && (
                <button
                  type="button"
                  onClick={() => onNavigateTab('Campaigns / Ads')}
                  className="text-blue-400 hover:underline flex items-center gap-1 normal-case"
                >
                  <span>Open Full Campaigns &amp; Graphs</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            {adsData.topCampaigns.map((c, idx) => {
              const pct = Math.max(5, Math.round((Number(c.spend || 0) / adsData.maxCampSpend) * 100));
              return (
                <div
                  key={c.id}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  className="space-y-1"
                >
                  <div className="flex items-center justify-between text-xs gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                        c.platform === 'Google' ? 'bg-emerald-500/12 text-emerald-400' : 'bg-blue-500/12 text-blue-400'
                      }`}>
                        {c.platform}
                      </span>
                      <span className="font-semibold truncate">{c.campaignName}</span>
                      <span className="text-[10px] text-zinc-400">({c.clientName})</span>
                    </div>
                    <span className="font-mono font-bold shrink-0">
                      ₹{Number(c.spend || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                      {hoveredIdx === idx && (
                        <span className="text-emerald-400 ml-2">• {c.conversions} conv</span>
                      )}
                    </span>
                  </div>
                  <div className={`w-full h-1.5 rounded-full overflow-hidden ${isDark ? 'bg-white/[0.06]' : 'bg-zinc-200'}`}>
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        c.platform === 'Google' ? 'bg-emerald-500/80' : 'bg-blue-500'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* VIEW 2: TASK PIPELINE */}
      {view === 'tasks' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className={`p-4 rounded-2xl border space-y-3 ${subSurface}`}>
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider text-zinc-400">Tasks by Status</span>
              <span className="text-xs font-mono font-bold text-emerald-400">{taskData.completionPct}% Complete</span>
            </div>
            <div className="space-y-2.5">
              {Object.entries(taskData.byCol).map(([col, count]) => {
                const pct = Math.round((count / Math.max(1, taskData.total)) * 100);
                const color =
                  col === 'COMPLETE'
                    ? 'bg-emerald-500'
                    : col === 'REVIEW'
                    ? 'bg-amber-400'
                    : col === 'IN PROGRESS'
                    ? 'bg-indigo-500'
                    : 'bg-sky-500';
                return (
                  <div key={col} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-bold">{col}</span>
                      <span className="font-mono text-zinc-400">{count} ({pct}%)</span>
                    </div>
                    <div className={`w-full h-2.5 rounded-full overflow-hidden ${isDark ? 'bg-white/5' : 'bg-zinc-200'}`}>
                      <div className={`h-full rounded-full ${color}`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className={`p-4 rounded-2xl border space-y-3 ${subSurface}`}>
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider text-zinc-400">Tasks by Category</span>
              {onNavigateTab && (
                <button
                  type="button"
                  onClick={() => onNavigateTab('Tasks')}
                  className="text-xs font-bold text-indigo-400 hover:underline flex items-center gap-1"
                >
                  <span>Open Tasks</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <div className="space-y-2.5">
              {Object.entries(taskData.byCat).map(([cat, count]) => {
                const pct = Math.round((count / Math.max(1, taskData.total)) * 100);
                return (
                  <div key={cat} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-bold">{cat}</span>
                      <span className="font-mono text-zinc-400">{count} tasks</span>
                    </div>
                    <div className={`w-full h-2.5 rounded-full overflow-hidden ${isDark ? 'bg-white/5' : 'bg-zinc-200'}`}>
                      <div className="h-full rounded-full bg-purple-500" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* VIEW 3: TEAM PERFORMANCE */}
      {view === 'team' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-zinc-400 uppercase tracking-wider">
              Team Performance Leaderboard (Avg: {teamData.avgRate}%)
            </span>
            {onNavigateTab && (
              <button
                type="button"
                onClick={() => onNavigateTab('Team')}
                className="font-bold text-indigo-400 hover:underline flex items-center gap-1"
              >
                <span>Open Team Directory</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {teamData.sorted.map((m) => (
              <div key={m.id} className={`p-3 rounded-2xl border ${subSurface}`}>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <div className="flex items-center gap-2">
                    <span className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold text-white ${m.avatarBg || 'bg-indigo-600'}`}>
                      {m.avatar}
                    </span>
                    <span className="font-bold">{m.name}</span>
                    <span className="text-[10px] text-zinc-400">{m.department}</span>
                  </div>
                  <span className="font-mono font-bold text-emerald-400">{m.performanceRate}% • {m.score} pts</span>
                </div>
                <div className={`w-full h-2 rounded-full overflow-hidden ${isDark ? 'bg-white/5' : 'bg-zinc-200'}`}>
                  <div className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-emerald-400" style={{ width: `${m.performanceRate}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* VIEW 4: CONTENT, SOCIAL & BRAND SYNC */}
      {view === 'content' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className={`p-4 rounded-2xl border space-y-2.5 ${subSurface}`}>
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-zinc-400">Posts by Brand</span>
              <span className="text-xs font-mono font-bold">{posts.length} total</span>
            </div>
            {Object.entries(contentData.postsByCompany).map(([comp, count]) => (
              <div key={comp} className="flex items-center justify-between text-xs">
                <span className="font-semibold">{comp}</span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 font-mono font-bold">{count}</span>
              </div>
            ))}
          </div>

          <div className={`p-4 rounded-2xl border space-y-2.5 ${subSurface}`}>
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-zinc-400">Production Reels</span>
              <span className="text-xs font-mono font-bold">{reels.length} total</span>
            </div>
            {Object.entries(contentData.reelsByCat).map(([cat, count]) => (
              <div key={cat} className="flex items-center justify-between text-xs">
                <span className="font-semibold">{cat}</span>
                <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-400 font-mono font-bold">{count}</span>
              </div>
            ))}
          </div>

          <div className={`p-4 rounded-2xl border space-y-2.5 ${subSurface}`}>
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-zinc-400">Brand Execution</span>
              <span className="text-xs font-mono font-bold">{clients.length} units</span>
            </div>
            {clients.slice(0, 4).map((cl) => (
              <div key={cl.id} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-semibold truncate">{cl.name}</span>
                  <span className="font-mono text-indigo-400 font-bold">{cl.executionLevel}%</span>
                </div>
                <div className={`w-full h-1.5 rounded-full overflow-hidden ${isDark ? 'bg-white/5' : 'bg-zinc-200'}`}>
                  <div className="h-full rounded-full bg-indigo-500" style={{ width: `${cl.executionLevel}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
