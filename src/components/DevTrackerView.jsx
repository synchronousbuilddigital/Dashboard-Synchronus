import React, { useState, useMemo } from 'react';
import {
  Code2,
  Plus,
  CheckSquare,
  Square,
  ExternalLink,
  GitBranch,
  AlertTriangle,
  Trash2,
  X,
  Calendar,
  User,
  UserPlus,
  MessageSquarePlus,
  Check,
  LayoutGrid,
  GanttChart,
  Sparkles
} from 'lucide-react';
import DevTimelineView from './DevTimelineView';
import AIRoadmapModal from './AIRoadmapModal';

const STAGES = ['PLANNING', 'IN DEV', 'CODE REVIEW', 'QA / TESTING', 'STAGING', 'DEPLOYED'];
const HEALTH_OPTIONS = ['ON TRACK', 'AT RISK', 'BLOCKED'];

export default function DevTrackerView({
  devProjects = [],
  clients = [],
  members = [],
  canManage = false,
  isDark = true,
  searchQuery = '',
  onCreateProject,
  onUpdateProject,
  onAddUpdate,
  onDeleteProject
}) {
  const [brandFilter, setBrandFilter] = useState('ALL');
  const [healthFilter, setHealthFilter] = useState('ALL');
  const [viewMode, setViewMode] = useState('timeline'); // 'timeline' | 'cards'
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [aiRoadmapProject, setAiRoadmapProject] = useState(null);
  const [newMilestoneDrafts, setNewMilestoneDrafts] = useState({});
  const [updateDrafts, setUpdateDrafts] = useState({});
  const [assignMenuProjId, setAssignMenuProjId] = useState(null);
  const [form, setForm] = useState({
    brand: '',
    projectName: '',
    stage: 'PLANNING',
    health: 'ON TRACK',
    techStack: '',
    assignees: [],
    targetDate: '',
    repoUrl: '',
    liveUrl: '',
    blockers: '',
    milestonesText: 'Architecture & DB Schema\nBackend APIs\nFrontend UI\nQA & Testing\nProduction Deploy'
  });

  const brands = useMemo(() => {
    const map = new Map();
    (clients || []).forEach((c) => {
      const s = String(c.name || c.brand || '').trim();
      if (s && !map.has(s.toLowerCase())) map.set(s.toLowerCase(), s);
    });
    devProjects.forEach((p) => {
      const s = String(p.brand || '').trim();
      if (s && !map.has(s.toLowerCase())) map.set(s.toLowerCase(), s);
    });
    return ['ALL', ...Array.from(map.values())];
  }, [devProjects, clients]);

  const q = searchQuery.trim().toLowerCase();
  const filtered = devProjects.filter((p) => {
    if (brandFilter !== 'ALL' && p.brand !== brandFilter) return false;
    if (healthFilter !== 'ALL' && p.health !== healthFilter) return false;
    if (!q) return true;
    return (
      String(p.brand || '').toLowerCase().includes(q) ||
      String(p.projectName || '').toLowerCase().includes(q) ||
      String(p.techStack || '').toLowerCase().includes(q) ||
      String(p.leadDev || '').toLowerCase().includes(q) ||
      String(p.stage || '').toLowerCase().includes(q)
    );
  });

  const avgProgress = devProjects.length > 0
    ? Math.round(devProjects.reduce((s, p) => s + Number(p.progress || 0), 0) / devProjects.length)
    : 0;
  const onTrackCount = devProjects.filter((p) => p.health === 'ON TRACK').length;
  const riskCount = devProjects.filter((p) => p.health === 'AT RISK' || p.health === 'BLOCKED').length;
  const deployedCount = devProjects.filter((p) => p.stage === 'DEPLOYED').length;

  const handleToggleMilestone = (proj, milestoneId) => {
    if (!canManage || !onUpdateProject) return;
    const nextMilestones = (proj.milestones || []).map((m) =>
      m.id === milestoneId ? { ...m, done: !m.done } : m
    );
    const nextProgress = nextMilestones.length > 0
      ? Math.round((nextMilestones.filter((m) => m.done).length / nextMilestones.length) * 100)
      : proj.progress;
    onUpdateProject(proj.id, {
      milestones: nextMilestones,
      progress: nextProgress,
      stage: nextProgress === 100 ? 'DEPLOYED' : proj.stage
    });
  };

  const handleAddMilestone = (proj) => {
    const label = String(newMilestoneDrafts[proj.id] || '').trim();
    if (!label || !canManage || !onUpdateProject) return;
    const nextMilestones = [
      ...(proj.milestones || []),
      { id: `m-${Date.now()}`, label, done: false }
    ];
    const nextProgress = Math.round((nextMilestones.filter((m) => m.done).length / nextMilestones.length) * 100);
    onUpdateProject(proj.id, { milestones: nextMilestones, progress: nextProgress });
    setNewMilestoneDrafts((prev) => ({ ...prev, [proj.id]: '' }));
  };

  const handleToggleAssignee = (proj, memberName) => {
    if (!canManage || !onUpdateProject) return;
    const current = Array.isArray(proj.assignees) && proj.assignees.length > 0
      ? proj.assignees
      : proj.leadDev
      ? String(proj.leadDev).split(',').map((s) => s.trim()).filter(Boolean)
      : [];
    const exists = current.some((n) => n.toLowerCase() === memberName.toLowerCase());
    const next = exists
      ? current.filter((n) => n.toLowerCase() !== memberName.toLowerCase())
      : [...current, memberName];
    onUpdateProject(proj.id, { assignees: next });
  };

  const handlePostDailyUpdate = async (proj) => {
    const note = String(updateDrafts[proj.id] || '').trim();
    if (!note || !onAddUpdate) return;
    setUpdateDrafts((prev) => ({ ...prev, [proj.id]: '' }));
    await onAddUpdate(proj.id, { note });
  };

  const handleSubmitCreate = async (e) => {
    e.preventDefault();
    if (!form.brand.trim() || !form.projectName.trim() || !onCreateProject) return;
    const milestones = form.milestonesText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((label, idx) => ({ id: `m-${Date.now()}-${idx}`, label, done: false }));

    await onCreateProject({
      id: `dev-${Date.now()}`,
      brand: form.brand.trim(),
      projectName: form.projectName.trim(),
      stage: form.stage,
      health: form.health,
      progress: 0,
      techStack: form.techStack.trim(),
      assignees: form.assignees,
      leadDev: form.assignees.join(', '),
      targetDate: form.targetDate.trim(),
      repoUrl: form.repoUrl.trim(),
      liveUrl: form.liveUrl.trim(),
      blockers: form.blockers.trim(),
      milestones,
      dailyUpdates: []
    });
    setShowCreateModal(false);
    setForm({
      brand: '',
      projectName: '',
      stage: 'PLANNING',
      health: 'ON TRACK',
      techStack: '',
      assignees: [],
      targetDate: '',
      repoUrl: '',
      liveUrl: '',
      blockers: '',
      milestonesText: 'Architecture & DB Schema\nBackend APIs\nFrontend UI\nQA & Testing\nProduction Deploy'
    });
  };

  const healthBadge = (h) => {
    if (h === 'ON TRACK') return 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30';
    if (h === 'AT RISK') return 'bg-amber-500/15 text-amber-400 border-amber-500/30';
    return 'bg-rose-500/15 text-rose-400 border-rose-500/30';
  };

  return (
    <div className="space-y-6 animate-in fade-in-50 duration-300">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-[-0.025em] flex items-center gap-2.5">
            <Code2 className="w-7 h-7 text-indigo-400" />
            <span>Tech Development Tracker</span>
          </h1>
          <p className="text-xs text-zinc-400 mt-1">
            Brand-wise engineering progress, sprint milestones, stage, health (RAG), blockers &amp; deployments
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Cards / Timeline Switch */}
          <div className={`inline-flex items-center p-1 rounded-full border ${
            isDark ? 'bg-white/[0.04] border-white/[0.08]' : 'bg-white border-zinc-200 shadow-sm'
          }`}>
            <button
              type="button"
              onClick={() => setViewMode('timeline')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold transition-all ${
                viewMode === 'timeline'
                  ? (isDark ? 'bg-white text-zinc-950' : 'bg-zinc-900 text-white')
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <GanttChart className="w-3.5 h-3.5" />
              <span>Timeline</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold transition-all ${
                viewMode === 'cards'
                  ? (isDark ? 'bg-white text-zinc-950' : 'bg-zinc-900 text-white')
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Cards</span>
            </button>
          </div>

          <div className={`flex items-center p-1 rounded-full border overflow-x-auto ${
            isDark ? 'bg-white/[0.04] border-white/[0.08]' : 'bg-white border-zinc-200 shadow-sm'
          }`}>
            {brands.map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => setBrandFilter(b)}
                className={`px-3 py-1 rounded-full text-xs font-bold whitespace-nowrap transition-all ${
                  brandFilter === b
                    ? (isDark ? 'bg-white text-zinc-950' : 'bg-zinc-900 text-white')
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {b}
              </button>
            ))}
          </div>

          {canManage && (
            <button
              type="button"
              onClick={() => setShowCreateModal(true)}
              className="px-4 py-2 rounded-full text-xs font-bold bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white shadow-lg shadow-indigo-600/25 flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Tech Project</span>
            </button>
          )}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className={`p-5 rounded-3xl border ${isDark ? 'saas-card-dark border-white/[0.08]' : 'saas-card-light border-black/[0.06]'}`}>
          <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">Avg Completion</span>
          <span className="text-2xl font-black mt-1 block text-indigo-400">{avgProgress}%</span>
        </div>
        <div className={`p-5 rounded-3xl border ${isDark ? 'saas-card-dark border-white/[0.08]' : 'saas-card-light border-black/[0.06]'}`}>
          <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">On Track</span>
          <span className="text-2xl font-black mt-1 block text-emerald-400">{onTrackCount}</span>
        </div>
        <div className={`p-5 rounded-3xl border ${isDark ? 'saas-card-dark border-white/[0.08]' : 'saas-card-light border-black/[0.06]'}`}>
          <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">At Risk / Blocked</span>
          <span className="text-2xl font-black mt-1 block text-amber-400">{riskCount}</span>
        </div>
        <div className={`p-5 rounded-3xl border ${isDark ? 'saas-card-dark border-white/[0.08]' : 'saas-card-light border-black/[0.06]'}`}>
          <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">Deployed</span>
          <span className="text-2xl font-black mt-1 block">{deployedCount} <span className="text-xs font-bold text-zinc-400">/ {devProjects.length}</span></span>
        </div>
      </div>

      {/* Health Filter Pills */}
      <div className="flex items-center gap-2">
        {['ALL', ...HEALTH_OPTIONS].map((h) => (
          <button
            key={h}
            type="button"
            onClick={() => setHealthFilter(h)}
            className={`px-3 py-1 rounded-full text-[11px] font-bold border transition-all ${
              healthFilter === h
                ? 'bg-indigo-600 text-white border-indigo-500'
                : isDark
                ? 'bg-white/[0.03] border-white/10 text-zinc-400 hover:text-white'
                : 'bg-white border-zinc-200 text-zinc-600'
            }`}
          >
            {h}
          </button>
        ))}
      </div>

      {/* Timeline or Project Cards Grid */}
      {viewMode === 'timeline' ? (
        <DevTimelineView
          projects={filtered}
          members={members}
          canManage={canManage}
          isDark={isDark}
          onUpdateProject={onUpdateProject}
          onOpenAIRoadmap={(proj) => setAiRoadmapProject(proj)}
        />
      ) : (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {filtered.length === 0 ? (
          <div className={`col-span-full p-12 rounded-3xl border text-center text-xs text-zinc-400 ${
            isDark ? 'saas-card-dark border-white/[0.08]' : 'saas-card-light border-black/[0.06]'
          }`}>
            No tech projects match this filter. Click <strong>New Tech Project</strong> to track one.
          </div>
        ) : (
          filtered.map((proj) => {
            const doneCount = (proj.milestones || []).filter((m) => m.done).length;
            const totalCount = (proj.milestones || []).length;
            return (
              <div
                key={proj.id}
                className={`p-6 rounded-3xl border space-y-4 transition-all ${
                  isDark ? 'saas-card-dark border-white/[0.08]' : 'saas-card-light border-black/[0.06]'
                }`}
              >
                {/* Card Top */}
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-indigo-500/15 text-indigo-400 border border-indigo-500/25 uppercase">
                        {proj.brand}
                      </span>
                      <select
                        value={proj.health}
                        disabled={!canManage}
                        onChange={(e) => onUpdateProject(proj.id, { health: e.target.value })}
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border outline-none cursor-pointer ${healthBadge(proj.health)}`}
                      >
                        {HEALTH_OPTIONS.map((h) => (
                          <option key={h} value={h} className={isDark ? 'bg-[#181924] text-white' : 'bg-white text-zinc-900'}>
                            {h}
                          </option>
                        ))}
                      </select>
                      <select
                        value={proj.stage}
                        disabled={!canManage}
                        onChange={(e) => onUpdateProject(proj.id, { stage: e.target.value })}
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border outline-none cursor-pointer ${
                          isDark ? 'bg-white/5 border-white/10 text-zinc-200' : 'bg-zinc-100 border-zinc-200 text-zinc-800'
                        }`}
                      >
                        {STAGES.map((st) => (
                          <option key={st} value={st} className={isDark ? 'bg-[#181924] text-white' : 'bg-white text-zinc-900'}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </div>
                    <h3 className="text-base font-extrabold tracking-tight">{proj.projectName}</h3>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-xl font-black text-indigo-400 font-mono">{proj.progress}%</span>
                    {canManage && onDeleteProject && (
                      <button
                        type="button"
                        onClick={() => onDeleteProject(proj.id)}
                        className="p-1.5 rounded-xl text-zinc-400 hover:text-rose-500 hover:bg-rose-500/10"
                        title="Delete Project"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Progress Bar */}
                <div>
                  <div className={`w-full h-2.5 rounded-full overflow-hidden ${isDark ? 'bg-white/[0.06]' : 'bg-zinc-200'}`}>
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        proj.progress === 100
                          ? 'bg-gradient-to-r from-emerald-500 to-teal-400'
                          : proj.health === 'BLOCKED'
                          ? 'bg-gradient-to-r from-rose-500 to-orange-500'
                          : 'bg-gradient-to-r from-indigo-500 to-violet-500'
                      }`}
                      style={{ width: `${proj.progress}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-zinc-400 mt-1.5">
                    <span>{doneCount} of {totalCount} milestones completed</span>
                    <div className="flex items-center gap-3 font-mono">
                      {proj.targetDate && (
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3 h-3 text-emerald-400" />
                          {proj.targetDate}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Assigned Developers (Multi-Person) */}
                <div className="relative flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center flex-wrap gap-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 mr-1 flex items-center gap-1">
                      <User className="w-3 h-3 text-indigo-400" />
                      Assigned:
                    </span>
                    {(() => {
                      const assigned = Array.isArray(proj.assignees) && proj.assignees.length > 0
                        ? proj.assignees
                        : proj.leadDev
                        ? String(proj.leadDev).split(',').map((s) => s.trim()).filter(Boolean)
                        : [];
                      if (assigned.length === 0) {
                        return <span className="text-[11px] text-zinc-500 italic">Unassigned</span>;
                      }
                      return assigned.map((person) => (
                        <span
                          key={person}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/15 text-indigo-300 border border-indigo-500/25"
                        >
                          <span className="w-3.5 h-3.5 rounded-full bg-indigo-600 text-white text-[8px] flex items-center justify-center font-extrabold">
                            {person.charAt(0).toUpperCase()}
                          </span>
                          <span>{person}</span>
                        </span>
                      ));
                    })()}
                  </div>

                  {canManage && (
                    <button
                      type="button"
                      onClick={() => setAssignMenuProjId(assignMenuProjId === proj.id ? null : proj.id)}
                      className={`px-2.5 py-1 rounded-full text-[10px] font-bold border inline-flex items-center gap-1 transition-colors ${
                        isDark ? 'bg-white/5 border-white/10 text-zinc-300 hover:bg-white/10' : 'bg-zinc-100 border-zinc-200 text-zinc-700'
                      }`}
                    >
                      <UserPlus className="w-3 h-3 text-indigo-400" />
                      <span>Assign</span>
                    </button>
                  )}

                  {assignMenuProjId === proj.id && (
                    <div className={`absolute right-0 top-8 z-30 w-56 rounded-2xl border shadow-2xl p-2.5 space-y-1 ${
                      isDark ? 'bg-[#181924] border-white/10 text-white' : 'bg-white border-zinc-200 text-zinc-900'
                    }`}>
                      <div className="flex items-center justify-between px-1.5 pb-1.5 border-b border-white/10 text-[10px] font-extrabold uppercase text-zinc-400">
                        <span>Assign People</span>
                        <button type="button" onClick={() => setAssignMenuProjId(null)}>
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                      <div className="max-h-44 overflow-y-auto space-y-1">
                        {members.map((m) => {
                          const assigned = Array.isArray(proj.assignees) && proj.assignees.length > 0
                            ? proj.assignees
                            : proj.leadDev
                            ? String(proj.leadDev).split(',').map((s) => s.trim()).filter(Boolean)
                            : [];
                          const isChecked = assigned.some((n) => n.toLowerCase() === m.name.toLowerCase());
                          return (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() => handleToggleAssignee(proj, m.name)}
                              className={`w-full px-2 py-1.5 rounded-xl text-left text-xs flex items-center justify-between transition-colors ${
                                isChecked ? 'bg-indigo-500/20 text-indigo-300 font-bold' : 'hover:bg-white/5'
                              }`}
                            >
                              <span>{m.name} <span className="text-[10px] text-zinc-500">({m.department})</span></span>
                              {isChecked && <Check className="w-3.5 h-3.5 text-indigo-400" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* Tech Stack & Links */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    {String(proj.techStack || '')
                      .split(',')
                      .map((s) => s.trim())
                      .filter(Boolean)
                      .map((tech) => (
                        <span
                          key={tech}
                          className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-bold ${
                            isDark ? 'bg-white/[0.05] text-zinc-300' : 'bg-zinc-100 text-zinc-700'
                          }`}
                        >
                          {tech}
                        </span>
                      ))}
                  </div>
                  <div className="flex items-center gap-2 text-[11px] font-bold">
                    {proj.repoUrl && (
                      <a
                        href={proj.repoUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-zinc-400 hover:text-white"
                      >
                        <GitBranch className="w-3 h-3" />
                        <span>Repo</span>
                      </a>
                    )}
                    {proj.liveUrl && (
                      <a
                        href={proj.liveUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-emerald-400 hover:underline"
                      >
                        <span>Live</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>

                {/* Interactive Milestones Checklist */}
                <div className={`p-3.5 rounded-2xl border space-y-2 ${
                  isDark ? 'bg-black/25 border-white/5' : 'bg-zinc-50 border-zinc-200/70'
                }`}>
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-zinc-400">
                    Deliverable Milestones
                  </div>
                  <div className="space-y-1.5">
                    {(proj.milestones || []).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        disabled={!canManage}
                        onClick={() => handleToggleMilestone(proj, m.id)}
                        className="w-full flex items-center gap-2 text-left text-xs py-0.5 hover:text-indigo-400 transition-colors disabled:cursor-default"
                      >
                        {m.done ? (
                          <CheckSquare className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        ) : (
                          <Square className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                        )}
                        <span className={m.done ? 'line-through text-zinc-500' : 'font-semibold'}>
                          {m.label}
                        </span>
                      </button>
                    ))}
                  </div>
                  {canManage && (
                    <div className="flex items-center gap-1.5 pt-1">
                      <input
                        type="text"
                        value={newMilestoneDrafts[proj.id] || ''}
                        onChange={(e) => setNewMilestoneDrafts((prev) => ({ ...prev, [proj.id]: e.target.value }))}
                        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleAddMilestone(proj); } }}
                        placeholder="Add milestone..."
                        className={`flex-1 px-2.5 py-1 rounded-xl border text-[11px] outline-none ${
                          isDark ? 'bg-[#12131d] border-white/10 text-white' : 'bg-white border-zinc-200 text-zinc-900'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => handleAddMilestone(proj)}
                        className="px-2.5 py-1 rounded-xl text-[11px] font-bold bg-indigo-600 text-white"
                      >
                        Add
                      </button>
                    </div>
                  )}
                </div>

                {/* Blockers / Notes */}
                {proj.blockers && (
                  <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-300 flex items-start gap-2">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                    <span>{proj.blockers}</span>
                  </div>
                )}

                {/* Daily Updates Log */}
                <div className={`p-3.5 rounded-2xl border space-y-2.5 ${
                  isDark ? 'bg-black/25 border-white/5' : 'bg-zinc-50 border-zinc-200/70'
                }`}>
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                      <MessageSquarePlus className="w-3 h-3 text-emerald-400" />
                      Daily Project Updates ({(proj.dailyUpdates || []).length})
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={updateDrafts[proj.id] || ''}
                      onChange={(e) => setUpdateDrafts((prev) => ({ ...prev, [proj.id]: e.target.value }))}
                      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handlePostDailyUpdate(proj); } }}
                      placeholder="Write today's progress update..."
                      className={`flex-1 px-2.5 py-1.5 rounded-xl border text-[11px] outline-none ${
                        isDark ? 'bg-[#12131d] border-white/10 text-white' : 'bg-white border-zinc-200 text-zinc-900'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => handlePostDailyUpdate(proj)}
                      className="px-3 py-1.5 rounded-xl text-[11px] font-bold bg-emerald-600 hover:bg-emerald-700 text-white shrink-0"
                    >
                      Post
                    </button>
                  </div>

                  {(proj.dailyUpdates || []).length > 0 && (
                    <div className="space-y-1.5 max-h-32 overflow-y-auto pr-1">
                      {(proj.dailyUpdates || []).map((u) => (
                        <div
                          key={u.id}
                          className={`px-2.5 py-2 rounded-xl text-[11px] border ${
                            isDark ? 'bg-[#12131d]/80 border-white/5' : 'bg-white border-zinc-200/70'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-[10px] text-zinc-400 mb-0.5">
                            <span className="font-bold text-indigo-400">{u.author}</span>
                            <span className="font-mono">{u.date}</span>
                          </div>
                          <div className={isDark ? 'text-zinc-200' : 'text-zinc-800'}>{u.note}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
      )}

      {/* AI Project Roadmap Generator Modal */}
      <AIRoadmapModal
        isOpen={Boolean(aiRoadmapProject)}
        project={aiRoadmapProject}
        isDark={isDark}
        onClose={() => setAiRoadmapProject(null)}
        onApplyRoadmap={async (proj, patch) => {
          await onUpdateProject?.(proj.id, {
            milestones: patch.milestones,
            techStack: patch.techStack,
            targetDate: patch.targetDate,
            progress: 0
          });
        }}
      />

      {/* Create Tech Project Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm animate-in fade-in-50">
          <div className={`w-full max-w-lg rounded-3xl border p-6 relative shadow-2xl max-h-[90vh] overflow-y-auto ${
            isDark ? 'bg-[#181924] border-white/10 text-white' : 'bg-white border-zinc-200 text-zinc-900'
          }`}>
            <button
              type="button"
              onClick={() => setShowCreateModal(false)}
              className="absolute right-5 top-5 p-1.5 rounded-full text-zinc-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
            <h2 className="text-xl font-extrabold mb-1">New Tech Project</h2>
            <p className="text-xs text-zinc-400 mb-4">Track brand engineering milestones, stage, and deployment links</p>

            <form onSubmit={handleSubmitCreate} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-zinc-400 mb-1">Brand *</label>
                  <input
                    type="text"
                    list="dev-brand-suggestions"
                    required
                    value={form.brand}
                    onChange={(e) => setForm({ ...form, brand: e.target.value })}
                    placeholder="Select or type brand name"
                    className={`w-full px-3 py-2 rounded-xl border outline-none ${isDark ? 'bg-[#12131d] border-white/10' : 'bg-zinc-50 border-zinc-200'}`}
                  />
                  <datalist id="dev-brand-suggestions">
                    {brands.filter((b) => b !== 'ALL').map((b) => (
                      <option key={b} value={b} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-zinc-400 mb-1">Target Date</label>
                  <input
                    type="text"
                    value={form.targetDate}
                    onChange={(e) => setForm({ ...form, targetDate: e.target.value })}
                    placeholder="dd-mm-yyyy"
                    className={`w-full px-3 py-2 rounded-xl border outline-none ${isDark ? 'bg-[#12131d] border-white/10' : 'bg-zinc-50 border-zinc-200'}`}
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-zinc-400 mb-1.5">Assign Team Members (Select 1 or Multiple)</label>
                <div className="flex flex-wrap gap-1.5">
                  {members.map((m) => {
                    const selected = form.assignees.includes(m.name);
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() =>
                          setForm((prev) => ({
                            ...prev,
                            assignees: selected
                              ? prev.assignees.filter((n) => n !== m.name)
                              : [...prev.assignees, m.name]
                          }))
                        }
                        className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition-all ${
                          selected
                            ? 'bg-indigo-600 text-white border-indigo-500'
                            : isDark
                            ? 'bg-[#12131d] border-white/10 text-zinc-300'
                            : 'bg-zinc-100 border-zinc-200 text-zinc-700'
                        }`}
                      >
                        {selected ? '✓ ' : ''}{m.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-zinc-400 mb-1">Project Name *</label>
                <input
                  type="text"
                  required
                  value={form.projectName}
                  onChange={(e) => setForm({ ...form, projectName: e.target.value })}
                  placeholder="e.g. Storefront v2 & Checkout API"
                  className={`w-full px-3 py-2 rounded-xl border outline-none ${isDark ? 'bg-[#12131d] border-white/10' : 'bg-zinc-50 border-zinc-200'}`}
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-zinc-400 mb-1">Stage</label>
                  <select
                    value={form.stage}
                    onChange={(e) => setForm({ ...form, stage: e.target.value })}
                    className={`w-full px-3 py-2 rounded-xl border outline-none ${isDark ? 'bg-[#12131d] border-white/10' : 'bg-zinc-50 border-zinc-200'}`}
                  >
                    {STAGES.map((st) => <option key={st} value={st}>{st}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-zinc-400 mb-1">Health</label>
                  <select
                    value={form.health}
                    onChange={(e) => setForm({ ...form, health: e.target.value })}
                    className={`w-full px-3 py-2 rounded-xl border outline-none ${isDark ? 'bg-[#12131d] border-white/10' : 'bg-zinc-50 border-zinc-200'}`}
                  >
                    {HEALTH_OPTIONS.map((h) => <option key={h} value={h}>{h}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-zinc-400 mb-1">Target Date</label>
                  <input
                    type="text"
                    value={form.targetDate}
                    onChange={(e) => setForm({ ...form, targetDate: e.target.value })}
                    placeholder="dd-mm-yyyy"
                    className={`w-full px-3 py-2 rounded-xl border outline-none ${isDark ? 'bg-[#12131d] border-white/10' : 'bg-zinc-50 border-zinc-200'}`}
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-zinc-400 mb-1">Tech Stack (comma separated)</label>
                <input
                  type="text"
                  value={form.techStack}
                  onChange={(e) => setForm({ ...form, techStack: e.target.value })}
                  placeholder="React, Node.js, PostgreSQL"
                  className={`w-full px-3 py-2 rounded-xl border outline-none ${isDark ? 'bg-[#12131d] border-white/10' : 'bg-zinc-50 border-zinc-200'}`}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-zinc-400 mb-1">GitHub Repo URL</label>
                  <input
                    type="url"
                    value={form.repoUrl}
                    onChange={(e) => setForm({ ...form, repoUrl: e.target.value })}
                    placeholder="https://github.com/..."
                    className={`w-full px-3 py-2 rounded-xl border outline-none ${isDark ? 'bg-[#12131d] border-white/10' : 'bg-zinc-50 border-zinc-200'}`}
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-zinc-400 mb-1">Staging / Live URL</label>
                  <input
                    type="url"
                    value={form.liveUrl}
                    onChange={(e) => setForm({ ...form, liveUrl: e.target.value })}
                    placeholder="https://..."
                    className={`w-full px-3 py-2 rounded-xl border outline-none ${isDark ? 'bg-[#12131d] border-white/10' : 'bg-zinc-50 border-zinc-200'}`}
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-zinc-400 mb-1">Milestones (one per line)</label>
                <textarea
                  rows={4}
                  value={form.milestonesText}
                  onChange={(e) => setForm({ ...form, milestonesText: e.target.value })}
                  className={`w-full px-3 py-2 rounded-xl border outline-none ${isDark ? 'bg-[#12131d] border-white/10' : 'bg-zinc-50 border-zinc-200'}`}
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-zinc-400 mb-1">Blockers / Notes</label>
                <input
                  type="text"
                  value={form.blockers}
                  onChange={(e) => setForm({ ...form, blockers: e.target.value })}
                  placeholder="Optional blockers or dependencies..."
                  className={`w-full px-3 py-2 rounded-xl border outline-none ${isDark ? 'bg-[#12131d] border-white/10' : 'bg-zinc-50 border-zinc-200'}`}
                />
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-2xl text-xs font-extrabold uppercase tracking-wider bg-indigo-600 hover:bg-indigo-700 text-white shadow-lg"
              >
                Create Tech Project
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
