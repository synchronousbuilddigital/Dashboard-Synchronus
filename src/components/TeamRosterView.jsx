import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Users,
  UserCheck,
  TrendingUp,
  CheckSquare,
  Plus,
  MoreHorizontal,
  List,
  LayoutGrid,
  Shield,
  Trash2,
  X,
  ArrowUpRight,
  Mail,
  Briefcase,
  ChevronRight,
  ClipboardList
} from 'lucide-react';
import SlidingTabs from './SlidingTabs';
import AnimatedNumber from './AnimatedNumber';

function formatTitleCase(value) {
  if (!value) return '';
  return String(value)
    .toLowerCase()
    .split(/([,\s/]+)/)
    .map((part) => (part.match(/[a-z]/) ? part.charAt(0).toUpperCase() + part.slice(1) : part))
    .join('');
}

function getPerformanceStroke(rate) {
  const n = Number(rate) || 0;
  if (n >= 75) return '#10b981'; // emerald-500
  if (n >= 40) return '#6366f1'; // indigo-500
  if (n > 0) return '#f59e0b'; // amber-500
  return '#71717a'; // zinc-500
}

function getPerformanceTextClass(rate, isDark) {
  const n = Number(rate) || 0;
  if (n >= 75) return isDark ? 'text-emerald-400' : 'text-emerald-600';
  if (n >= 40) return isDark ? 'text-indigo-400' : 'text-indigo-600';
  if (n > 0) return isDark ? 'text-amber-400' : 'text-amber-600';
  return isDark ? 'text-zinc-400' : 'text-zinc-500';
}

function PerformanceRing({ value = 0, size = 54, strokeWidth = 4.5, isDark = true }) {
  const pct = Math.max(0, Math.min(100, Number(value) || 0));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (pct / 100) * circumference;
  const strokeColor = getPerformanceStroke(pct);

  return (
    <div className="relative inline-flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={isDark ? 'rgba(255,255,255,0.08)' : 'rgba(24,24,27,0.08)'}
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 600ms cubic-bezier(0.22, 1, 0.36, 1)' }}
        />
      </svg>
      <span className={`absolute text-[11px] font-bold tabular-nums ${isDark ? 'text-zinc-100' : 'text-zinc-900'}`}>
        {pct}%
      </span>
    </div>
  );
}

function matchesFilter(member, filterId) {
  if (filterId === 'all') return true;
  const dept = String(member.department || '').toLowerCase();
  const role = String(member.role || '').toLowerCase();
  if (filterId === 'tech') return dept.includes('tech') || dept.includes('dev') || dept.includes('engineer');
  if (filterId === 'marketing') return dept.includes('marketing');
  if (filterId === 'social') return dept.includes('social') || dept.includes('content');
  if (filterId === 'interns') return role.includes('intern');
  return true;
}

export default function TeamRosterView({
  members = [],
  filteredMembers = [],
  attendance = [],
  currentUser,
  isDark = true,
  onOpenMemberModal,
  onDeleteMember,
  onOpenTaskModal,
  navigateToTab
}) {
  const [viewMode, setViewMode] = useState('list');
  const [filterId, setFilterId] = useState('all');
  const [selectedMemberId, setSelectedMemberId] = useState(null);
  const [openMenuId, setOpenMenuId] = useState(null);
  const menuContainerRef = useRef(null);

  const isAdmin = currentUser?.role === 'ADMIN';

  // Close overflow menu on outside click or Escape
  useEffect(() => {
    const handlePointer = (e) => {
      if (openMenuId && menuContainerRef.current && !menuContainerRef.current.contains(e.target)) {
        setOpenMenuId(null);
      }
    };
    const handleKey = (e) => {
      if (e.key === 'Escape') {
        setOpenMenuId(null);
        setSelectedMemberId(null);
      }
    };
    document.addEventListener('mousedown', handlePointer);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handlePointer);
      document.removeEventListener('keydown', handleKey);
    };
  }, [openMenuId]);

  const getAttendanceStatus = (memberName) => {
    const att = attendance.find(
      (a) => String(a.name || '').toLowerCase() === String(memberName || '').toLowerCase()
    );
    return att?.status || 'ABSENT';
  };

  // Team-wide KPIs from full filteredMembers (respecting RBAC scoping from parent)
  const kpis = useMemo(() => {
    const total = filteredMembers.length;
    const present = filteredMembers.filter((m) => getAttendanceStatus(m.name) === 'PRESENT').length;
    const avgPerf =
      total > 0
        ? Math.round(filteredMembers.reduce((sum, m) => sum + (Number(m.performanceRate) || 0), 0) / total)
        : 0;
    const activeTasks = filteredMembers.reduce((sum, m) => sum + (Number(m.activeTasks) || 0), 0);
    return { total, present, avgPerf, activeTasks };
  }, [filteredMembers, attendance]);

  const filterTabs = useMemo(() => {
    const defs = [
      { id: 'all', label: 'All' },
      { id: 'tech', label: 'Tech' },
      { id: 'marketing', label: 'Marketing' },
      { id: 'social', label: 'Social Media' },
      { id: 'interns', label: 'Interns' }
    ];
    return defs
      .map((d) => ({
        ...d,
        badge: filteredMembers.filter((m) => matchesFilter(m, d.id)).length
      }))
      .filter((d) => d.id === 'all' || d.badge > 0);
  }, [filteredMembers]);

  // Reset filter if current tab disappears due to search or data update
  useEffect(() => {
    if (!filterTabs.some((t) => t.id === filterId)) {
      setFilterId('all');
    }
  }, [filterTabs, filterId]);

  const visibleMembers = useMemo(
    () => filteredMembers.filter((m) => matchesFilter(m, filterId)),
    [filteredMembers, filterId]
  );

  const selectedMember = useMemo(
    () => members.find((m) => m.id === selectedMemberId) || null,
    [members, selectedMemberId]
  );

  const surfaceCls = isDark
    ? 'bg-[#141724]/90 border-white/[0.08]'
    : 'bg-white border-zinc-200/80 shadow-sm';
  const mutedText = isDark ? 'text-zinc-400' : 'text-zinc-500';
  const hairline = isDark ? 'border-white/[0.07]' : 'border-zinc-200/70';

  const renderOverflowMenu = (m, alignClass = 'right-0') => {
    const isOpen = openMenuId === m.id;
    return (
      <div className="relative" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          onClick={() => setOpenMenuId(isOpen ? null : m.id)}
          className={`p-1.5 rounded-lg transition-colors ${
            isOpen
              ? isDark
                ? 'bg-white/10 text-white'
                : 'bg-zinc-200 text-zinc-900'
              : isDark
              ? 'text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06]'
              : 'text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100'
          }`}
          aria-label={`More actions for ${m.name}`}
        >
          <MoreHorizontal className="w-4 h-4" />
        </button>

        <AnimatePresence>
          {isOpen && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: -4 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: -4 }}
              transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
              className={`absolute ${alignClass} top-full mt-1.5 w-44 rounded-xl border p-1 shadow-2xl z-30 backdrop-blur-xl ${
                isDark
                  ? 'bg-[#1a1d2e]/95 border-white/10 text-zinc-200'
                  : 'bg-white/95 border-zinc-200 text-zinc-800'
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  setOpenMenuId(null);
                  setSelectedMemberId(m.id);
                }}
                className={`w-full px-2.5 py-2 rounded-lg text-xs font-medium flex items-center gap-2 transition-colors ${
                  isDark ? 'hover:bg-white/[0.07]' : 'hover:bg-zinc-100'
                }`}
              >
                <Users className="w-3.5 h-3.5 opacity-70" />
                <span>View Profile</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setOpenMenuId(null);
                  navigateToTab('Tasks', { search: m.name });
                }}
                className={`w-full px-2.5 py-2 rounded-lg text-xs font-medium flex items-center gap-2 transition-colors ${
                  isDark ? 'hover:bg-white/[0.07]' : 'hover:bg-zinc-100'
                }`}
              >
                <ClipboardList className="w-3.5 h-3.5 opacity-70" />
                <span>View Tasks</span>
              </button>
              {isAdmin && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenuId(null);
                      navigateToTab('Access Control', { search: m.name });
                    }}
                    className={`w-full px-2.5 py-2 rounded-lg text-xs font-medium flex items-center gap-2 transition-colors ${
                      isDark ? 'hover:bg-white/[0.07]' : 'hover:bg-zinc-100'
                    }`}
                  >
                    <Shield className="w-3.5 h-3.5 opacity-70" />
                    <span>Access Control</span>
                  </button>
                  <div className={`my-1 border-t ${hairline}`} />
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenuId(null);
                      onDeleteMember(m.id);
                    }}
                    className={`w-full px-2.5 py-2 rounded-lg text-xs font-medium flex items-center gap-2 transition-colors ${
                      isDark
                        ? 'text-rose-400 hover:bg-rose-500/15'
                        : 'text-rose-600 hover:bg-rose-50'
                    }`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete Member</span>
                  </button>
                </>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  };

  return (
    <div ref={menuContainerRef} className="space-y-5 animate-in fade-in-50 duration-300">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">Team Roster</h1>
          <p className={`text-xs mt-1 ${mutedText}`}>
            Performance, active workload, and live availability
          </p>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={onOpenMemberModal}
            className={`px-4 py-2 rounded-full text-xs font-bold shadow-sm flex items-center gap-1.5 transition-transform active:scale-95 ${
              isDark
                ? 'bg-white text-zinc-950 hover:bg-zinc-200'
                : 'bg-zinc-950 text-white hover:bg-zinc-800'
            }`}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Member</span>
          </button>
        )}
      </div>

      {/* Compact KPI Strip */}
      <div className={`rounded-2xl border overflow-hidden ${surfaceCls}`}>
        <div className={`grid grid-cols-2 md:grid-cols-4 divide-y md:divide-y-0 md:divide-x ${isDark ? 'divide-white/[0.06]' : 'divide-zinc-200/70'}`}>
          <div className="px-4 py-3.5 sm:px-5 sm:py-4 flex items-center justify-between gap-3">
            <div>
              <p className={`text-[11px] font-medium ${mutedText}`}>Total Members</p>
              <p className="text-xl sm:text-2xl font-extrabold tracking-tight mt-0.5">
                <AnimatedNumber value={kpis.total} />
              </p>
            </div>
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${isDark ? 'bg-white/[0.05] text-zinc-300' : 'bg-zinc-100 text-zinc-700'}`}>
              <Users className="w-4 h-4" />
            </div>
          </div>

          <div className={`px-4 py-3.5 sm:px-5 sm:py-4 flex items-center justify-between gap-3 border-l md:border-l-0 ${hairline}`}>
            <div>
              <p className={`text-[11px] font-medium ${mutedText}`}>Present Today</p>
              <p className="text-xl sm:text-2xl font-extrabold tracking-tight mt-0.5 flex items-baseline gap-1.5">
                <span className={isDark ? 'text-emerald-400' : 'text-emerald-600'}>
                  <AnimatedNumber value={kpis.present} />
                </span>
                <span className={`text-xs font-medium tabular-nums ${mutedText}`}>/ {kpis.total}</span>
              </p>
            </div>
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${isDark ? 'bg-emerald-500/10 text-emerald-400' : 'bg-emerald-50 text-emerald-600'}`}>
              <UserCheck className="w-4 h-4" />
            </div>
          </div>

          <div className="px-4 py-3.5 sm:px-5 sm:py-4 flex items-center justify-between gap-3">
            <div>
              <p className={`text-[11px] font-medium ${mutedText}`}>Avg Performance</p>
              <p className={`text-xl sm:text-2xl font-extrabold tracking-tight mt-0.5 ${getPerformanceTextClass(kpis.avgPerf, isDark)}`}>
                <AnimatedNumber value={kpis.avgPerf} suffix="%" />
              </p>
            </div>
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${isDark ? 'bg-indigo-500/10 text-indigo-400' : 'bg-indigo-50 text-indigo-600'}`}>
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>

          <div className={`px-4 py-3.5 sm:px-5 sm:py-4 flex items-center justify-between gap-3 border-l md:border-l-0 ${hairline}`}>
            <div>
              <p className={`text-[11px] font-medium ${mutedText}`}>Active Tasks</p>
              <p className="text-xl sm:text-2xl font-extrabold tracking-tight mt-0.5">
                <AnimatedNumber value={kpis.activeTasks} />
              </p>
            </div>
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${isDark ? 'bg-amber-500/10 text-amber-400' : 'bg-amber-50 text-amber-600'}`}>
              <CheckSquare className="w-4 h-4" />
            </div>
          </div>
        </div>
      </div>

      {/* Filter Bar + List/Cards Toggle */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="overflow-x-auto no-scrollbar pb-0.5 -mx-1 px-1">
          <SlidingTabs
            tabs={filterTabs}
            activeId={filterId}
            onChange={setFilterId}
            isDark={isDark}
            size="sm"
            pillClassName={isDark ? 'bg-indigo-500/90' : 'bg-zinc-900'}
            containerClassName={isDark ? 'bg-white/[0.03] border-white/[0.08]' : 'bg-zinc-100/80 border-zinc-200/80'}
          />
        </div>

        <div className="self-start sm:self-auto shrink-0">
          <SlidingTabs
            tabs={[
              { id: 'list', label: 'List', icon: List },
              { id: 'cards', label: 'Cards', icon: LayoutGrid }
            ]}
            activeId={viewMode}
            onChange={setViewMode}
            isDark={isDark}
            size="sm"
            pillClassName={isDark ? 'bg-white/15' : 'bg-white shadow-sm'}
            containerClassName={isDark ? 'bg-white/[0.03] border-white/[0.08]' : 'bg-zinc-100/80 border-zinc-200/80'}
            activeTextClass={isDark ? 'text-white' : 'text-zinc-900'}
          />
        </div>
      </div>

      {/* Empty State */}
      {visibleMembers.length === 0 ? (
        <div className={`rounded-2xl border p-12 text-center ${surfaceCls}`}>
          <Users className={`w-8 h-8 mx-auto mb-3 opacity-40 ${mutedText}`} />
          <p className="text-sm font-bold">No matching team members</p>
          <p className={`text-xs mt-1 ${mutedText}`}>Try clearing your filter or search query.</p>
          {filterId !== 'all' && (
            <button
              type="button"
              onClick={() => setFilterId('all')}
              className={`mt-4 px-3.5 py-1.5 rounded-full text-xs font-bold border transition-colors ${
                isDark
                  ? 'border-white/10 text-zinc-200 hover:bg-white/[0.06]'
                  : 'border-zinc-200 text-zinc-700 hover:bg-zinc-100'
              }`}
            >
              Show All Members
            </button>
          )}
        </div>
      ) : viewMode === 'list' ? (
        /* ======================== */
        /* CLEAN TABLE / LIST VIEW  */
        /* ======================== */
        <div className={`rounded-2xl border overflow-hidden ${surfaceCls}`}>
          {/* Desktop Table Header */}
          <div
            className={`hidden md:grid grid-cols-[minmax(220px,1.8fr)_minmax(150px,1.2fr)_100px_minmax(130px,1fr)_96px_140px] gap-4 px-5 py-3 text-[11px] font-semibold uppercase tracking-wider border-b ${hairline} ${mutedText} ${
              isDark ? 'bg-white/[0.02]' : 'bg-zinc-50/70'
            }`}
          >
            <span>Member</span>
            <span>Role · Department</span>
            <span>Status</span>
            <span>Performance</span>
            <span className="text-right">Tasks / Score</span>
            <span className="text-right">Actions</span>
          </div>

          <div className={`divide-y ${isDark ? 'divide-white/[0.06]' : 'divide-zinc-200/70'}`}>
            {visibleMembers.map((m) => {
              const attStatus = getAttendanceStatus(m.name);
              const isPresent = attStatus === 'PRESENT';
              const perfRate = Number(m.performanceRate) || 0;
              const roleDept = [formatTitleCase(m.role), formatTitleCase(m.department)]
                .filter(Boolean)
                .join(' · ');

              return (
                <div
                  key={m.id}
                  onClick={() => setSelectedMemberId(m.id)}
                  className={`group cursor-pointer transition-colors px-4 py-3.5 md:px-5 md:py-3.5 ${
                    isDark ? 'hover:bg-white/[0.03]' : 'hover:bg-zinc-50/90'
                  }`}
                >
                  {/* Desktop Row Layout */}
                  <div className="hidden md:grid grid-cols-[minmax(220px,1.8fr)_minmax(150px,1.2fr)_100px_minmax(130px,1fr)_96px_140px] gap-4 items-center">
                    {/* Member */}
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="relative shrink-0">
                        <div className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs text-white shadow-sm ${m.avatarBg}`}>
                          {m.avatar}
                        </div>
                        <span
                          title={isPresent ? 'Present today' : formatTitleCase(attStatus)}
                          className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full ring-2 ${
                            isDark ? 'ring-[#141724]' : 'ring-white'
                          } ${isPresent ? 'bg-emerald-500' : 'bg-zinc-500'}`}
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-bold truncate group-hover:text-indigo-400 transition-colors">
                          {m.name}
                        </div>
                        <div className={`text-[11px] truncate ${mutedText}`}>{m.email}</div>
                      </div>
                    </div>

                    {/* Role · Department */}
                    <div className={`text-xs truncate ${mutedText}`}>
                      {roleDept || '—'}
                    </div>

                    {/* Status */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        navigateToTab('Attendance', { search: m.name });
                      }}
                      className="inline-flex items-center gap-1.5 text-xs font-medium hover:underline w-fit"
                    >
                      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${isPresent ? 'bg-emerald-500' : 'bg-zinc-500'}`} />
                      <span className={isPresent ? (isDark ? 'text-emerald-400' : 'text-emerald-600') : mutedText}>
                        {formatTitleCase(attStatus)}
                      </span>
                    </button>

                    {/* Performance */}
                    <div className="flex items-center gap-2.5">
                      <div className={`flex-1 h-1.5 rounded-full overflow-hidden ${isDark ? 'bg-white/[0.08]' : 'bg-zinc-200'}`}>
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${Math.max(0, Math.min(100, perfRate))}%`,
                            backgroundColor: getPerformanceStroke(perfRate)
                          }}
                        />
                      </div>
                      <span className={`text-xs font-bold tabular-nums w-9 text-right ${getPerformanceTextClass(perfRate, isDark)}`}>
                        {perfRate}%
                      </span>
                    </div>

                    {/* Tasks / Score */}
                    <div className="text-right tabular-nums">
                      <span className="text-xs font-bold">{m.activeTasks || 0}</span>
                      <span className={`text-[11px] mx-1 ${mutedText}`}>/</span>
                      <span className={`text-xs font-bold ${isDark ? 'text-emerald-400' : 'text-emerald-600'}`}>
                        {m.score || 0}
                      </span>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => onOpenTaskModal({ assignee: m.name })}
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap ${
                          isDark
                            ? 'bg-white/[0.06] text-zinc-200 hover:bg-indigo-500 hover:text-white'
                            : 'bg-zinc-100 text-zinc-800 hover:bg-zinc-900 hover:text-white'
                        }`}
                      >
                        Assign Task
                      </button>
                      {renderOverflowMenu(m)}
                    </div>
                  </div>

                  {/* Mobile Compact Row Layout */}
                  <div className="md:hidden flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="relative shrink-0">
                        <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-xs text-white ${m.avatarBg}`}>
                          {m.avatar}
                        </div>
                        <span
                          className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full ring-2 ${
                            isDark ? 'ring-[#141724]' : 'ring-white'
                          } ${isPresent ? 'bg-emerald-500' : 'bg-zinc-500'}`}
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-bold truncate">{m.name}</div>
                        <div className={`text-[11px] truncate ${mutedText}`}>{roleDept || m.email}</div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <div className="text-right">
                        <div className={`text-xs font-bold tabular-nums ${getPerformanceTextClass(perfRate, isDark)}`}>
                          {perfRate}%
                        </div>
                        <div className={`text-[10px] tabular-nums ${mutedText}`}>
                          {m.activeTasks || 0} active
                        </div>
                      </div>
                      <ChevronRight className={`w-4 h-4 ${mutedText}`} />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* ======================== */
        /* MINIMAL REDESIGNED CARDS */
        /* ======================== */
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {visibleMembers.map((m) => {
            const attStatus = getAttendanceStatus(m.name);
            const isPresent = attStatus === 'PRESENT';
            const perfRate = Number(m.performanceRate) || 0;
            const roleDept = [formatTitleCase(m.role), formatTitleCase(m.department)]
              .filter(Boolean)
              .join(' · ');

            return (
              <div
                key={m.id}
                onClick={() => setSelectedMemberId(m.id)}
                className={`spotlight-card group rounded-2xl border p-5 flex flex-col h-full cursor-pointer transition-all duration-200 ${
                  isDark
                    ? 'bg-[#141724]/90 border-white/[0.08] hover:border-white/[0.16]'
                    : 'bg-white border-zinc-200/80 shadow-sm hover:shadow-md hover:border-zinc-300'
                }`}
              >
                {/* Top: Avatar + Identity + Overflow Menu */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="relative shrink-0">
                      <div className={`w-11 h-11 rounded-full flex items-center justify-center font-extrabold text-sm text-white shadow-sm ${m.avatarBg}`}>
                        {m.avatar}
                      </div>
                      <span
                        title={isPresent ? 'Present today' : formatTitleCase(attStatus)}
                        className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full ring-2 ${
                          isDark ? 'ring-[#141724]' : 'ring-white'
                        } ${isPresent ? 'bg-emerald-500' : 'bg-zinc-500'}`}
                      />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-[15px] font-bold leading-snug truncate group-hover:text-indigo-400 transition-colors">
                        {m.name}
                      </h3>
                      <p className={`text-xs truncate ${mutedText}`}>
                        {roleDept || m.email}
                      </p>
                    </div>
                  </div>
                  {renderOverflowMenu(m)}
                </div>

                {/* Middle: Ring + Clean Inline Stats */}
                <div className="flex items-center justify-between gap-4 my-5">
                  <div className="flex items-center gap-3">
                    <PerformanceRing value={perfRate} size={56} strokeWidth={4.5} isDark={isDark} />
                    <div>
                      <div className={`text-[11px] font-medium ${mutedText}`}>Performance</div>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span className={`w-1.5 h-1.5 rounded-full ${isPresent ? 'bg-emerald-500' : 'bg-zinc-500'}`} />
                        <span className={`text-[11px] font-medium ${isPresent ? (isDark ? 'text-emerald-400' : 'text-emerald-600') : mutedText}`}>
                          {formatTitleCase(attStatus)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 text-right">
                    <div>
                      <div className="text-lg font-extrabold leading-none tabular-nums">
                        <AnimatedNumber value={m.activeTasks || 0} />
                      </div>
                      <div className={`text-[10px] mt-1 ${mutedText}`}>Active</div>
                    </div>
                    <div className={`h-7 border-l ${hairline}`} />
                    <div>
                      <div className={`text-lg font-extrabold leading-none tabular-nums ${isDark ? 'text-emerald-400' : 'text-emerald-600'}`}>
                        <AnimatedNumber value={m.score || 0} />
                      </div>
                      <div className={`text-[10px] mt-1 ${mutedText}`}>Score</div>
                    </div>
                  </div>
                </div>

                {/* Bottom Action Row */}
                <div
                  className={`mt-auto pt-3.5 border-t flex items-center justify-between gap-2 ${hairline}`}
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={() => onOpenTaskModal({ assignee: m.name })}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                      isDark
                        ? 'bg-white/[0.07] text-zinc-100 hover:bg-indigo-500 hover:text-white'
                        : 'bg-zinc-100 text-zinc-900 hover:bg-zinc-900 hover:text-white'
                    }`}
                  >
                    Assign Task
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedMemberId(m.id)}
                    className={`inline-flex items-center gap-1 text-xs font-medium transition-colors ${
                      isDark ? 'text-zinc-400 hover:text-white' : 'text-zinc-500 hover:text-zinc-900'
                    }`}
                  >
                    <span>Details</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ================================== */}
      {/* MEMBER DETAIL SLIDE-OVER DRAWER    */}
      {/* ================================== */}
      <AnimatePresence>
        {selectedMember && (() => {
          const attStatus = getAttendanceStatus(selectedMember.name);
          const isPresent = attStatus === 'PRESENT';
          const memberTasks = selectedMember.tasks || [];
          const perfRate = Number(selectedMember.performanceRate) || 0;
          const roleDept = [formatTitleCase(selectedMember.role), formatTitleCase(selectedMember.department)]
            .filter(Boolean)
            .join(' · ');

          return (
            <div className="fixed inset-0 z-50 flex justify-end">
              {/* Backdrop */}
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                onClick={() => setSelectedMemberId(null)}
                className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
              />

              {/* Drawer Panel */}
              <motion.aside
                initial={{ x: '100%' }}
                animate={{ x: 0 }}
                exit={{ x: '100%' }}
                transition={{ type: 'spring', damping: 32, stiffness: 320 }}
                className={`relative z-10 w-full max-w-md h-full border-l shadow-2xl flex flex-col ${
                  isDark
                    ? 'bg-[#121521] border-white/10 text-zinc-100'
                    : 'bg-white border-zinc-200 text-zinc-900'
                }`}
              >
                {/* Drawer Header */}
                <div className={`px-6 py-5 border-b flex items-start justify-between gap-4 ${hairline}`}>
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="relative shrink-0">
                      <div className={`w-12 h-12 rounded-full flex items-center justify-center font-extrabold text-base text-white shadow-md ${selectedMember.avatarBg}`}>
                        {selectedMember.avatar}
                      </div>
                      <span
                        className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full ring-2 ${
                          isDark ? 'ring-[#121521]' : 'ring-white'
                        } ${isPresent ? 'bg-emerald-500' : 'bg-zinc-500'}`}
                      />
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-lg font-extrabold leading-tight truncate">
                        {selectedMember.name}
                      </h2>
                      <p className={`text-xs truncate flex items-center gap-1.5 mt-0.5 ${mutedText}`}>
                        <Briefcase className="w-3 h-3 shrink-0" />
                        <span className="truncate">{roleDept || 'Team Member'}</span>
                      </p>
                      <p className={`text-xs truncate flex items-center gap-1.5 mt-0.5 ${mutedText}`}>
                        <Mail className="w-3 h-3 shrink-0" />
                        <span className="truncate">{selectedMember.email}</span>
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedMemberId(null)}
                    className={`p-1.5 rounded-lg transition-colors shrink-0 ${
                      isDark ? 'hover:bg-white/10 text-zinc-400' : 'hover:bg-zinc-100 text-zinc-500'
                    }`}
                    aria-label="Close member details"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Scrollable Body */}
                <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
                  {/* Live Status + Ring */}
                  <div className={`rounded-2xl border p-4 flex items-center justify-between gap-4 ${isDark ? 'bg-white/[0.03] border-white/[0.07]' : 'bg-zinc-50 border-zinc-200/70'}`}>
                    <div className="flex items-center gap-3.5">
                      <PerformanceRing value={perfRate} size={62} strokeWidth={5} isDark={isDark} />
                      <div>
                        <div className="text-xs font-bold">Completion Rate</div>
                        <div className={`text-[11px] mt-0.5 ${mutedText}`}>
                          Based on assigned tasks & delivery
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedMemberId(null);
                        navigateToTab('Attendance', { search: selectedMember.name });
                      }}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border flex items-center gap-1.5 shrink-0 ${
                        isPresent
                          ? isDark
                            ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/25'
                            : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : isDark
                          ? 'bg-white/[0.05] text-zinc-400 border-white/10'
                          : 'bg-zinc-100 text-zinc-600 border-zinc-200'
                      }`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${isPresent ? 'bg-emerald-500' : 'bg-zinc-500'}`} />
                      {formatTitleCase(attStatus)}
                    </button>
                  </div>

                  {/* Quick Stats Grid */}
                  <div className="grid grid-cols-3 gap-2.5">
                    <div className={`rounded-xl border p-3 text-center ${isDark ? 'bg-white/[0.02] border-white/[0.07]' : 'bg-zinc-50 border-zinc-200/70'}`}>
                      <div className="text-lg font-extrabold tabular-nums">
                        <AnimatedNumber value={selectedMember.activeTasks || 0} />
                      </div>
                      <div className={`text-[10px] font-medium mt-0.5 ${mutedText}`}>Active</div>
                    </div>
                    <div className={`rounded-xl border p-3 text-center ${isDark ? 'bg-white/[0.02] border-white/[0.07]' : 'bg-zinc-50 border-zinc-200/70'}`}>
                      <div className={`text-lg font-extrabold tabular-nums ${isDark ? 'text-emerald-400' : 'text-emerald-600'}`}>
                        <AnimatedNumber value={selectedMember.score || 0} />
                      </div>
                      <div className={`text-[10px] font-medium mt-0.5 ${mutedText}`}>Score</div>
                    </div>
                    <div className={`rounded-xl border p-3 text-center ${isDark ? 'bg-white/[0.02] border-white/[0.07]' : 'bg-zinc-50 border-zinc-200/70'}`}>
                      <div className="text-lg font-extrabold tabular-nums">
                        <AnimatedNumber value={memberTasks.length} />
                      </div>
                      <div className={`text-[10px] font-medium mt-0.5 ${mutedText}`}>Total Tasks</div>
                    </div>
                  </div>

                  {/* Recent Tasks */}
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                        Recent Tasks ({memberTasks.length})
                      </h3>
                      {memberTasks.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedMemberId(null);
                            navigateToTab('Tasks', { search: selectedMember.name });
                          }}
                          className="text-[11px] font-semibold text-indigo-400 hover:underline"
                        >
                          Open Board
                        </button>
                      )}
                    </div>

                    {memberTasks.length === 0 ? (
                      <div className={`rounded-xl border p-6 text-center text-xs ${mutedText} ${isDark ? 'bg-white/[0.02] border-white/[0.06]' : 'bg-zinc-50 border-zinc-200/70'}`}>
                        No tasks assigned yet
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {memberTasks.slice(0, 8).map((t, idx) => {
                          const isDone = /done|complete/i.test(t.status || '');
                          return (
                            <div
                              key={t.id || idx}
                              className={`rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-3 ${
                                isDark
                                  ? 'bg-white/[0.02] border-white/[0.07]'
                                  : 'bg-zinc-50/80 border-zinc-200/70'
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="text-xs font-semibold truncate">{t.title}</div>
                                <div className={`text-[10px] font-mono mt-0.5 ${mutedText}`}>
                                  {t.id}
                                </div>
                              </div>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-semibold whitespace-nowrap shrink-0 ${
                                  isDone
                                    ? isDark
                                      ? 'bg-emerald-500/15 text-emerald-400'
                                      : 'bg-emerald-50 text-emerald-700'
                                    : isDark
                                    ? 'bg-indigo-500/15 text-indigo-300'
                                    : 'bg-indigo-50 text-indigo-700'
                                }`}
                              >
                                {formatTitleCase(t.status || 'Pending')}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

                {/* Drawer Footer */}
                <div className={`px-6 py-4 border-t space-y-2.5 ${hairline} ${isDark ? 'bg-white/[0.02]' : 'bg-zinc-50/60'}`}>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const name = selectedMember.name;
                        setSelectedMemberId(null);
                        onOpenTaskModal({ assignee: name });
                      }}
                      className={`flex-1 py-2.5 rounded-xl text-xs font-bold transition-colors ${
                        isDark
                          ? 'bg-white text-zinc-950 hover:bg-zinc-200'
                          : 'bg-zinc-950 text-white hover:bg-zinc-800'
                      }`}
                    >
                      Assign Task
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const name = selectedMember.name;
                        setSelectedMemberId(null);
                        navigateToTab('Tasks', { search: name });
                      }}
                      className={`flex-1 py-2.5 rounded-xl text-xs font-bold border transition-colors ${
                        isDark
                          ? 'border-white/15 text-zinc-100 hover:bg-white/[0.07]'
                          : 'border-zinc-300 text-zinc-800 hover:bg-zinc-100'
                      }`}
                    >
                      View Tasks
                    </button>
                  </div>

                  {isAdmin && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const name = selectedMember.name;
                          setSelectedMemberId(null);
                          navigateToTab('Access Control', { search: name });
                        }}
                        className={`flex-1 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                          isDark
                            ? 'text-indigo-300 hover:bg-indigo-500/15'
                            : 'text-indigo-600 hover:bg-indigo-50'
                        }`}
                      >
                        <Shield className="w-3.5 h-3.5" />
                        <span>Access Control</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const id = selectedMember.id;
                          setSelectedMemberId(null);
                          onDeleteMember(id);
                        }}
                        className={`flex-1 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                          isDark
                            ? 'text-rose-400 hover:bg-rose-500/15'
                            : 'text-rose-600 hover:bg-rose-50'
                        }`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete Member</span>
                      </button>
                    </div>
                  )}
                </div>
              </motion.aside>
            </div>
          );
        })()}
      </AnimatePresence>
    </div>
  );
}
