import React, { useState, useMemo } from 'react';
import {
  Plus,
  Edit3,
  Trash2,
  MessageCircle,
  ArrowLeft,
  ArrowUpRight,
  CheckCircle2,
  CheckSquare,
  Film,
  Megaphone,
  Calendar as CalendarIcon,
  TrendingUp,
  X,
  BarChart3
} from 'lucide-react';

function getCompanyTokens(projName = '') {
  const raw = String(projName || '').trim();
  const first = raw.split(/[\s-]+/)[0].toLowerCase();
  const tokens = new Set([raw.toLowerCase()]);
  if (first && first.length >= 2) tokens.add(first);
  if (first === 'seeme1' || first === 'seemee') {
    tokens.add('seemee');
    tokens.add('seeme1');
  }
  return Array.from(tokens);
}

function matchesCompany(projName, candidateStr) {
  const hay = String(candidateStr || '').toLowerCase();
  if (!hay) return false;
  return getCompanyTokens(projName).some((tok) => hay.includes(tok));
}

export default function BrandSyncView({
  clients = [],
  tasks = [],
  posts = [],
  reels = [],
  adCampaigns = [],
  calendarEvents = [],
  isDark = true,
  searchQuery = '',
  onOpenClientModal,
  onDeleteClient,
  onIncreaseClientProgress,
  onMarkClientDelivered,
  onUpdateClientEstDate,
  onOpenTaskModal,
  onOpenPostModal,
  onNavigateTab
}) {
  const [selectedUnitId, setSelectedUnitId] = useState(null);
  const [bubbleUnitId, setBubbleUnitId] = useState(null);
  const [editingEstId, setEditingEstId] = useState(null);
  const [estDraft, setEstDraft] = useState('');

  const formatPickedEstDate = (isoVal) => {
    if (!isoVal) return 'EST. TBD';
    const d = new Date(`${isoVal}T00:00:00`);
    if (Number.isNaN(d.getTime())) return isoVal;
    const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUNE', 'JULY', 'AUG', 'SEPT', 'OCT', 'NOV', 'DEC'];
    return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
  };

  const startEditingEst = (proj) => {
    setEditingEstId(proj.id);
    setEstDraft(proj.estCompletion || 'EST. TBD');
  };

  const saveEditingEst = (id, overrideVal) => {
    const nextVal = String(overrideVal !== undefined ? overrideVal : estDraft).trim() || 'EST. TBD';
    if (onUpdateClientEstDate) {
      onUpdateClientEstDate(id, nextVal);
    }
    setEditingEstId(null);
  };

  const q = searchQuery.toLowerCase().trim();
  const filteredClients = useMemo(() => {
    return clients.filter((c) => {
      return (
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.type.toLowerCase().includes(q) ||
        c.lead.toLowerCase().includes(q) ||
        c.status.toLowerCase().includes(q)
      );
    });
  }, [clients, q]);

  const selectedUnit = useMemo(
    () => clients.find((c) => c.id === selectedUnitId) || null,
    [clients, selectedUnitId]
  );

  const getCompanyWork = (proj) => {
    const linkedTasks = tasks.filter((t) => {
      if (t.brand && String(t.brand).trim()) {
        return (
          String(t.brand).trim().toLowerCase() === String(proj.name || '').trim().toLowerCase() ||
          matchesCompany(proj.name, t.brand)
        );
      }
      return matchesCompany(proj.name, t.title) || matchesCompany(proj.name, t.adminNotes);
    });
    const completedTasks = linkedTasks.filter((t) => t.column === 'COMPLETE');
    const linkedPosts = posts.filter((p) => matchesCompany(proj.name, p.company) || matchesCompany(proj.name, p.title));
    const linkedReels = reels.filter((r) => matchesCompany(proj.name, r.title) || matchesCompany(proj.name, r.description));
    const linkedAds = adCampaigns.filter((a) => matchesCompany(proj.name, a.clientName) || matchesCompany(proj.name, a.campaignName));
    const linkedEvents = calendarEvents.filter((ev) => {
      if (ev.brand && String(ev.brand).trim()) {
        return (
          String(ev.brand).trim().toLowerCase() === String(proj.name || '').trim().toLowerCase() ||
          matchesCompany(proj.name, ev.brand)
        );
      }
      return matchesCompany(proj.name, ev.title) || matchesCompany(proj.name, ev.note);
    });
    const adSpend = linkedAds.reduce((s, a) => s + Number(a.spend || 0), 0);
    const adConversions = linkedAds.reduce((s, a) => s + Number(a.conversions || 0), 0);
    const adClicks = linkedAds.reduce((s, a) => s + Number(a.clicks || 0), 0);
    return {
      linkedTasks,
      completedTasks,
      linkedPosts,
      linkedReels,
      linkedAds,
      linkedEvents,
      adSpend,
      adConversions,
      adClicks
    };
  };

  const cardSurface = isDark ? 'bg-[#181924] border-white/5' : 'bg-white border-black/5';
  const subSurface = isDark ? 'bg-[#13141c] border-white/10' : 'bg-zinc-50 border-zinc-200';

  // ===================================================
  // DEDICATED COMPANY ANALYTICS & WORK DONE PAGE
  // ===================================================
  if (selectedUnit) {
    const work = getCompanyWork(selectedUnit);
    const tasksByStatus = work.linkedTasks.reduce((acc, t) => {
      const k = t.column || 'PENDING';
      acc[k] = (acc[k] || 0) + 1;
      return acc;
    }, {});
    const postsByType = work.linkedPosts.reduce((acc, p) => {
      const k = p.type || 'STATIC';
      acc[k] = (acc[k] || 0) + 1;
      return acc;
    }, {});

    return (
      <div className="space-y-6 animate-in fade-in-50 duration-300">
        {/* Top Back + Actions Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <button
              type="button"
              onClick={() => setSelectedUnitId(null)}
              className={`mb-2 px-3.5 py-1.5 rounded-full text-xs font-bold border inline-flex items-center gap-1.5 transition-colors ${
                isDark ? 'bg-white/5 border-white/10 hover:bg-white/10 text-zinc-200' : 'bg-white border-zinc-200 hover:bg-zinc-100 text-zinc-800'
              }`}
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Brands</span>
            </button>
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-3xl font-extrabold tracking-tight">{selectedUnit.name}</h1>
              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                selectedUnit.status === 'COMPLETED' || selectedUnit.status === 'DELIVERED'
                  ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/20'
                  : 'bg-amber-500/15 text-amber-400 border border-amber-500/20'
              }`}>
                {selectedUnit.status}
              </span>
            </div>
            <div className="text-xs text-zinc-400 mt-1 flex items-center gap-1.5 flex-wrap">
              <span>
                {selectedUnit.type} • Est:
              </span>
              {editingEstId === selectedUnit.id ? (
                <span className="inline-flex items-center gap-1">
                  <input
                    type="text"
                    autoFocus
                    value={estDraft}
                    onChange={(e) => setEstDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') saveEditingEst(selectedUnit.id);
                      if (e.key === 'Escape') setEditingEstId(null);
                    }}
                    className={`w-28 px-2 py-0.5 rounded-lg border text-[11px] font-bold outline-none ${
                      isDark ? 'bg-zinc-900 border-indigo-500/50 text-white' : 'bg-white border-indigo-400 text-zinc-900'
                    }`}
                  />
                  <input
                    type="date"
                    title="Pick date"
                    onChange={(e) => {
                      if (e.target.value) {
                        const formatted = formatPickedEstDate(e.target.value);
                        setEstDraft(formatted);
                        saveEditingEst(selectedUnit.id, formatted);
                      }
                    }}
                    className={`w-7 p-0.5 rounded-lg border text-[10px] cursor-pointer ${
                      isDark ? 'bg-zinc-900 border-white/10 text-white [color-scheme:dark]' : 'bg-white border-zinc-200'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => saveEditingEst(selectedUnit.id)}
                    className="px-1.5 py-0.5 rounded bg-indigo-600 text-white text-[10px] font-bold"
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingEstId(null)}
                    className="px-1.5 py-0.5 rounded bg-zinc-500/20 text-zinc-400 text-[10px] font-bold"
                  >
                    ✕
                  </button>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => startEditingEst(selectedUnit)}
                  title="Click to change Est. Date"
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md hover:bg-indigo-500/15 hover:text-indigo-400 transition-colors font-semibold"
                >
                  <CalendarIcon className="w-3 h-3" />
                  <span>{selectedUnit.estCompletion}</span>
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenClientModal(selectedUnit)}
              className={`px-3.5 py-2 rounded-full text-xs font-bold border flex items-center gap-1.5 ${
                isDark ? 'bg-white/5 border-white/10 hover:bg-white/10' : 'bg-white border-zinc-200 hover:bg-zinc-50'
              }`}
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Edit Company</span>
            </button>
            <button
              type="button"
              onClick={() => onIncreaseClientProgress(selectedUnit.id)}
              className="px-3.5 py-2 rounded-full text-xs font-bold bg-indigo-500/15 text-indigo-400 border border-indigo-500/25 hover:bg-indigo-500/25"
            >
              +10% Progress
            </button>
            <button
              type="button"
              onClick={() => onMarkClientDelivered(selectedUnit.id)}
              className={`px-4 py-2 rounded-full text-xs font-bold transition-all ${
                selectedUnit.status === 'DELIVERED'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-indigo-600 hover:bg-indigo-700 text-white'
              }`}
            >
              {selectedUnit.status === 'DELIVERED' ? 'Delivered ✓' : 'Mark Delivered'}
            </button>
          </div>
        </div>

        {/* Optional Client Contact Details Card */}
        {(selectedUnit.contactName || selectedUnit.contactEmail || selectedUnit.contactPhone || selectedUnit.contactNotes) && (
          <div className={`p-4 rounded-2xl border flex flex-wrap items-start justify-between gap-4 ${cardSurface}`}>
            <div className="space-y-1">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-400">Client Contact Person</div>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs">
                {selectedUnit.contactName && <span className="font-bold">{selectedUnit.contactName}</span>}
                {selectedUnit.contactPhone && (
                  <a href={`tel:${selectedUnit.contactPhone}`} className="text-sky-400 hover:underline font-mono">
                    {selectedUnit.contactPhone}
                  </a>
                )}
                {selectedUnit.contactEmail && (
                  <a href={`mailto:${selectedUnit.contactEmail}`} className="text-indigo-400 hover:underline">
                    {selectedUnit.contactEmail}
                  </a>
                )}
              </div>
              {selectedUnit.contactNotes && (
                <p className="text-[11px] text-zinc-400 max-w-2xl">{selectedUnit.contactNotes}</p>
              )}
            </div>
          </div>
        )}

        {/* 4 Company Analytics KPIs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className={`p-5 rounded-3xl border shadow-xl ${cardSurface}`}>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">Execution Level</span>
              <TrendingUp className="w-4 h-4 text-indigo-400" />
            </div>
            <div className="text-2xl font-black font-mono">{selectedUnit.executionLevel}%</div>
            <div className="w-full h-2 rounded-full bg-zinc-200 dark:bg-white/10 overflow-hidden mt-2">
              <div className="h-full bg-indigo-500 rounded-full" style={{ width: `${selectedUnit.executionLevel}%` }} />
            </div>
          </div>

          <div className={`p-5 rounded-3xl border shadow-xl ${cardSurface}`}>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">Tasks Done</span>
              <CheckSquare className="w-4 h-4 text-sky-400" />
            </div>
            <div className="text-2xl font-black font-mono">
              {work.completedTasks.length} <span className="text-sm text-zinc-400 font-normal">/ {work.linkedTasks.length}</span>
            </div>
            <p className="text-[11px] text-zinc-400 mt-1">Deliverables tracked</p>
          </div>

          <div className={`p-5 rounded-3xl border shadow-xl ${cardSurface}`}>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">Social &amp; Reels</span>
              <Film className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="text-2xl font-black font-mono">
              {work.linkedPosts.length} Posts • {work.linkedReels.length} Reels
            </div>
            <p className="text-[11px] text-zinc-400 mt-1">Content produced</p>
          </div>

          <div className={`p-5 rounded-3xl border shadow-xl ${cardSurface}`}>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">Ad Spend &amp; Conv.</span>
              <Megaphone className="w-4 h-4 text-purple-400" />
            </div>
            <div className="text-2xl font-black font-mono">
              ₹{work.adSpend.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
            </div>
            <p className="text-[11px] text-emerald-400 font-bold mt-1">
              {work.adConversions.toLocaleString('en-IN')} conv • {work.linkedAds.length} campaigns
            </p>
          </div>
        </div>

        {/* Analytics Charts Row */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Tasks by Status Chart */}
          <div className={`p-5 rounded-3xl border shadow-xl space-y-3 ${cardSurface}`}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-indigo-400" />
                <h3 className="text-sm font-extrabold">Work Breakdown by Task Status</h3>
              </div>
              {onOpenTaskModal && (
                <button
                  type="button"
                  onClick={() => onOpenTaskModal({ title: `${selectedUnit.name} — `, assignee: selectedUnit.lead })}
                  className="text-xs font-bold text-indigo-400 hover:underline"
                >
                  + Add Task
                </button>
              )}
            </div>
            {work.linkedTasks.length === 0 ? (
              <p className="text-xs text-zinc-400 py-6 text-center">No tasks linked to {selectedUnit.name} yet.</p>
            ) : (
              <div className="space-y-2.5">
                {Object.entries(tasksByStatus).map(([st, count]) => {
                  const pct = Math.round((count / work.linkedTasks.length) * 100);
                  return (
                    <div key={st} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-bold">{st}</span>
                        <span className="font-mono text-zinc-400">{count} ({pct}%)</span>
                      </div>
                      <div className="w-full h-2.5 rounded-full bg-zinc-200 dark:bg-white/10 overflow-hidden">
                        <div className="h-full bg-indigo-500 rounded-full" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Content & Ads Summary Chart */}
          <div className={`p-5 rounded-3xl border shadow-xl space-y-3 ${cardSurface}`}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Megaphone className="w-4 h-4 text-purple-400" />
                <h3 className="text-sm font-extrabold">Posts by Format &amp; Ad Campaigns</h3>
              </div>
              {work.linkedAds.length > 0 && onNavigateTab && (
                <button
                  type="button"
                  onClick={() => onNavigateTab('Campaigns / Ads', { campaignView: { type: 'company', key: work.linkedAds[0].clientName } })}
                  className="text-xs font-bold text-purple-400 hover:underline flex items-center gap-1"
                >
                  <span>Full Ads Sheet</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            {work.linkedPosts.length === 0 && work.linkedAds.length === 0 ? (
              <p className="text-xs text-zinc-400 py-6 text-center">No posts or ad campaigns linked yet.</p>
            ) : (
              <div className="space-y-3">
                {Object.entries(postsByType).map(([type, count]) => (
                  <div key={type} className={`px-3 py-2 rounded-2xl border flex items-center justify-between text-xs ${subSurface}`}>
                    <span className="font-bold">{type} Posts</span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 font-mono font-bold">{count}</span>
                  </div>
                ))}
                {work.linkedAds.slice(0, 3).map((ad) => (
                  <div key={ad.id} className={`px-3 py-2 rounded-2xl border flex items-center justify-between text-xs ${subSurface}`}>
                    <div className="min-w-0">
                      <span className="font-bold truncate block">{ad.campaignName}</span>
                      <span className="text-[10px] text-zinc-400">{ad.platform} • {ad.clicks} clicks</span>
                    </div>
                    <span className="font-mono font-bold text-purple-400 shrink-0">
                      ₹{Number(ad.spend || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Detailed Work Done List */}
        <div className={`p-6 rounded-3xl border shadow-xl space-y-4 ${cardSurface}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-extrabold">Work Done &amp; Activity Log for {selectedUnit.name}</h3>
            <span className="text-xs text-zinc-400">
              {work.linkedTasks.length + work.linkedPosts.length + work.linkedReels.length + work.linkedEvents.length} total items
            </span>
          </div>

          {work.linkedTasks.length + work.linkedPosts.length + work.linkedReels.length + work.linkedEvents.length === 0 ? (
            <p className="text-xs text-zinc-400 py-6 text-center">
              No tasks, posts, reels, or events mention &ldquo;{selectedUnit.name}&rdquo; yet.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {work.linkedTasks.map((t) => (
                <div key={t.id} className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 ${subSurface}`}>
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold text-sky-400 uppercase">Task • {t.code}</div>
                    <div className="text-xs font-bold truncate">{t.title}</div>
                    <div className="text-[11px] text-zinc-400">Assignee: {t.assignee} • {t.column}</div>
                  </div>
                  <CheckCircle2 className={`w-4 h-4 shrink-0 ${t.column === 'COMPLETE' ? 'text-emerald-400' : 'text-zinc-500'}`} />
                </div>
              ))}
              {work.linkedPosts.map((p) => (
                <div key={p.id} className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 ${subSurface}`}>
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold text-emerald-400 uppercase">Social Post • {p.type}</div>
                    <div className="text-xs font-bold truncate">{p.contentId}: {p.title}</div>
                    <div className="text-[11px] text-zinc-400">{p.date} • {p.status}</div>
                  </div>
                </div>
              ))}
              {work.linkedReels.map((r) => (
                <div key={r.id} className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 ${subSurface}`}>
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold text-amber-400 uppercase">Production Reel • {r.category}</div>
                    <div className="text-xs font-bold truncate">{r.title}</div>
                    <div className="text-[11px] text-zinc-400">{r.duration}</div>
                  </div>
                </div>
              ))}
              {work.linkedEvents.map((ev) => (
                <div key={ev.id} className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 ${subSurface}`}>
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold text-purple-400 uppercase flex items-center gap-1">
                      <CalendarIcon className="w-3 h-3" /> Event • {ev.eventDate}
                    </div>
                    <div className="text-xs font-bold truncate">{ev.title}</div>
                    <div className="text-[11px] text-zinc-400 truncate">{ev.note}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // ===================================================
  // BRAND SYNC GRID VIEW (WITH EDIT, DELETE & BUBBLE POPUP)
  // ===================================================
  return (
    <div className="space-y-6 animate-in fade-in-50 duration-300">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">Brands</h1>
          <p className="text-xs text-zinc-400 mt-1">
            Click any company card to open its full analytics page, or press the bubble icon for a quick work-done summary
          </p>
        </div>

        <button
          type="button"
          onClick={() => onOpenClientModal(null)}
          className={`px-4 py-2 rounded-full text-xs font-bold shadow-md flex items-center gap-1.5 ${
            isDark
              ? 'bg-[#0A84FF] hover:bg-[#0077ED] text-white'
              : 'bg-zinc-950 hover:bg-zinc-800 text-white'
          }`}
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add New Brand</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredClients.map((proj) => {
          const work = getCompanyWork(proj);
          const isBubbleOpen = bubbleUnitId === proj.id;

          return (
            <div
              key={proj.id}
              onClick={() => setSelectedUnitId(proj.id)}
              className={`relative p-6 rounded-3xl border shadow-xl flex flex-col justify-between cursor-pointer transition-all hover:scale-[1.01] hover:border-indigo-400/40 ${cardSurface}`}
            >
              {/* SPEECH-BUBBLE POP-UP WITH WORK DONE & QUICK OPTIONS (Drops downward so never clipped at top) */}
              {isBubbleOpen && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className={`absolute left-4 right-4 top-16 z-30 p-4 rounded-3xl border shadow-2xl backdrop-blur-2xl animate-in fade-in-50 zoom-in-95 ${
                    isDark
                      ? 'bg-[#222136]/95 border-indigo-400/35 text-white'
                      : 'bg-white/95 border-indigo-300 text-zinc-900'
                  }`}
                >
                  {/* Speech bubble tail pointing up */}
                  <div className={`absolute -top-2 right-20 w-4 h-4 rotate-45 border-l border-t ${
                    isDark ? 'bg-[#222136] border-indigo-400/35' : 'bg-white border-indigo-300'
                  }`} />

                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div>
                      <div className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-400">
                        Work Done Bubble • {proj.name}
                      </div>
                      <div className="text-xs font-bold mt-0.5">
                        {work.completedTasks.length}/{work.linkedTasks.length} Tasks Done • {work.linkedPosts.length} Posts • {work.linkedAds.length} Ads
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setBubbleUnitId(null)}
                      className="p-1 rounded-full text-zinc-400 hover:text-white hover:bg-white/10"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <p className="text-[11px] text-zinc-400 mb-2">
                    Execution at <strong>{proj.executionLevel}%</strong> ({proj.status}) • Spend: ₹{work.adSpend.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                  </p>

                  {(proj.contactName || proj.contactEmail || proj.contactPhone || proj.contactNotes) && (
                    <div className={`mb-3 p-2.5 rounded-xl border text-[11px] space-y-0.5 ${
                      isDark ? 'bg-white/[0.04] border-white/10 text-zinc-300' : 'bg-zinc-50 border-zinc-200 text-zinc-700'
                    }`}>
                      {proj.contactName && <div className="font-bold">{proj.contactName}</div>}
                      <div className="flex flex-wrap gap-x-3 gap-y-0.5">
                        {proj.contactPhone && <a href={`tel:${proj.contactPhone}`} className="text-sky-400 hover:underline font-mono">{proj.contactPhone}</a>}
                        {proj.contactEmail && <a href={`mailto:${proj.contactEmail}`} className="text-indigo-400 hover:underline">{proj.contactEmail}</a>}
                      </div>
                      {proj.contactNotes && <div className="text-[10px] text-zinc-400">{proj.contactNotes}</div>}
                    </div>
                  )}

                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => { setBubbleUnitId(null); setSelectedUnitId(proj.id); }}
                      className="px-3 py-1 rounded-full text-[11px] font-bold bg-indigo-600 hover:bg-indigo-700 text-white flex items-center gap-1"
                    >
                      <span>Open Analytics</span>
                      <ArrowUpRight className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => { setBubbleUnitId(null); onOpenClientModal(proj); }}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                        isDark ? 'border-white/15 hover:bg-white/10' : 'border-zinc-200 hover:bg-zinc-100'
                      }`}
                    >
                      Edit
                    </button>
                    {onOpenTaskModal && (
                      <button
                        type="button"
                        onClick={() => { setBubbleUnitId(null); onOpenTaskModal({ title: `${proj.name} — `, assignee: proj.lead }); }}
                        className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-sky-500/15 text-sky-400 border border-sky-500/20"
                      >
                        + Task
                      </button>
                    )}
                    {onOpenPostModal && (
                      <button
                        type="button"
                        onClick={() => { setBubbleUnitId(null); onOpenPostModal(); }}
                        className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/20"
                      >
                        + Post
                      </button>
                    )}
                  </div>
                </div>
              )}

              <div>
                <div className="flex items-start justify-between gap-2 mb-3">
                  <div className="min-w-0">
                    <h3 className="font-extrabold text-base truncate">{proj.name}</h3>
                    <span className="text-xs text-zinc-400 font-medium block truncate">{proj.type}</span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => setBubbleUnitId(isBubbleOpen ? null : proj.id)}
                      title="Work Done Bubble & Options"
                      className={`p-1.5 rounded-xl transition-colors ${
                        isBubbleOpen
                          ? 'bg-indigo-600 text-white'
                          : 'text-indigo-400 hover:bg-indigo-500/15'
                      }`}
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenClientModal(proj)}
                      title="Edit Company"
                      className="p-1.5 rounded-xl text-zinc-400 hover:text-white hover:bg-white/10"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    {onDeleteClient && (
                      <button
                        type="button"
                        onClick={() => onDeleteClient(proj.id)}
                        title="Delete Company"
                        className="p-1.5 rounded-xl text-zinc-400 hover:text-rose-500 hover:bg-rose-500/10"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <span className={`ml-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                      proj.status === 'COMPLETED' || proj.status === 'DELIVERED'
                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                        : 'bg-orange-100 text-orange-700 dark:bg-orange-950 dark:text-orange-300'
                    }`}>
                      {proj.status}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between my-4 text-xs">
                  <span className="text-[10px] text-zinc-400 uppercase font-semibold">Execution</span>
                  <strong className="font-mono">{proj.executionLevel}%</strong>
                </div>

                <div className="w-full h-2 rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden mb-3">
                  <div
                    className="h-full rounded-full bg-indigo-600 transition-all duration-500"
                    style={{ width: `${proj.executionLevel}%` }}
                  />
                </div>

                {/* Linked Work Done Pills */}
                {(work.linkedAds.length > 0 || work.linkedTasks.length > 0 || work.linkedPosts.length > 0) && (
                  <div className="flex flex-wrap gap-1.5 mb-3" onClick={(e) => e.stopPropagation()}>
                    {work.linkedAds.length > 0 && (
                      <button
                        type="button"
                        onClick={() => onNavigateTab('Campaigns / Ads', {
                          campaignView: { type: 'company', key: work.linkedAds[0].clientName }
                        })}
                        className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-500/15 text-purple-400 border border-purple-500/20 hover:bg-purple-500/25"
                      >
                        {work.linkedAds.length} Ads ↗
                      </button>
                    )}
                    {work.linkedTasks.length > 0 && (
                      <button
                        type="button"
                        onClick={() => onNavigateTab('Tasks', { search: getCompanyTokens(proj.name)[0] })}
                        className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-500/15 text-sky-400 border border-sky-500/20 hover:bg-sky-500/25"
                      >
                        {work.linkedTasks.length} Tasks ↗
                      </button>
                    )}
                    {work.linkedPosts.length > 0 && (
                      <button
                        type="button"
                        onClick={() => onNavigateTab('Post Tracker', { search: getCompanyTokens(proj.name)[0] })}
                        className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/20 hover:bg-emerald-500/25"
                      >
                        {work.linkedPosts.length} Posts ↗
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div
                className="flex items-center justify-between gap-2 pt-3 border-t border-zinc-100 dark:border-white/5"
                onClick={(e) => e.stopPropagation()}
              >
                {editingEstId === proj.id ? (
                  <div className="flex items-center gap-1 flex-1 min-w-0">
                    <input
                      type="text"
                      autoFocus
                      value={estDraft}
                      onChange={(e) => setEstDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') saveEditingEst(proj.id);
                        if (e.key === 'Escape') setEditingEstId(null);
                      }}
                      placeholder="15 JULY 2026"
                      className={`w-24 px-2 py-1 rounded-lg border text-[11px] font-bold outline-none ${
                        isDark ? 'bg-zinc-900 border-indigo-500/50 text-white' : 'bg-zinc-50 border-indigo-400 text-zinc-900'
                      }`}
                    />
                    <input
                      type="date"
                      title="Pick calendar date"
                      onChange={(e) => {
                        if (e.target.value) {
                          const formatted = formatPickedEstDate(e.target.value);
                          setEstDraft(formatted);
                          saveEditingEst(proj.id, formatted);
                        }
                      }}
                      className={`w-7 p-0.5 rounded-lg border text-[10px] cursor-pointer ${
                        isDark ? 'bg-zinc-900 border-white/10 text-white [color-scheme:dark]' : 'bg-zinc-50 border-zinc-200'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => saveEditingEst(proj.id)}
                      title="Save Est. Date"
                      className="px-1.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[10px] font-bold"
                    >
                      ✓
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingEstId(null)}
                      title="Cancel"
                      className="px-1.5 py-1 rounded-lg bg-zinc-500/20 hover:bg-zinc-500/30 text-zinc-400 text-[10px] font-bold"
                    >
                      ✕
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => startEditingEst(proj)}
                    title="Click to change Est. Date"
                    className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-indigo-400 px-1.5 py-1 -ml-1.5 rounded-lg hover:bg-indigo-500/10 transition-colors"
                  >
                    <CalendarIcon className="w-3 h-3 opacity-70" />
                    <span>{proj.estCompletion || 'EST. TBD'}</span>
                  </button>
                )}
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onIncreaseClientProgress(proj.id)}
                    className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100 border border-indigo-200 dark:border-indigo-900/40"
                  >
                    +10%
                  </button>
                  <button
                    type="button"
                    onClick={() => onMarkClientDelivered(proj.id)}
                    title={proj.status === 'DELIVERED' ? 'Click to undo Delivered' : 'Mark as Delivered'}
                    className={`px-3 py-1 rounded-full text-xs font-bold transition-all ${
                      proj.status === 'DELIVERED'
                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                        : 'bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700'
                    }`}
                  >
                    {proj.status === 'DELIVERED' ? 'Delivered ✓ (Undo)' : 'Mark Delivered'}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
