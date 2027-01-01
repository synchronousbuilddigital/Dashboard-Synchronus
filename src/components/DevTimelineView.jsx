import React, { useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronRight, ChevronLeft, Calendar, Sparkles, CheckCircle2, GanttChart, List } from 'lucide-react';

const PROJECT_PALETTE = [
  { solid: '#6366f1', soft: 'rgba(99,102,241,0.18)', border: 'rgba(99,102,241,0.55)', text: '#a5b4fc', dot: '#818cf8' },
  { solid: '#3b82f6', soft: 'rgba(59,130,246,0.18)', border: 'rgba(59,130,246,0.55)', text: '#93c5fd', dot: '#60a5fa' },
  { solid: '#10b981', soft: 'rgba(16,185,129,0.18)', border: 'rgba(16,185,129,0.55)', text: '#6ee7b7', dot: '#34d399' },
  { solid: '#f43f5e', soft: 'rgba(244,63,94,0.18)', border: 'rgba(244,63,94,0.55)', text: '#fda4af', dot: '#fb7185' },
  { solid: '#f59e0b', soft: 'rgba(245,158,11,0.18)', border: 'rgba(245,158,11,0.55)', text: '#fcd34d', dot: '#fbbf24' }
];

const AVATAR_COLORS = ['#e04f26', '#3b82f6', '#10b981', '#eab308', '#ec4899', '#8b5cf6', '#14b8a6'];

const DAY_MS = 86400000;

function parseIsoDay(str) {
  if (!str) return null;
  const s = String(str).trim();
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return new Date(Date.UTC(+iso[1], +iso[2] - 1, +iso[3]));
  const dmy = s.match(/^(\d{1,2})-(\d{1,2})-(\d{4})/);
  if (dmy) return new Date(Date.UTC(+dmy[3], +dmy[2] - 1, +dmy[1]));
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return null;
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

function toIso(d) {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function addDays(d, n) {
  return new Date(d.getTime() + n * DAY_MS);
}

function diffDays(a, b) {
  return Math.round((b.getTime() - a.getTime()) / DAY_MS);
}

function fmtShort(d) {
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
}

function getInitials(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '??';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function getMonday(d) {
  const day = d.getUTCDay();
  const diff = day === 0 ? -6 : 1 - day;
  return addDays(d, diff);
}

export default function DevTimelineView({
  projects = [],
  members = [],
  canManage = false,
  isDark = true,
  onUpdateProject,
  onOpenAIRoadmap
}) {
  const todayUtc = useMemo(() => {
    const now = new Date();
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  }, []);

  const [rangeWeeks, setRangeWeeks] = useState(6); // 2 | 6
  const [windowStart, setWindowStart] = useState(() => addDays(getMonday(todayUtc), -7));
  const [personFilter, setPersonFilter] = useState('ALL');
  const [projectFilter, setProjectFilter] = useState('ALL');
  const [collapsedIds, setCollapsedIds] = useState({});
  const [mobileViewMode, setMobileViewMode] = useState('strips'); // 'strips' | 'gantt'
  const mobileScrollRefs = useRef({});
  const mobileTrackRefs = useRef({});
  const [dragState, setDragState] = useState(null); // { projId, mId, mode: 'move'|'left'|'right', startX, origStart, origEnd, curStart, curEnd, trackWidth }
  const trackRefs = useRef({});

  const totalDays = rangeWeeks * 7;
  const windowEnd = useMemo(() => addDays(windowStart, totalDays - 1), [windowStart, totalDays]);

  const weekTicks = useMemo(() => {
    const list = [];
    for (let i = 0; i < totalDays; i += 7) {
      const d = addDays(windowStart, i);
      list.push({ date: d, pct: (i / totalDays) * 100, label: fmtShort(d) });
    }
    return list;
  }, [windowStart, totalDays]);

  const todayPct = useMemo(() => {
    const offset = diffDays(windowStart, todayUtc);
    return ((offset + 0.5) / totalDays) * 100;
  }, [windowStart, todayUtc, totalDays]);

  // Build normalized schedule for each project & milestone (auto-stagger defaults if undated)
  const scheduledProjects = useMemo(() => {
    return projects.map((proj, pIdx) => {
      const palette = PROJECT_PALETTE[pIdx % PROJECT_PALETTE.length];
      const assignees = Array.isArray(proj.assignees) && proj.assignees.length > 0
        ? proj.assignees
        : String(proj.leadDev || '').split(',').map((s) => s.trim()).filter(Boolean);

      const baseStart = addDays(getMonday(todayUtc), (pIdx % 3) * 2 - 4);
      const rawMilestones = Array.isArray(proj.milestones) ? proj.milestones : [];

      const milestones = rawMilestones.map((m, mIdx) => {
        const parsedStart = parseIsoDay(m.startDate);
        const parsedEnd = parseIsoDay(m.endDate);
        const startDate = parsedStart || addDays(baseStart, mIdx * 5);
        const endDate = parsedEnd && parsedEnd >= startDate ? parsedEnd : addDays(startDate, 5);
        const assignee = m.assignee || assignees[mIdx % Math.max(1, assignees.length)] || 'Team';
        const status = m.done ? 'done' : m.status === 'in_progress' ? 'in_progress' : (mIdx === 0 && !m.done ? 'in_progress' : 'todo');
        return { ...m, startDate, endDate, assignee, status };
      });

      const targetDateObj = parseIsoDay(proj.targetDate);
      const projStart = milestones.length > 0
        ? milestones.reduce((min, m) => (m.startDate < min ? m.startDate : min), milestones[0].startDate)
        : baseStart;
      const projEnd = targetDateObj || (milestones.length > 0
        ? milestones.reduce((max, m) => (m.endDate > max ? m.endDate : max), milestones[0].endDate)
        : addDays(baseStart, 14));
      const doneCount = milestones.filter((m) => m.done || m.status === 'done').length;

      return {
        ...proj,
        palette,
        assignees,
        milestones,
        projStart,
        projEnd: projEnd >= projStart ? projEnd : addDays(projStart, 7),
        doneCount,
        totalCount: milestones.length
      };
    });
  }, [projects, todayUtc]);

  // Unique people pills across projects + team directory
  const peoplePills = useMemo(() => {
    const names = new Set();
    scheduledProjects.forEach((p) => {
      p.assignees.forEach((a) => names.add(a));
      p.milestones.forEach((m) => { if (m.assignee && m.assignee !== 'Team') names.add(m.assignee); });
    });
    if (names.size === 0) {
      members.slice(0, 6).forEach((m) => { if (m.name) names.add(m.name); });
    }
    return Array.from(names).map((name, idx) => ({
      name,
      initials: getInitials(name),
      color: AVATAR_COLORS[idx % AVATAR_COLORS.length]
    }));
  }, [scheduledProjects, members]);

  const avatarColorMap = useMemo(() => {
    const map = {};
    peoplePills.forEach((p) => { map[p.name.toLowerCase()] = p.color; });
    return map;
  }, [peoplePills]);

  const commitMilestoneDates = (proj, mId, nextStart, nextEnd) => {
    if (!canManage || !onUpdateProject) return;
    const nextMilestones = (proj.milestones || []).map((m) => {
      if (m.id !== mId) {
        return {
          id: m.id,
          label: m.label,
          done: Boolean(m.done),
          status: m.status,
          assignee: m.assignee,
          startDate: toIso(m.startDate),
          endDate: toIso(m.endDate)
        };
      }
      return {
        id: m.id,
        label: m.label,
        done: Boolean(m.done),
        status: m.status,
        assignee: m.assignee,
        startDate: toIso(nextStart),
        endDate: toIso(nextEnd)
      };
    });
    onUpdateProject(proj.id, { milestones: nextMilestones });
  };

  const handleCycleStatus = (proj, milestone) => {
    if (!canManage || !onUpdateProject) return;
    const nextStatus =
      milestone.status === 'todo'
        ? 'in_progress'
        : milestone.status === 'in_progress'
          ? 'done'
          : 'todo';
    const nextDone = nextStatus === 'done';
    const nextMilestones = (proj.milestones || []).map((m) => {
      const base = {
        id: m.id,
        label: m.label,
        done: Boolean(m.done),
        status: m.status,
        assignee: m.assignee,
        startDate: toIso(m.startDate),
        endDate: toIso(m.endDate)
      };
      if (m.id !== milestone.id) return base;
      return { ...base, status: nextStatus, done: nextDone };
    });
    const nextProgress = nextMilestones.length > 0
      ? Math.round((nextMilestones.filter((m) => m.done).length / nextMilestones.length) * 100)
      : proj.progress;
    onUpdateProject(proj.id, {
      milestones: nextMilestones,
      progress: nextProgress,
      stage: nextProgress === 100 ? 'DEPLOYED' : proj.stage
    });
  };

  const startDrag = (e, proj, milestone, mode, customTrackEl = null) => {
    if (!canManage) return;
    e.stopPropagation();
    const trackEl = customTrackEl || trackRefs.current[proj.id];
    const measuredWidth = trackEl ? trackEl.getBoundingClientRect().width : 0;
    const trackWidth = measuredWidth > 0 ? measuredWidth : 580;
    const startX = e.clientX;
    const origStart = milestone.startDate;
    const origEnd = milestone.endDate;

    setDragState({
      projId: proj.id,
      mId: milestone.id,
      mode,
      startX,
      origStart,
      origEnd,
      curStart: origStart,
      curEnd: origEnd,
      trackWidth
    });

    const onMove = (ev) => {
      const dx = ev.clientX - startX;
      const deltaDays = Math.round((dx / Math.max(120, trackWidth)) * totalDays);
      let nextStart = origStart;
      let nextEnd = origEnd;
      if (mode === 'move') {
        nextStart = addDays(origStart, deltaDays);
        nextEnd = addDays(origEnd, deltaDays);
      } else if (mode === 'left') {
        nextStart = addDays(origStart, deltaDays);
        if (nextStart > origEnd) nextStart = origEnd;
      } else if (mode === 'right') {
        nextEnd = addDays(origEnd, deltaDays);
        if (nextEnd < origStart) nextEnd = origStart;
      }
      setDragState((prev) => (prev ? { ...prev, curStart: nextStart, curEnd: nextEnd } : null));
    };

    const onUp = (ev) => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      const dx = ev.clientX - startX;
      const deltaDays = Math.round((dx / Math.max(120, trackWidth)) * totalDays);
      let nextStart = origStart;
      let nextEnd = origEnd;
      if (mode === 'move') {
        nextStart = addDays(origStart, deltaDays);
        nextEnd = addDays(origEnd, deltaDays);
      } else if (mode === 'left') {
        nextStart = addDays(origStart, deltaDays);
        if (nextStart > origEnd) nextStart = origEnd;
      } else if (mode === 'right') {
        nextEnd = addDays(origEnd, deltaDays);
        if (nextEnd < origStart) nextEnd = origStart;
      }
      setDragState(null);
      if (deltaDays !== 0) {
        commitMilestoneDates(proj, milestone.id, nextStart, nextEnd);
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const getBarCoords = (startDate, endDate) => {
    const rawStart = diffDays(windowStart, startDate);
    const rawEnd = diffDays(windowStart, endDate) + 1;
    const leftPct = (rawStart / totalDays) * 100;
    const widthPct = Math.max(2, ((rawEnd - rawStart) / totalDays) * 100);
    return { leftPct, widthPct, visible: rawEnd > 0 && rawStart < totalDays };
  };

  const cardBg = isDark ? 'bg-[#141418] border-white/[0.08] text-white' : 'bg-white border-zinc-200 text-zinc-900 shadow-sm';
  const muted = isDark ? 'text-zinc-400' : 'text-zinc-500';
  const hairline = isDark ? 'border-white/[0.06]' : 'border-zinc-200';

  return (
    <div className="space-y-6 select-none">
      {/* Standalone Top Toolbar Card */}
      <div className={`rounded-3xl border overflow-hidden shadow-lg ${cardBg}`}>
        <div className={`px-5 py-4 border-b flex flex-wrap items-center justify-between gap-3 ${hairline}`}>
          <div className="flex items-center gap-3 flex-wrap">
            <div>
              <h2 className="text-base font-extrabold tracking-tight flex items-center gap-2">
                <Calendar className="w-4 h-4 text-indigo-400" />
                <span>Timeline</span>
              </h2>
              <p className={`text-[11px] ${muted}`}>
                {fmtShort(windowStart)} – {fmtShort(windowEnd)} · {rangeWeeks} weeks {canManage ? '· Drag bars to reschedule or resize edges' : ''}
              </p>
            </div>

            <div className="flex items-center gap-1 ml-1">
              <button
                type="button"
                onClick={() => setWindowStart((d) => addDays(d, -7))}
                className={`p-1.5 rounded-lg border transition ${isDark ? 'border-white/10 hover:bg-white/10' : 'border-zinc-200 hover:bg-zinc-100'}`}
                title="Previous week"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setWindowStart(addDays(getMonday(todayUtc), -7))}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition ${isDark ? 'border-white/10 hover:bg-white/10' : 'border-zinc-200 hover:bg-zinc-100'}`}
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => setWindowStart((d) => addDays(d, 7))}
                className={`p-1.5 rounded-lg border transition ${isDark ? 'border-white/10 hover:bg-white/10' : 'border-zinc-200 hover:bg-zinc-100'}`}
                title="Next week"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            {/* People Filter Pills */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => setPersonFilter('ALL')}
                className={`px-3 py-1 rounded-full text-[11px] font-bold border transition ${personFilter === 'ALL'
                    ? isDark
                      ? 'bg-white text-zinc-950 border-white'
                      : 'bg-zinc-900 text-white border-zinc-900'
                    : isDark
                      ? 'bg-white/[0.04] border-white/10 text-zinc-300 hover:bg-white/10'
                      : 'bg-zinc-50 border-zinc-200 text-zinc-600'
                  }`}
              >
                Everyone
              </button>
              {peoplePills.map((p) => {
                const active = personFilter === p.name;
                return (
                  <button
                    key={p.name}
                    type="button"
                    onClick={() => setPersonFilter(active ? 'ALL' : p.name)}
                    className={`inline-flex items-center gap-1.5 pl-1 pr-2.5 py-0.5 rounded-full text-[11px] font-semibold border transition ${active
                        ? isDark
                          ? 'bg-white text-zinc-950 border-white'
                          : 'bg-zinc-900 text-white border-zinc-900'
                        : isDark
                          ? 'bg-white/[0.04] border-white/10 text-zinc-300 hover:bg-white/10'
                          : 'bg-zinc-50 border-zinc-200 text-zinc-700'
                      }`}
                  >
                    <span
                      className="w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-black text-white shrink-0"
                      style={{ backgroundColor: p.color }}
                    >
                      {p.initials}
                    </span>
                    <span className="truncate max-w-[90px]">{p.name.split(' ')[0]}</span>
                  </button>
                );
              })}
            </div>

            {/* Expand / Collapse All */}
            {scheduledProjects.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  const allCollapsed = scheduledProjects.every((p) => collapsedIds[p.id]);
                  if (allCollapsed) setCollapsedIds({});
                  else {
                    const next = {};
                    scheduledProjects.forEach((p) => { next[p.id] = true; });
                    setCollapsedIds(next);
                  }
                }}
                className={`px-3 py-1 rounded-full text-[11px] font-bold border transition ${isDark
                    ? 'bg-white/[0.04] border-white/10 text-zinc-300 hover:bg-white/10'
                    : 'bg-zinc-50 border-zinc-200 text-zinc-700 hover:bg-zinc-100'
                  }`}
              >
                {scheduledProjects.every((p) => collapsedIds[p.id]) ? 'Expand All' : 'Collapse All'}
              </button>
            )}

            {/* 2w / 6w Switch */}
            <div className={`inline-flex p-0.5 rounded-full border ${isDark ? 'bg-white/[0.04] border-white/10' : 'bg-zinc-100 border-zinc-200'}`}>
              {[2, 6].map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => setRangeWeeks(w)}
                  className={`px-3 py-1 rounded-full text-[11px] font-bold transition ${rangeWeeks === w
                      ? isDark
                        ? 'bg-white text-zinc-950 shadow-sm'
                        : 'bg-zinc-900 text-white shadow-sm'
                      : muted
                    }`}
                >
                  {w} weeks
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Project Quick-Focus Bar (segregate / focus on one project at a time) */}
        {scheduledProjects.length > 1 && (
          <div className={`px-5 py-2.5 border-b flex items-center gap-2 flex-wrap ${hairline} ${isDark ? 'bg-white/[0.015]' : 'bg-zinc-50/70'}`}>
            <span className={`text-[10px] font-bold uppercase tracking-wider mr-1 ${muted}`}>Projects:</span>
            <button
              type="button"
              onClick={() => setProjectFilter('ALL')}
              className={`px-3 py-1 rounded-full text-[11px] font-bold border transition ${projectFilter === 'ALL'
                  ? isDark
                    ? 'bg-white text-zinc-950 border-white'
                    : 'bg-zinc-900 text-white border-zinc-900'
                  : isDark
                    ? 'bg-white/[0.03] border-white/10 text-zinc-300 hover:bg-white/10'
                    : 'bg-white border-zinc-200 text-zinc-600'
                }`}
            >
              All ({scheduledProjects.length})
            </button>
            {scheduledProjects.map((p) => {
              const active = projectFilter === p.id;
              const pPct = p.totalCount > 0 ? Math.round((p.doneCount / p.totalCount) * 100) : Number(p.progress || 0);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setProjectFilter(active ? 'ALL' : p.id)}
                  style={active ? { backgroundColor: p.palette.solid, borderColor: p.palette.solid, color: '#fff' } : { borderColor: p.palette.border }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold border transition ${active
                      ? 'shadow-sm'
                      : isDark
                        ? 'bg-white/[0.02] text-zinc-200 hover:bg-white/[0.06]'
                        : 'bg-white text-zinc-700 hover:bg-zinc-100'
                    }`}
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: active ? '#fff' : p.palette.dot }}
                  />
                  <span>{p.brand}</span>
                  <span className="text-[10px] opacity-80 font-mono">{pPct}%</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Standalone Project Timeline Cards (each project is its own independent board) */}
      <div className="space-y-6">
        {scheduledProjects.filter((p) => projectFilter === 'ALL' || p.id === projectFilter).length === 0 ? (
          <div className={`p-10 rounded-3xl border text-center text-xs ${cardBg} ${muted}`}>
            No tech projects to display on the timeline yet.
          </div>
        ) : (
          scheduledProjects
            .filter((p) => projectFilter === 'ALL' || p.id === projectFilter)
            .map((proj, pIdx) => {
              const isCollapsed = Boolean(collapsedIds[proj.id]);
              const summaryCoords = getBarCoords(proj.projStart, proj.projEnd);
              const totalSpanDays = Math.max(1, diffDays(proj.projStart, proj.projEnd) + 1);
              const visibleMilestones = personFilter === 'ALL'
                ? proj.milestones
                : proj.milestones.filter((m) => String(m.assignee || '').toLowerCase() === personFilter.toLowerCase());
              const pct = proj.totalCount > 0 ? Math.round((proj.doneCount / proj.totalCount) * 100) : Number(proj.progress || 0);

              return (
                <div
                  key={proj.id}
                  style={{ borderColor: proj.palette.border }}
                  className={`rounded-3xl border overflow-hidden shadow-xl transition-all ${cardBg}`}
                >
                  {/* Standalone Project Header Strip */}
                  <div
                    style={{ backgroundColor: proj.palette.soft, borderBottomColor: proj.palette.border }}
                    className="timeline-project-heading px-5 py-3.5 border-b flex flex-wrap items-center justify-between gap-3"
                  >
                    <button
                      type="button"
                      onClick={() => setCollapsedIds((p) => ({ ...p, [proj.id]: !p[proj.id] }))}
                      className="flex items-center gap-3 text-left min-w-0"
                    >
                      <span
                        style={{ backgroundColor: proj.palette.solid }}
                        className="w-7 h-7 rounded-xl text-white text-[11px] font-black flex items-center justify-center shrink-0 shadow-sm font-mono"
                      >
                        {String(pIdx + 1).padStart(2, '0')}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-sm font-extrabold tracking-tight">{proj.projectName}</h3>
                          <span
                            style={{ backgroundColor: proj.palette.solid }}
                            className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider text-white"
                          >
                            {proj.brand}
                          </span>
                          {proj.stage && (
                            <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase border ${isDark ? 'bg-black/30 border-white/15 text-zinc-200' : 'bg-white/80 border-zinc-300 text-zinc-700'}`}>
                              {proj.stage}
                            </span>
                          )}
                        </div>
                        <p className={`text-[11px] mt-0.5 ${muted}`}>
                          {proj.doneCount}/{proj.totalCount} milestones done · {totalSpanDays} days span · {fmtShort(proj.projStart)} – {fmtShort(proj.projEnd)}
                        </p>
                      </div>
                    </button>

                    <div className="flex items-center gap-3 shrink-0">
                      {canManage && onOpenAIRoadmap && (
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); onOpenAIRoadmap(proj); }}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-bold border transition ${isDark
                              ? 'bg-indigo-500/15 hover:bg-indigo-500/25 border-indigo-500/35 text-indigo-300'
                              : 'bg-indigo-50 hover:bg-indigo-100 border-indigo-200 text-indigo-700'
                            }`}
                          title="Generate an editable AI roadmap for this project"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">AI Roadmap</span>
                        </button>
                      )}
                      <div className="w-24 hidden sm:block">
                        <div className="flex items-center justify-between text-[10px] font-mono font-bold mb-1">
                          <span className={muted}>Progress</span>
                          <span style={{ color: proj.palette.text }}>{pct}%</span>
                        </div>
                        <div className={`w-full h-1.5 rounded-full overflow-hidden ${isDark ? 'bg-black/35' : 'bg-black/10'}`}>
                          <div className="h-full rounded-full transition-all duration-300" style={{ width: `${pct}%`, backgroundColor: proj.palette.dot }} />
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setCollapsedIds((p) => ({ ...p, [proj.id]: !p[proj.id] }))}
                        className={`p-1.5 rounded-xl border transition ${isDark ? 'bg-black/25 border-white/10 hover:bg-black/40' : 'bg-white/80 border-zinc-300 hover:bg-white'}`}
                        title={isCollapsed ? 'Expand project' : 'Collapse project'}
                      >
                        {isCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {/* Mobile-Native Timeline (< md): Mini Gantt Strips (default) + Scrollable Gantt Toggle */}
                  {!isCollapsed && (() => {
                    const spanDays = Math.max(1, diffDays(proj.projStart, proj.projEnd) + 1);
                    const projTodayPct = ((diffDays(proj.projStart, todayUtc) + 0.5) / spanDays) * 100;
                    const getMiniCoords = (s, e) => {
                      const left = Math.max(0, Math.min(96, (diffDays(proj.projStart, s) / spanDays) * 100));
                      const rawW = ((Math.max(0, diffDays(s, e)) + 1) / spanDays) * 100;
                      return { left, width: Math.max(6, Math.min(100 - left, rawW)) };
                    };

                    return (
                      <div className="timeline-milestones md:hidden">
                        {/* Mobile Sub-bar: Progress + Strips | Gantt Toggle */}
                        <div className={`px-4 py-2 border-b flex items-center justify-between gap-2 ${hairline} ${isDark ? 'bg-black/20' : 'bg-zinc-50'}`}>
                          <span className={`text-[10px] font-bold uppercase tracking-wider ${muted}`}>
                            Progress <span className="font-mono text-indigo-400 ml-1">{pct}%</span>
                          </span>
                          <div className={`inline-flex items-center p-0.5 rounded-full border ${isDark ? 'bg-black/35 border-white/10' : 'bg-white border-zinc-200'}`}>
                            <button
                              type="button"
                              onClick={() => setMobileViewMode('strips')}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold transition-colors ${
                                mobileViewMode === 'strips'
                                  ? 'bg-indigo-500 text-white shadow-sm'
                                  : muted
                              }`}
                            >
                              <List className="w-3 h-3" />
                              <span>Strips</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setMobileViewMode('gantt');
                                setTimeout(() => {
                                  const el = mobileScrollRefs.current[proj.id];
                                  if (el && todayPct >= 0 && todayPct <= 100) {
                                    el.scrollLeft = Math.max(0, (el.scrollWidth * todayPct) / 100 - el.clientWidth * 0.35);
                                  }
                                }, 40);
                              }}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold transition-colors ${
                                mobileViewMode === 'gantt'
                                  ? 'bg-indigo-500 text-white shadow-sm'
                                  : muted
                              }`}
                            >
                              <GanttChart className="w-3 h-3" />
                              <span>Gantt</span>
                            </button>
                          </div>
                        </div>

                        {visibleMilestones.length === 0 ? (
                          <div className={`px-4 py-6 text-center text-xs ${muted}`}>
                            No milestones match this filter.
                          </div>
                        ) : mobileViewMode === 'strips' ? (
                          /* Option 3: Zero-scroll Mini Gantt Strips */
                          <div className={`divide-y ${isDark ? 'divide-white/[0.06]' : 'divide-zinc-200/70'}`}>
                            {visibleMilestones.map((m) => {
                              const st = m.status || (m.done ? 'done' : 'todo');
                              const coords = getMiniCoords(m.startDate, m.endDate);
                              const barColor =
                                st === 'done'
                                  ? '#10b981'
                                  : st === 'in_progress'
                                    ? proj.palette.solid
                                    : isDark ? 'rgba(161,161,170,0.45)' : 'rgba(113,113,122,0.45)';
                              const statusBadge =
                                st === 'done'
                                  ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                                  : st === 'in_progress'
                                    ? 'bg-indigo-500/15 text-indigo-400 border-indigo-500/30'
                                    : 'bg-zinc-500/15 text-zinc-400 border-zinc-500/25';
                              const statusText = st === 'done' ? 'Done' : st === 'in_progress' ? 'Live' : 'To Do';

                              return (
                                <div key={m.id} className="milestone-row px-4 py-3 space-y-2">
                                  <div className="flex items-start justify-between gap-2.5">
                                    <div className="flex items-start gap-2.5 min-w-0">
                                      <button
                                        type="button"
                                        disabled={!canManage}
                                        onClick={() => canManage && handleCycleStatus(proj, m)}
                                        className={`mt-0.5 w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${st === 'done'
                                          ? 'bg-emerald-500 border-emerald-500 text-white'
                                          : st === 'in_progress'
                                            ? 'border-indigo-400 bg-indigo-500/20'
                                            : 'border-zinc-500'
                                          }`}
                                        title="Cycle status"
                                      >
                                        {st === 'done' && <CheckCircle2 className="w-3 h-3" />}
                                      </button>
                                      <div className="min-w-0">
                                        <div className={`text-xs font-bold leading-snug ${st === 'done' ? 'line-through opacity-60' : ''}`}>
                                          {m.label || m.title}
                                        </div>
                                        <div className={`text-[10px] mt-0.5 ${muted}`}>
                                          {m.assignee || 'Team'} · {m.startDate ? fmtShort(m.startDate) : ''} – {m.endDate ? fmtShort(m.endDate) : ''}
                                        </div>
                                      </div>
                                    </div>
                                    <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold border whitespace-nowrap shrink-0 ${statusBadge}`}>
                                      {statusText}
                                    </span>
                                  </div>

                                  {/* Full-width mini Gantt bar with shared Today line */}
                                  <div className={`relative h-2 rounded-full overflow-hidden ${isDark ? 'bg-white/[0.06]' : 'bg-zinc-200/80'}`}>
                                    {projTodayPct >= 0 && projTodayPct <= 100 && (
                                      <div
                                        style={{ left: `${projTodayPct}%` }}
                                        className={`absolute top-0 bottom-0 w-px z-10 pointer-events-none ${isDark ? 'bg-white/65' : 'bg-zinc-900/60'}`}
                                      />
                                    )}
                                    <div
                                      style={{
                                        left: `${coords.left}%`,
                                        width: `${coords.width}%`,
                                        backgroundColor: barColor
                                      }}
                                      className="absolute top-0 bottom-0 rounded-full transition-all duration-300"
                                    />
                                  </div>
                                </div>
                              );
                            })}
                            <div className={`px-4 py-2 flex items-center justify-between text-[10px] font-mono ${muted}`}>
                              <span>{fmtShort(proj.projStart)}</span>
                              {projTodayPct >= 0 && projTodayPct <= 100 && (
                                <span className={`font-sans font-bold ${isDark ? 'text-zinc-200' : 'text-zinc-800'}`}>▲ Today</span>
                              )}
                              <span>{fmtShort(proj.projEnd)}</span>
                            </div>
                          </div>
                        ) : (
                          /* Option 1: Horizontally Scrollable Gantt with Week Ruler & Today Line */
                          <div
                            ref={(el) => { mobileScrollRefs.current[proj.id] = el; }}
                            className="overflow-x-auto pb-2"
                            style={{ WebkitOverflowScrolling: 'touch' }}
                          >
                            <div className="min-w-[680px]">
                              {/* Week Ruler */}
                              <div className={`relative h-8 border-b ${hairline} flex items-center ${isDark ? 'bg-black/15' : 'bg-zinc-50/80'}`}>
                                {weekTicks.map((tick) => (
                                  <div
                                    key={tick.label}
                                    style={{ left: `${tick.pct}%` }}
                                    className={`absolute top-2 pl-1.5 text-[10px] font-bold whitespace-nowrap ${muted}`}
                                  >
                                    {tick.label}
                                  </div>
                                ))}
                                {todayPct >= 0 && todayPct <= 100 && (
                                  <div
                                    style={{ left: `${todayPct}%` }}
                                    className="absolute bottom-0 -translate-x-1/2 translate-y-1/2 z-20 px-1.5 py-0.5 rounded-full bg-white text-zinc-950 text-[9px] font-black shadow-md"
                                  >
                                    {todayUtc.getUTCDate()}
                                  </div>
                                )}
                              </div>

                              {/* Gantt Tracks */}
                              <div className={`relative divide-y ${isDark ? 'divide-white/[0.05]' : 'divide-zinc-200/60'}`}>
                                {/* Grid lines + Today vertical line */}
                                {weekTicks.map((tick) => (
                                  <div
                                    key={`grid-${tick.label}`}
                                    style={{ left: `${tick.pct}%` }}
                                    className={`absolute top-0 bottom-0 border-l pointer-events-none ${isDark ? 'border-white/[0.04]' : 'border-zinc-200/70'}`}
                                  />
                                ))}
                                {todayPct >= 0 && todayPct <= 100 && (
                                  <div
                                    style={{ left: `${todayPct}%` }}
                                    className="absolute top-0 bottom-0 w-px bg-white/50 z-10 pointer-events-none"
                                  />
                                )}

                                {/* Overall Timeline Span Pill */}
                                <div
                                  ref={(el) => { mobileTrackRefs.current[proj.id] = el; }}
                                  className="relative h-9 flex items-center"
                                >
                                  <div
                                    style={{
                                      left: `${summaryCoords.leftPct}%`,
                                      width: `${Math.max(10, summaryCoords.widthPct)}%`,
                                      borderColor: proj.palette.border,
                                      backgroundColor: proj.palette.soft
                                    }}
                                    className="absolute h-5 rounded-full border"
                                  />
                                  <span
                                    style={{
                                      left: `${Math.max(2, summaryCoords.leftPct)}%`,
                                      color: proj.palette.text
                                    }}
                                    className="relative z-10 px-2 text-[10px] font-bold whitespace-nowrap pointer-events-none"
                                  >
                                    {proj.doneCount}/{proj.totalCount} done · {totalSpanDays} days
                                  </span>
                                </div>

                                {/* Milestone Bars (full title above bar, draggable/resizable pill below) */}
                                {visibleMilestones.map((m) => {
                                  const isDraggingThis = dragState && dragState.projId === proj.id && dragState.mId === m.id;
                                  const activeStart = isDraggingThis ? dragState.curStart : m.startDate;
                                  const activeEnd = isDraggingThis ? dragState.curEnd : m.endDate;
                                  const st = m.status || (m.done ? 'done' : 'todo');
                                  const coords = getBarCoords(activeStart, activeEnd);
                                  const avatarColor = avatarColorMap[String(m.assignee || '').toLowerCase()] || proj.palette.solid;
                                  const barBg =
                                    st === 'done'
                                      ? '#10b981'
                                      : st === 'in_progress'
                                        ? proj.palette.solid
                                        : isDark ? '#1e2235' : '#e4e4e7';
                                  const barText =
                                    st === 'done' || st === 'in_progress'
                                      ? '#ffffff'
                                      : isDark ? '#e4e7ef' : '#27272a';
                                  const labelLeftPct = Math.max(1, Math.min(coords.leftPct, 72));

                                  return (
                                    <div key={m.id} className="relative h-[54px] flex flex-col justify-center">
                                      {coords.visible && (
                                        <>
                                          {/* Readable title positioned right above the bar — never truncated by narrow pills */}
                                          <div
                                            style={{ left: `${labelLeftPct}%` }}
                                            className={`absolute top-1.5 z-10 flex items-center gap-1.5 text-[11px] font-semibold whitespace-nowrap pointer-events-none ${
                                              isDark ? 'text-zinc-200' : 'text-zinc-800'
                                            }`}
                                          >
                                            <span className={st === 'done' ? 'line-through opacity-65' : ''}>
                                              {m.label || m.title}
                                            </span>
                                            <span className={`text-[9px] font-mono ${muted}`}>
                                              {fmtShort(activeStart)}{activeEnd > activeStart ? ` – ${fmtShort(activeEnd)}` : ''}
                                            </span>
                                          </div>

                                          {/* Draggable & resizable bar */}
                                          <div
                                            onPointerDown={(e) => startDrag(e, proj, m, 'move', mobileTrackRefs.current[proj.id])}
                                            onDoubleClick={(e) => {
                                              e.stopPropagation();
                                              if (canManage) handleCycleStatus(proj, m);
                                            }}
                                            style={{
                                              left: `${coords.leftPct}%`,
                                              width: `${Math.max(8, coords.widthPct)}%`,
                                              backgroundColor: barBg,
                                              color: barText,
                                              borderColor: isDraggingThis
                                                ? '#ffffff'
                                                : st === 'todo'
                                                  ? proj.palette.border
                                                  : 'transparent',
                                              touchAction: canManage ? 'none' : 'auto'
                                            }}
                                            className={`absolute bottom-1.5 h-6 rounded-full border px-1 flex items-center gap-1 text-[10px] font-bold shadow-sm ${
                                              canManage ? 'cursor-grab active:cursor-grabbing' : ''
                                            } ${isDraggingThis ? 'z-30 shadow-xl ring-2 ring-white/40 scale-[1.03]' : 'z-10'}`}
                                            title={`${m.label || m.title} (${fmtShort(activeStart)} – ${fmtShort(activeEnd)})`}
                                          >
                                            {canManage && (
                                              <span
                                                onPointerDown={(e) => startDrag(e, proj, m, 'left', mobileTrackRefs.current[proj.id])}
                                                className="w-2.5 h-full -ml-1 cursor-ew-resize shrink-0"
                                                aria-label="Resize start date"
                                              />
                                            )}
                                            <span
                                              style={{ backgroundColor: avatarColor }}
                                              className="w-4 h-4 rounded-full text-white text-[8px] font-black flex items-center justify-center shrink-0"
                                            >
                                              {getInitials(m.assignee || 'T')}
                                            </span>
                                            {canManage && (
                                              <span
                                                onPointerDown={(e) => startDrag(e, proj, m, 'right', mobileTrackRefs.current[proj.id])}
                                                className="w-2.5 h-full -mr-1 ml-auto cursor-ew-resize shrink-0"
                                                aria-label="Resize end date"
                                              />
                                            )}
                                          </div>
                                        </>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {/* Desktop Date Ruler + Timeline Grid (md+) */}
                  <div className="hidden md:block overflow-x-auto">
                    <div className="min-w-[820px]">
                      <div className={`grid grid-cols-[260px_1fr] border-b ${hairline} ${isDark ? 'bg-black/20' : 'bg-zinc-50/80'}`}>
                        <div className={`px-5 py-2 text-[10px] font-bold uppercase tracking-wider ${muted}`}>
                          Milestone
                        </div>
                        <div className="relative h-8 flex items-center">
                          {weekTicks.map((tick) => (
                            <div
                              key={tick.label}
                              style={{ left: `${tick.pct}%` }}
                              className={`absolute top-1.5 text-[10px] font-bold ${muted}`}
                            >
                              {tick.label}
                            </div>
                          ))}
                          {todayPct >= 0 && todayPct <= 100 && (
                            <div
                              style={{ left: `${todayPct}%` }}
                              className="absolute bottom-0 -translate-x-1/2 translate-y-1/2 z-20 px-1.5 py-0.5 rounded-full bg-white text-zinc-950 text-[9px] font-black shadow-md"
                            >
                              {todayUtc.getUTCDate()}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Overall Project Span Row */}
                      <div className={`grid grid-cols-[260px_1fr] items-center min-h-[42px] border-b ${hairline}`}>
                        <div className={`px-5 py-2 text-[10px] font-bold uppercase tracking-wider ${muted}`}>
                          Overall Timeline
                        </div>
                        <div
                          ref={(el) => { trackRefs.current[proj.id] = el; }}
                          className="relative h-10 overflow-hidden"
                        >
                          {weekTicks.map((tick) => (
                            <div
                              key={tick.label}
                              style={{ left: `${tick.pct}%` }}
                              className={`absolute top-0 bottom-0 border-l ${isDark ? 'border-white/[0.04]' : 'border-zinc-200/70'}`}
                            />
                          ))}
                          {todayPct >= 0 && todayPct <= 100 && (
                            <div
                              style={{ left: `${todayPct}%` }}
                              className="absolute top-0 bottom-0 w-px bg-white/50 z-10 pointer-events-none"
                            />
                          )}
                          {summaryCoords.visible && (
                            <div
                              style={{
                                left: `${summaryCoords.leftPct}%`,
                                width: `${summaryCoords.widthPct}%`,
                                backgroundColor: proj.palette.soft,
                                borderColor: proj.palette.border
                              }}
                              className="absolute top-1/2 -translate-y-1/2 h-5 rounded-full border flex items-center px-2.5"
                            >
                              <span
                                className="text-[10px] font-bold whitespace-nowrap truncate"
                                style={{ color: proj.palette.text }}
                              >
                                {proj.doneCount}/{proj.totalCount} done · {totalSpanDays} days
                              </span>
                              <span
                                className="absolute -right-1.5 top-1/2 -translate-y-1/2 w-2.5 h-2.5 rotate-45 rounded-[2px] shadow-sm"
                                style={{ backgroundColor: proj.palette.dot }}
                                title={`Target: ${fmtShort(proj.projEnd)}`}
                              />
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Nested Milestone Rows */}
                      {!isCollapsed && visibleMilestones.map((m) => {
                        const isDragging = dragState && dragState.projId === proj.id && dragState.mId === m.id;
                        const drawStart = isDragging ? dragState.curStart : m.startDate;
                        const drawEnd = isDragging ? dragState.curEnd : m.endDate;
                        const coords = getBarCoords(drawStart, drawEnd);
                        const durationDays = Math.max(1, diffDays(drawStart, drawEnd) + 1);
                        const isLate = !m.done && m.status !== 'done' && drawEnd < todayUtc;
                        const lateDays = isLate ? diffDays(drawEnd, todayUtc) : 0;
                        const avatarBg = avatarColorMap[String(m.assignee || '').toLowerCase()] || proj.palette.dot;

                        return (
                          <div
                            key={m.id}
                            className={`grid grid-cols-[260px_1fr] items-center min-h-[42px] border-t ${isDark ? 'border-white/[0.05]' : 'border-zinc-200/70'} hover:bg-white/[0.025]`}
                          >
                            <div className="pl-10 pr-3 py-1.5 min-w-0 flex items-center gap-2">
                              <span
                                className={`w-3.5 h-3.5 rounded-full flex items-center justify-center text-[8px] font-black shrink-0 ${m.status === 'done'
                                    ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                                    : m.status === 'in_progress'
                                      ? 'border border-white/40 bg-white/10'
                                      : 'border border-zinc-600'
                                  }`}
                              >
                                {m.status === 'done' ? '✓' : ''}
                              </span>
                              <div className={`text-[11px] font-medium truncate ${m.status === 'done' ? 'line-through opacity-50' : ''}`}>
                                {m.label}
                              </div>
                            </div>

                            <div className="relative h-10 overflow-hidden">
                              {/* Vertical Week Gridlines */}
                              {weekTicks.map((tick) => (
                                <div
                                  key={tick.label}
                                  style={{ left: `${tick.pct}%` }}
                                  className={`absolute top-0 bottom-0 border-l ${isDark ? 'border-white/[0.04]' : 'border-zinc-200/70'}`}
                                />
                              ))}

                              {/* Today Line */}
                              {todayPct >= 0 && todayPct <= 100 && (
                                <div
                                  style={{ left: `${todayPct}%` }}
                                  className="absolute top-0 bottom-0 w-px bg-white/40 z-10 pointer-events-none"
                                />
                              )}

                              {/* Draggable Milestone Pill */}
                              {coords.visible && (
                                <div
                                  onPointerDown={(e) => startDrag(e, proj, m, 'move')}
                                  onDoubleClick={() => handleCycleStatus(proj, m)}
                                  title={canManage ? `${m.label} (${fmtShort(drawStart)} – ${fmtShort(drawEnd)}) • Drag to reschedule, edge-drag to resize, double-click to change status` : m.label}
                                  style={{
                                    left: `${coords.leftPct}%`,
                                    width: `${coords.widthPct}%`,
                                    ...(m.status === 'in_progress'
                                      ? { backgroundColor: proj.palette.solid, color: '#ffffff', borderColor: proj.palette.solid }
                                      : m.status === 'done'
                                        ? {
                                          backgroundImage: `repeating-linear-gradient(-45deg, ${proj.palette.soft}, ${proj.palette.soft} 5px, rgba(255,255,255,0.04) 5px, rgba(255,255,255,0.04) 10px)`,
                                          borderColor: proj.palette.border,
                                          color: isDark ? '#d4d4d8' : '#3f3f46'
                                        }
                                        : {
                                          backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : '#f4f4f5',
                                          borderColor: isDragging ? '#ffffff' : proj.palette.border,
                                          color: isDark ? '#e4e4e7' : '#27272a'
                                        })
                                  }}
                                  className={`group absolute top-1/2 -translate-y-1/2 h-7 rounded-full border flex items-center gap-1.5 pl-1 pr-2.5 z-10 ${canManage ? 'cursor-grab active:cursor-grabbing' : 'cursor-default'
                                    } ${isDragging ? 'ring-2 ring-white shadow-xl z-30' : 'hover:brightness-110 transition-shadow'}`}
                                >
                                  {/* Floating Drag Tooltip */}
                                  {isDragging && (
                                    <div className="absolute -top-7 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-white text-zinc-950 text-[10px] font-black whitespace-nowrap shadow-lg pointer-events-none z-40">
                                      {fmtShort(drawStart)} – {fmtShort(drawEnd)} · {durationDays}d
                                    </div>
                                  )}

                                  {/* Left Resize Handle */}
                                  {canManage && (
                                    <div
                                      onPointerDown={(e) => startDrag(e, proj, m, 'left')}
                                      className="absolute left-0 top-0 bottom-0 w-2 cursor-ew-resize rounded-l-full"
                                    />
                                  )}

                                  {/* Assignee Initials Circle */}
                                  <span
                                    className="w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-black text-white shrink-0 shadow-sm"
                                    style={{ backgroundColor: avatarBg }}
                                  >
                                    {getInitials(m.assignee)}
                                  </span>

                                  <span className="text-[10px] font-bold truncate">{m.label}</span>

                                  {isLate && (
                                    <span className="ml-auto px-1.5 py-0.5 rounded-full bg-rose-500/20 text-rose-400 text-[9px] font-black shrink-0">
                                      {lateDays}d late
                                    </span>
                                  )}

                                  {/* Right Resize Handle */}
                                  {canManage && (
                                    <div
                                      onPointerDown={(e) => startDrag(e, proj, m, 'right')}
                                      className="absolute right-0 top-0 bottom-0 w-2 cursor-ew-resize rounded-r-full"
                                    />
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            })
        )}
      </div>

      {/* Compact Legend Footer Card */}
      <div className={`rounded-2xl border px-5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[10px] ${cardBg} ${muted}`}>
        <div className="flex items-center gap-4 flex-wrap">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-2 rounded-full bg-indigo-500" /> In Progress
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-2 rounded-full border border-indigo-400/60" /> Planned / To Do
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="w-3 h-2 rounded-full border border-indigo-400/60"
              style={{ backgroundImage: 'repeating-linear-gradient(-45deg, rgba(99,102,241,0.3), rgba(99,102,241,0.3) 2px, transparent 2px, transparent 4px)' }}
            /> Done
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rotate-45 rounded-[2px] bg-indigo-400" /> Target Milestone
          </span>
        </div>
        <span>Double-click a bar to cycle status · Drag bar to reschedule · Drag edges to resize</span>
      </div>
    </div>
  );
}
