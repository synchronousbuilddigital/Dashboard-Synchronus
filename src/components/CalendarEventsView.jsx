import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Calendar as CalendarIcon,
  Clock,
  Plus,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Edit3,
  Trash2,
  CheckSquare,
  Film,
  Briefcase,
  Coffee,
  Sparkles,
  Filter,
  Check,
  XCircle,
  RotateCcw
} from 'lucide-react';
import SlidingTabs from './SlidingTabs';

function localDay(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function CalendarClock({ compact = false, onDayChange }) {
  const [now, setNow] = useState(() => new Date());
  const day = localDay(now);
  useEffect(() => { onDayChange(day); }, [day, onDayChange]);
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);
  const length = compact ? 'short' : 'long';
  const date = now.toLocaleDateString('en-US', { weekday: length, month: length, day: 'numeric', year: 'numeric' });
  return <>{date} • {compact ? now.toLocaleTimeString() : <strong className="font-mono">{now.toLocaleTimeString()}</strong>}</>;
}

const calendarFilters = ['ALL', 'EVENTS', 'TASKS', 'ADS', 'POSTS', 'TIME OFF', 'PROJECTS'];

// Normalize various date strings (YYYY-MM-DD, DD-MM-YYYY, M/D/YYYY, "18 Aug 2026") to YYYY-MM-DD
function normalizeToIso(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const s = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;

  // DD-MM-YYYY
  const dmy = s.match(/^(\d{1,2})-(\d{1,2})-(\d{4})$/);
  if (dmy) {
    return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
  }

  // M/D/YYYY or MM/DD/YYYY
  const mdy = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (mdy) {
    return `${mdy[3]}-${mdy[1].padStart(2, '0')}-${mdy[2].padStart(2, '0')}`;
  }

  // Natural date like "18 Aug 2026"
  const parsed = new Date(s);
  if (!Number.isNaN(parsed.getTime())) {
    const y = parsed.getFullYear();
    const m = String(parsed.getMonth() + 1).padStart(2, '0');
    const d = String(parsed.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  return null;
}

export default function CalendarEventsView({
  mode = 'calendar', // 'calendar' | 'events'
  theme = 'fluenta', // 'fluenta' | 'ember'
  isDark = true,
  searchQuery = '',
  calendarEvents = [],
  tasks = [],
  posts = [],
  timeOffList = [],
  clients = [],
  adCampaigns = [],
  onOpenEventModal,
  onDeleteEvent,
  onUpdateEventStatus,
  onOpenTaskModal,
  onOpenCampaignModal
}) {
  const isEmber = theme === 'ember';
  const darkSurface = isEmber || isDark;

  const [decliningEventId, setDecliningEventId] = useState(null);
  const [declineReasonDraft, setDeclineReasonDraft] = useState('');
  const [declineError, setDeclineError] = useState('');

  const startDecline = (ev) => {
    setDecliningEventId(ev.id);
    setDeclineReasonDraft(ev.declineReason || '');
    setDeclineError('');
  };

  const submitDecline = (evId) => {
    const reason = declineReasonDraft.trim();
    if (!reason) {
      setDeclineError('Please enter a reason why this event could not be done.');
      return;
    }
    if (onUpdateEventStatus) {
      onUpdateEventStatus(evId, 'DECLINED', reason);
    }
    setDecliningEventId(null);
    setDeclineReasonDraft('');
    setDeclineError('');
  };

  const [todayIso, setTodayIso] = useState(() => localDay(new Date()));

  const [viewYear, setViewYear] = useState(() => new Date().getFullYear());
  const [viewMonth, setViewMonth] = useState(() => new Date().getMonth());
  const [selectedDate, setSelectedDate] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  });
  const [expandedItemId, setExpandedItemId] = useState(null);
  const [calFilter, setCalFilter] = useState('ALL'); // ALL | EVENTS | TASKS | POSTS | TIME OFF | PROJECTS
  const [eventCatFilter, setEventCatFilter] = useState('ALL');

  // Build unified calendar items
  const allItems = useMemo(() => {
    const items = [];

    // 1. Company Events
    for (const ev of calendarEvents) {
      const iso = normalizeToIso(ev.eventDate);
      if (!iso) continue;
      items.push({
        id: `ev_${ev.id}`,
        rawId: ev.id,
        kind: 'EVENTS',
        date: iso,
        title: ev.title,
        subtitle: `${ev.eventTime || '10:00 AM'} • ${ev.category}`,
        note: ev.note,
        meta: `Created by ${ev.createdBy || 'Admin'}`,
        badge: ev.category || 'EVENT',
        color: isEmber ? 'bg-purple-500/20 text-purple-300 border-purple-500/30' : 'bg-purple-100 text-purple-700 dark:bg-purple-500/20 dark:text-purple-300 border-purple-400/30',
        dot: 'bg-purple-500',
        raw: ev
      });
    }

    // 2. Tasks (Start Date & End Date)
    for (const t of tasks) {
      const startIso = normalizeToIso(t.startDate);
      const endIso = normalizeToIso(t.endDate || t.scheduledDate);

      if (startIso && startIso !== endIso) {
        items.push({
          id: `task_start_${t.id}`,
          kind: 'TASKS',
          date: startIso,
          title: `▶ Start: ${t.title}`,
          subtitle: `${t.code} • ${t.assignee}`,
          note: `Start: ${startIso} → End: ${endIso || 'TBD'} • ${t.adminNotes || ''}`,
          badge: 'TASK START',
          color: isEmber ? 'bg-sky-500/20 text-sky-300 border-sky-500/30' : 'bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300 border-sky-400/30',
          dot: 'bg-sky-400',
          raw: t
        });
      }

      if (endIso) {
        items.push({
          id: `task_end_${t.id}`,
          kind: 'TASKS',
          date: endIso,
          title: `${startIso && startIso !== endIso ? '■ Due: ' : ''}${t.title}`,
          subtitle: `${t.code} • ${t.assignee} • ${t.scheduledTime || 'TBA'}`,
          note: `${startIso ? `Start: ${startIso} → End: ${endIso}` : `Scheduled: ${endIso}`} • Status: ${t.column}`,
          badge: t.column === 'COMPLETED' ? 'DONE' : 'TASK DUE',
          color: t.column === 'COMPLETED'
            ? (isEmber ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300 border-emerald-400/30')
            : (isEmber ? 'bg-amber-500/20 text-amber-300 border-amber-500/30' : 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300 border-amber-400/30'),
          dot: t.column === 'COMPLETED' ? 'bg-emerald-400' : 'bg-amber-400',
          raw: t
        });
      }
    }

    // 3. Scheduled Posts (Post Tracker)
    for (const p of posts) {
      const iso = normalizeToIso(p.date);
      if (!iso) continue;
      items.push({
        id: `post_${p.id}`,
        kind: 'POSTS',
        date: iso,
        title: `${p.company}: ${p.title}`,
        subtitle: `${p.contentId} • ${p.time} • ${p.assignedTo}`,
        note: `Platform Type: ${p.type} • Status: ${p.status}`,
        badge: 'POST',
        color: isEmber ? 'bg-[#ff5722]/20 text-orange-300 border-[#ff5722]/30' : 'bg-orange-100 text-orange-700 dark:bg-orange-500/20 dark:text-orange-300 border-orange-400/30',
        dot: 'bg-orange-500',
        raw: p
      });
    }

    // 4. Time Off Requests
    for (const to of timeOffList) {
      const iso = normalizeToIso(to.from);
      if (!iso) continue;
      items.push({
        id: `to_${to.id}`,
        kind: 'TIME OFF',
        date: iso,
        title: `${to.user} Leave (${to.days}d)`,
        subtitle: `${to.from} – ${to.to} • ${to.status}`,
        note: to.reason,
        badge: to.status,
        color: isEmber ? 'bg-rose-500/20 text-rose-300 border-rose-500/30' : 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300 border-rose-400/30',
        dot: 'bg-rose-500',
        raw: to
      });
    }

    // 5. Brand Sync Project Deadlines
    for (const c of clients) {
      const iso = normalizeToIso(c.due || c.estCompletion);
      if (!iso) continue;
      items.push({
        id: `proj_${c.id}`,
        kind: 'PROJECTS',
        date: iso,
        title: `Project Due: ${c.name}`,
        subtitle: `Lead: ${c.lead} • ${c.executionLevel}% • ${c.budget}`,
        note: `${c.type} • Status: ${c.status}`,
        badge: 'DEADLINE',
        color: isEmber ? 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30' : 'bg-indigo-100 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300 border-indigo-400/30',
        dot: 'bg-indigo-500',
        raw: c
      });
    }

    // 6. Ad Campaigns (Meta & Google Ads Start/End)
    for (const ad of adCampaigns) {
      const startIso = normalizeToIso(ad.startDate);
      const endIso = normalizeToIso(ad.endDate);

      if (startIso) {
        items.push({
          id: `ad_start_${ad.id}`,
          kind: 'ADS',
          date: startIso,
          title: `📣 ${ad.clientName}: ${ad.campaignName}`,
          subtitle: `${ad.platform} • Spend ₹${Number(ad.spend || 0).toLocaleString('en-IN')} • ${ad.clicks || 0} clicks`,
          note: `${ad.objective} • ${ad.conversions || 0} conv. • ${ad.notes || ''}`,
          badge: `${ad.platform.toUpperCase()} AD`,
          color: 'bg-pink-100 text-pink-700 dark:bg-pink-500/20 dark:text-pink-300 border-pink-400/30',
          dot: 'bg-pink-500',
          raw: ad
        });
      }

      if (endIso && endIso !== startIso) {
        items.push({
          id: `ad_end_${ad.id}`,
          kind: 'ADS',
          date: endIso,
          title: `🏁 End: ${ad.campaignName}`,
          subtitle: `${ad.clientName} (${ad.platform}) • ${ad.impressions?.toLocaleString('en-IN') || 0} impr.`,
          note: `Total Spend: ₹${Number(ad.spend || 0).toLocaleString('en-IN')} • CTR: ${ad.ctr || 0}%`,
          badge: 'AD END',
          color: 'bg-pink-100 text-pink-700 dark:bg-pink-500/20 dark:text-pink-300 border-pink-400/30',
          dot: 'bg-pink-400',
          raw: ad
        });
      }
    }

    return items;
  }, [calendarEvents, tasks, posts, timeOffList, clients, adCampaigns, isEmber]);

  const q = searchQuery.toLowerCase().trim();
  const filteredItems = useMemo(() => {
    return allItems.filter((item) => {
      const matchesFilter = calFilter === 'ALL' || item.kind === calFilter;
      const matchesSearch = !q ||
        item.title.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        (item.note && item.note.toLowerCase().includes(q));
      return matchesFilter && matchesSearch;
    });
  }, [allItems, calFilter, q]);

  // Month grid calculation
  const monthGrid = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1);
    const startWeekday = firstDay.getDay(); // 0=Sun
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

    const cells = [];
    for (let i = 0; i < startWeekday; i++) {
      cells.push(null);
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const iso = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      cells.push({ day, iso });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const monthName = new Date(viewYear, viewMonth, 1).toLocaleString('en-US', {
    month: 'long',
    year: 'numeric'
  });

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleJumpToday = () => {
    const d = new Date();
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
    setSelectedDate(todayIso);
  };

  const selectedDayItems = filteredItems.filter((i) => i.date === selectedDate);

  const cardSurface = isEmber
    ? 'bg-[#14151b] border-white/5'
    : darkSurface
      ? 'bg-[#1d1c2c] border-white/5'
      : 'bg-white border-black/5';

  const pillSurface = isEmber
    ? 'bg-[#16171d] border-white/5'
    : darkSurface
      ? 'bg-[#13141c] border-white/5'
      : 'bg-white border-zinc-200';

  const activePillClass = isEmber
    ? 'bg-white text-zinc-950 font-bold'
    : darkSurface
      ? 'bg-white text-zinc-950 font-bold'
      : 'bg-[#19181d] text-white font-bold';

  const primaryBtnClass = isEmber
    ? 'bg-[#ff5722] hover:bg-[#e64a19] text-white'
    : 'bg-indigo-600 hover:bg-indigo-700 text-white';

  // ===================================================
  // EVENTS DIRECTORY VIEW
  // ===================================================
  if (mode === 'events') {
    const eventCategories = ['ALL', 'MEETING', 'SHOOT', 'LAUNCH', 'DEADLINE', 'COMPANY'];
    const filteredEvents = calendarEvents.filter((ev) => {
      const matchesCat = eventCatFilter === 'ALL' || ev.category === eventCatFilter;
      const matchesSearch = !q ||
        ev.title.toLowerCase().includes(q) ||
        ev.note.toLowerCase().includes(q) ||
        ev.category.toLowerCase().includes(q) ||
        String(ev.brand || '').toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });

    return (
      <div className="space-y-6 animate-in fade-in-50 duration-300">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight">Company Events</h1>
            <p className="text-xs text-zinc-400 mt-1 flex items-center gap-2">
              <Clock className="w-3.5 h-3.5 text-emerald-500" />
              <span>
                Live Time: <CalendarClock compact onDayChange={setTodayIso} />
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
            <div className="max-w-full overflow-x-auto no-scrollbar">
              <SlidingTabs
                isDark={darkSurface}
                size="sm"
                activeId={eventCatFilter}
                onChange={setEventCatFilter}
                pillClassName={isEmber ? 'bg-[#ff5722]' : (darkSurface ? 'bg-indigo-600' : 'bg-zinc-900')}
                tabs={eventCategories.map((cat) => ({
                  id: cat,
                  label: cat,
                  activeTextClass: 'text-white'
                }))}
              />
            </div>

            <button
              onClick={() => onOpenEventModal(null, todayIso)}
              className={`px-4 py-2 rounded-full text-xs font-bold shadow-md flex items-center gap-1.5 ${primaryBtnClass}`}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Event</span>
            </button>
          </div>
        </div>

        {filteredEvents.length === 0 ? (
          <div className={`p-12 rounded-3xl border text-center space-y-3 ${cardSurface}`}>
            <Sparkles className="w-8 h-8 mx-auto text-zinc-400" />
            <p className="text-sm font-bold">No events found</p>
            <p className="text-xs text-zinc-400">Click "New Event" to log a meeting, shoot, or company milestone with notes.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredEvents.map((ev) => {
              const isOpen = expandedItemId === ev.id;
              return (
                <div
                  key={ev.id}
                  className={`rounded-2xl border shadow-md overflow-hidden transition-all ${cardSurface}`}
                >
                  {/* Compact Event Dropdown Header */}
                  <button
                    type="button"
                    onClick={() => setExpandedItemId(isOpen ? null : ev.id)}
                    className="w-full px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3 text-left hover:bg-black/[0.02] dark:hover:bg-white/[0.03] transition-colors"
                  >
                    <div className="flex items-start sm:items-center gap-2 sm:gap-3 min-w-0 flex-1 flex-wrap sm:flex-nowrap">
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-purple-500/15 text-purple-400 border border-purple-500/20 shrink-0">
                        {ev.category}
                      </span>
                      {ev.brand && (
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/15 text-indigo-400 border border-indigo-500/25 shrink-0">
                          {ev.brand}
                        </span>
                      )}
                      <span className="font-extrabold text-sm w-full sm:w-auto sm:truncate">{ev.title}</span>
                      {ev.status === 'COMPLETED' && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/25 shrink-0">
                          DONE ✓
                        </span>
                      )}
                      {ev.status === 'DECLINED' && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/15 text-rose-400 border border-rose-500/25 shrink-0">
                          DECLINED ✕
                        </span>
                      )}
                      {ev.eventDate === todayIso && (
                        <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-emerald-500/20 text-emerald-400 shrink-0">
                          TODAY
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <div className="flex items-center gap-2.5 text-[11px] text-zinc-400 font-mono">
                        <span className="flex items-center gap-1">
                          <CalendarIcon className="w-3 h-3" />
                          {ev.eventDate}
                        </span>
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {ev.eventTime}
                        </span>
                      </div>
                      {isOpen ? (
                        <ChevronUp className="w-4 h-4 text-zinc-400" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-zinc-400" />
                      )}
                    </div>
                  </button>

                  {/* Expanded Event Dropdown Body */}
                  {isOpen && (
                    <div className="px-5 pb-5 pt-3 border-t border-zinc-100 dark:border-white/5 space-y-3.5">
                      <div className={`p-3.5 rounded-2xl text-xs leading-relaxed ${
                        darkSurface ? 'bg-black/25 text-zinc-300 border border-white/5' : 'bg-zinc-50 text-zinc-700 border border-zinc-200/60'
                      }`}>
                        {ev.note || <span className="italic text-zinc-500">No notes added for this event.</span>}
                      </div>

                      {ev.status === 'DECLINED' && ev.declineReason && (
                        <div className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/25 text-xs text-rose-300">
                          <span className="text-[10px] font-extrabold uppercase tracking-wider text-rose-400 block mb-0.5">
                            Decline Reason
                          </span>
                          {ev.declineReason}
                        </div>
                      )}

                      {decliningEventId === ev.id && (
                        <div className={`p-3 rounded-2xl border space-y-2 ${
                          darkSurface ? 'bg-black/35 border-rose-500/30' : 'bg-rose-50/70 border-rose-200'
                        }`}>
                          <label className="block text-[10px] font-extrabold uppercase tracking-wider text-rose-400">
                            Reason why it couldn&apos;t be done *
                          </label>
                          <textarea
                            rows={2}
                            autoFocus
                            value={declineReasonDraft}
                            onChange={(e) => { setDeclineReasonDraft(e.target.value); setDeclineError(''); }}
                            placeholder="e.g. Client rescheduled, equipment unavailable..."
                            className={`w-full px-3 py-2 rounded-xl border text-xs outline-none ${
                              darkSurface ? 'bg-[#13141c] border-white/10 text-white' : 'bg-white border-zinc-200 text-zinc-900'
                            }`}
                          />
                          {declineError && <p className="text-[11px] font-bold text-rose-400">{declineError}</p>}
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => { setDecliningEventId(null); setDeclineError(''); }}
                              className="px-2.5 py-1 rounded-full text-[11px] font-bold text-zinc-400 hover:text-white"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => submitDecline(ev.id)}
                              className="px-3 py-1 rounded-full text-[11px] font-bold bg-rose-600 hover:bg-rose-700 text-white"
                            >
                              Confirm Decline
                            </button>
                          </div>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                        {onUpdateEventStatus ? (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => { setDecliningEventId(null); onUpdateEventStatus(ev.id, 'COMPLETED'); }}
                              className={`px-3 py-1.5 rounded-full text-[11px] font-bold flex items-center gap-1 transition-all ${
                                ev.status === 'COMPLETED'
                                  ? 'bg-emerald-600 text-white shadow-sm'
                                  : 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/25 hover:bg-emerald-500/25'
                              }`}
                            >
                              <Check className="w-3 h-3" />
                              <span>{ev.status === 'COMPLETED' ? 'Done ✓' : 'Accept / Done'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => startDecline(ev)}
                              className={`px-3 py-1.5 rounded-full text-[11px] font-bold flex items-center gap-1 transition-all ${
                                ev.status === 'DECLINED'
                                  ? 'bg-rose-600 text-white shadow-sm'
                                  : 'bg-rose-500/15 text-rose-400 border border-rose-500/25 hover:bg-rose-500/25'
                              }`}
                            >
                              <XCircle className="w-3 h-3" />
                              <span>{ev.status === 'DECLINED' ? 'Edit Reason' : 'Decline'}</span>
                            </button>
                            {ev.status && ev.status !== 'PENDING' && (
                              <button
                                type="button"
                                onClick={() => onUpdateEventStatus(ev.id, 'PENDING')}
                                title="Reset to Pending"
                                className="p-1.5 rounded-full text-zinc-400 hover:text-white hover:bg-white/10"
                              >
                                <RotateCcw className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        ) : <div />}

                        <div className="flex items-center gap-3 text-[11px] text-zinc-400">
                          <span>Logged by <strong className={darkSurface ? 'text-white' : 'text-zinc-900'}>{ev.createdBy}</strong></span>
                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => onOpenEventModal(ev)}
                              className="p-1.5 rounded-xl text-zinc-400 hover:text-white hover:bg-white/10"
                              title="Edit Event"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => onDeleteEvent(ev.id)}
                              className="p-1.5 rounded-xl text-zinc-400 hover:text-rose-500 hover:bg-rose-500/10"
                              title="Delete Event"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // ===================================================
  // UNIFIED CALENDAR VIEW (Fluenta & Ember UI)
  // ===================================================
  return (
    <div className="space-y-6 animate-in fade-in-50 duration-300">
      {/* Header with Live Real-Time Clock & Filter Options */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">Operations Calendar</h1>
          <p className="text-xs text-zinc-400 mt-1 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>
              <CalendarClock onDayChange={setTodayIso} />
            </span>
          </p>
        </div>

        <div className="calendar-actions flex flex-wrap items-center gap-2.5 w-full lg:w-auto">
          {/* Unified Filter Bar with Shared Sliding Pill */}
          <select aria-label="Calendar filter" value={calFilter} onChange={(event) => setCalFilter(event.target.value)}
            className={`phone-picker hidden ${cardSurface}`}>
            {calendarFilters.map(filter => <option key={filter} value={filter}>{filter === 'ALL' ? 'Everything' : filter.toLowerCase().replace(/\b\w/g, c => c.toUpperCase())}</option>)}
          </select>
          <div className="hidden md:block w-full sm:w-auto max-w-full overflow-x-auto no-scrollbar pb-0.5">
            <SlidingTabs
              isDark={darkSurface}
              size="sm"
              activeId={calFilter}
              onChange={setCalFilter}
              pillClassName={isEmber ? 'bg-[#ff5722]' : (darkSurface ? 'bg-indigo-600' : 'bg-zinc-900')}
              tabs={calendarFilters.map((f) => ({
                id: f,
                label: f === 'ALL' ? 'Everything' : f,
                activeTextClass: 'text-white'
              }))}
            />
          </div>

          <button
            onClick={() => onOpenEventModal(null, selectedDate)}
            className={`px-4 py-2 rounded-full text-xs font-bold shadow-md flex items-center gap-1.5 ${primaryBtnClass}`}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Event</span>
          </button>
        </div>
      </div>

      {/* Main 12-Col Grid: Month Calendar (8 cols) + Selected Day Agenda (4 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
        {/* Left: Month Calendar Grid */}
        <div className={`lg:col-span-8 p-3.5 sm:p-6 rounded-3xl border shadow-xl ${cardSurface}`}>
          <div className="flex items-center justify-between mb-3 sm:mb-5">
            <div className="flex items-center gap-3">
              <h2 className="text-lg font-extrabold">{monthName}</h2>
              <button
                onClick={handleJumpToday}
                className={`px-3 py-1 rounded-full text-[11px] font-bold border transition-all ${
                  darkSurface ? 'bg-white/5 border-white/10 hover:bg-white/10' : 'bg-zinc-100 border-zinc-200 hover:bg-zinc-200'
                }`}
              >
                Today
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                aria-label="Previous month" onClick={handlePrevMonth}
                className={`w-8 h-8 rounded-full border flex items-center justify-center ${
                  darkSurface ? 'border-white/10 hover:bg-white/10' : 'border-zinc-200 hover:bg-zinc-100'
                }`}
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                aria-label="Next month" onClick={handleNextMonth}
                className={`w-8 h-8 rounded-full border flex items-center justify-center ${
                  darkSurface ? 'border-white/10 hover:bg-white/10' : 'border-zinc-200 hover:bg-zinc-100'
                }`}
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Weekday Headers */}
          <div className="grid grid-cols-7 gap-1 sm:gap-2 mb-1.5 sm:mb-2 text-center">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d} className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-zinc-400 py-1">
                <span className="sm:hidden">{d.slice(0, 1)}</span>
                <span className="hidden sm:inline">{d}</span>
              </div>
            ))}
          </div>

          {/* Days Grid */}
          <div className="grid grid-cols-7 gap-1 sm:gap-2">
            {monthGrid.map((cell, idx) => {
              if (!cell) {
                return <div key={`empty_${idx}`} className="min-h-[40px] sm:min-h-[88px] rounded-xl sm:rounded-2xl opacity-20" />;
              }

              const dayItems = filteredItems.filter((i) => i.date === cell.iso);
              const isToday = cell.iso === todayIso;
              const isSelected = cell.iso === selectedDate;

              return (
                <motion.div
                  key={cell.iso}
                  whileTap={{ scale: 0.94 }}
                  onClick={() => {
                    setSelectedDate(cell.iso);
                    setExpandedItemId(null);
                  }}
                  className={`relative min-h-[42px] sm:min-h-[92px] p-1 sm:p-2 rounded-xl sm:rounded-2xl border cursor-pointer transition-colors flex flex-col justify-between ${
                    isSelected
                      ? 'border-transparent'
                      : darkSurface
                        ? 'border-white/5 bg-white/[0.02] hover:bg-white/[0.05]'
                        : 'border-zinc-100 bg-zinc-50/70 hover:bg-zinc-100/80'
                  }`}
                >
                  {isSelected && (
                    <motion.div
                      layoutId="cal-day-selection"
                      transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                      className={`absolute inset-0 rounded-xl sm:rounded-2xl border-2 pointer-events-none ${
                        isEmber
                          ? 'border-[#ff5722] bg-[#ff5722]/12 shadow-[0_0_20px_rgba(255,87,34,0.22)]'
                          : 'border-indigo-500 bg-indigo-500/12 shadow-[0_0_22px_rgba(99,102,241,0.25)]'
                      }`}
                    />
                  )}
                  <div className="relative z-10 flex items-center justify-between">
                    <span className={`w-5 h-5 sm:w-6 sm:h-6 rounded-full flex items-center justify-center text-[11px] sm:text-xs font-bold ${
                      isToday
                        ? (isEmber ? 'bg-[#ff5722] text-white' : 'bg-indigo-600 text-white')
                        : ''
                    }`}>
                      {cell.day}
                    </span>
                    {dayItems.length > 0 && (
                      <span className="hidden sm:inline text-[9px] font-mono font-bold text-zinc-400">
                        {dayItems.length}
                      </span>
                    )}
                  </div>

                  {/* Mobile: crisp colored dots (iOS Calendar style) */}
                  {dayItems.length > 0 && (
                    <div className="relative z-10 flex sm:hidden items-center justify-center gap-0.5 mt-1 flex-wrap">
                      {dayItems.slice(0, 4).map((item) => (
                        <span key={item.id} className={`w-1.5 h-1.5 rounded-full ${item.dot}`} />
                      ))}
                    </div>
                  )}

                  {/* Desktop: event titles */}
                  <div className="relative z-10 hidden sm:block space-y-1 mt-1.5 overflow-hidden">
                    {dayItems.slice(0, 2).map((item) => (
                      <div
                        key={item.id}
                        className={`px-1.5 py-0.5 rounded-md text-[9px] font-bold truncate border ${item.color}`}
                        title={item.title}
                      >
                        {item.title}
                      </div>
                    ))}
                    {dayItems.length > 2 && (
                      <div className="text-[9px] font-bold text-zinc-400 pl-1">
                        +{dayItems.length - 2} more
                      </div>
                    )}
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>

        {/* Right: Selected Day Agenda with per-event dropdowns */}
        <div className={`spotlight-card lg:col-span-4 p-6 rounded-3xl border shadow-xl flex flex-col justify-between ${cardSurface}`}>
          <div>
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-zinc-100 dark:border-white/5">
              <div>
                <h2 className="text-base font-extrabold">
                  {selectedDate === todayIso ? 'Today’s Schedule' : 'Day Agenda'}
                </h2>
                <p className="text-xs text-zinc-400 font-mono mt-0.5 tabular-nums">{selectedDate}</p>
              </div>
              <button
                onClick={() => onOpenEventModal(null, selectedDate)}
                className={`px-3 py-1.5 rounded-full text-[11px] font-bold flex items-center gap-1 ${primaryBtnClass}`}
              >
                <Plus className="w-3 h-3" />
                <span>Event</span>
              </button>
            </div>

            <AnimatePresence mode="wait">
            <motion.div
              key={selectedDate}
              initial={{ opacity: 0, x: 20, scale: 0.985 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: -16, scale: 0.985 }}
              transition={{ type: 'spring', stiffness: 420, damping: 32, mass: 0.7 }}
            >
            {selectedDayItems.length === 0 ? (
              <div className="py-12 text-center space-y-2">
                <CalendarIcon className="w-8 h-8 mx-auto text-zinc-500 opacity-50" />
                <p className="text-xs font-bold text-zinc-400">Nothing scheduled for {selectedDate}</p>
                <p className="text-[11px] text-zinc-500">Click "+ Event" above or switch the filter to Everything.</p>
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
                {selectedDayItems.map((item) => {
                  const isOpen = expandedItemId === item.id;
                  return (
                    <div
                      key={item.id}
                      className={`rounded-2xl border transition-all overflow-hidden ${
                        darkSurface ? 'bg-black/25 border-white/5' : 'bg-zinc-50 border-zinc-200/70'
                      }`}
                    >
                      {/* Compact Event Row (click to expand dropdown) */}
                      <button
                        type="button"
                        onClick={() => setExpandedItemId(isOpen ? null : item.id)}
                        className="w-full px-3.5 py-3 flex items-center justify-between gap-2 text-left hover:bg-black/[0.02] dark:hover:bg-white/[0.03] transition-colors"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className={`w-2 h-2 rounded-full shrink-0 ${item.dot}`} />
                          <span className="text-xs font-extrabold truncate">{item.title}</span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold border ${item.color}`}>
                            {item.badge}
                          </span>
                          {isOpen ? (
                            <ChevronUp className="w-3.5 h-3.5 text-zinc-400" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5 text-zinc-400" />
                          )}
                        </div>
                      </button>

                      {/* Spring Accordion Dropdown Details */}
                      <AnimatePresence initial={false}>
                      {isOpen && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                          className="overflow-hidden"
                        >
                        <div className="px-3.5 pb-3.5 pt-2 border-t border-zinc-200/60 dark:border-white/5 space-y-2">
                          <div className="text-[11px] text-zinc-400 font-medium pl-4">
                            {item.subtitle}
                          </div>

                          {item.note && (
                            <div className={`ml-4 p-2.5 rounded-xl text-[11px] leading-relaxed ${
                              darkSurface ? 'bg-white/5 text-zinc-300' : 'bg-white text-zinc-600 border border-zinc-200/60'
                            }`}>
                              {item.note}
                            </div>
                          )}

                          {/* Quick Actions for Events & Tasks */}
                          {item.kind === 'EVENTS' && (
                            <div className="space-y-2 pt-1">
                              {item.raw?.status === 'COMPLETED' && (
                                <div className="ml-4 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/25">
                                  <Check className="w-3 h-3" /> Done
                                </div>
                              )}
                              {item.raw?.status === 'DECLINED' && (
                                <div className="ml-4 p-2 rounded-xl bg-rose-500/10 border border-rose-500/25 text-[11px] text-rose-300">
                                  <span className="font-extrabold text-rose-400">Declined: </span>
                                  {item.raw.declineReason || 'No reason provided'}
                                </div>
                              )}

                              {decliningEventId === item.rawId && (
                                <div className={`ml-4 p-2.5 rounded-xl border space-y-2 ${
                                  darkSurface ? 'bg-black/40 border-rose-500/30' : 'bg-rose-50 border-rose-200'
                                }`}>
                                  <textarea
                                    rows={2}
                                    autoFocus
                                    value={declineReasonDraft}
                                    onChange={(e) => { setDeclineReasonDraft(e.target.value); setDeclineError(''); }}
                                    placeholder="Reason why it couldn't be done..."
                                    className={`w-full px-2.5 py-1.5 rounded-lg border text-[11px] outline-none ${
                                      darkSurface ? 'bg-[#13141c] border-white/10 text-white' : 'bg-white border-zinc-200 text-zinc-900'
                                    }`}
                                  />
                                  {declineError && <p className="text-[10px] font-bold text-rose-400">{declineError}</p>}
                                  <div className="flex items-center justify-end gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => { setDecliningEventId(null); setDeclineError(''); }}
                                      className="px-2 py-0.5 rounded-full text-[10px] font-bold text-zinc-400 hover:text-white"
                                    >
                                      Cancel
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => submitDecline(item.rawId)}
                                      className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-600 hover:bg-rose-700 text-white"
                                    >
                                      Save Reason
                                    </button>
                                  </div>
                                </div>
                              )}

                              <div className="flex flex-wrap items-center justify-end gap-1.5">
                                {onUpdateEventStatus && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => { setDecliningEventId(null); onUpdateEventStatus(item.rawId, 'COMPLETED'); }}
                                      className={`px-2.5 py-1 rounded-full text-[10px] font-bold flex items-center gap-1 ${
                                        item.raw?.status === 'COMPLETED'
                                          ? 'bg-emerald-600 text-white'
                                          : 'bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25'
                                      }`}
                                    >
                                      <Check className="w-3 h-3" />
                                      <span>{item.raw?.status === 'COMPLETED' ? 'Done ✓' : 'Done'}</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => startDecline(item.raw)}
                                      className={`px-2.5 py-1 rounded-full text-[10px] font-bold flex items-center gap-1 ${
                                        item.raw?.status === 'DECLINED'
                                          ? 'bg-rose-600 text-white'
                                          : 'bg-rose-500/15 text-rose-400 hover:bg-rose-500/25'
                                      }`}
                                    >
                                      <XCircle className="w-3 h-3" />
                                      <span>Decline</span>
                                    </button>
                                  </>
                                )}
                                <button
                                  onClick={() => onOpenEventModal(item.raw)}
                                  className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-white/10 hover:bg-white/20"
                                >
                                  Edit
                                </button>
                                <button
                                  onClick={() => onDeleteEvent(item.rawId)}
                                  className="px-2.5 py-1 rounded-full text-[10px] font-bold text-rose-400 hover:bg-rose-500/15"
                                >
                                  Delete
                                </button>
                              </div>
                            </div>
                          )}

                          {item.kind === 'TASKS' && onOpenTaskModal && (
                            <div className="flex items-center justify-end pt-1">
                              <button
                                onClick={() => onOpenTaskModal(item.raw)}
                                className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-indigo-500/15 text-indigo-400 hover:bg-indigo-500/25"
                              >
                                Edit Task Dates
                              </button>
                            </div>
                          )}

                          {item.kind === 'ADS' && onOpenCampaignModal && (
                            <div className="flex items-center justify-end pt-1">
                              <button
                                onClick={() => onOpenCampaignModal(item.raw)}
                                className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-pink-500/15 text-pink-400 hover:bg-pink-500/25"
                              >
                                Edit Campaign
                              </button>
                            </div>
                          )}
                        </div>
                        </motion.div>
                      )}
                      </AnimatePresence>
                    </div>
                  );
                })}
              </div>
            )}
            </motion.div>
            </AnimatePresence>
          </div>

          <div className="pt-4 mt-4 border-t border-zinc-100 dark:border-white/5 flex items-center justify-between text-[11px] text-zinc-400">
            <span>Showing: <strong>{calFilter === 'ALL' ? 'All Items' : calFilter}</strong></span>
            <span>{filteredItems.length} total mapped</span>
          </div>
        </div>
      </div>
    </div>
  );
}
