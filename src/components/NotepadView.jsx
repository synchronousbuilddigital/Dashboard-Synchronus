import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Plus,
  Pin,
  Trash2,
  Search,
  LayoutGrid,
  FileText,
  CheckSquare,
  Lock,
  Check,
  Loader2,
  StickyNote,
  Users,
  Share2,
  X
} from 'lucide-react';
import { api } from '../api/client';

const NOTE_COLORS = {
  slate: {
    dot: '#94a3b8',
    dark: 'bg-[#171821] border-white/10',
    light: 'bg-white border-zinc-200',
    label: 'Default'
  },
  amber: {
    dot: '#f59e0b',
    dark: 'bg-amber-500/10 border-amber-500/25',
    light: 'bg-amber-50 border-amber-200',
    label: 'Amber'
  },
  blue: {
    dot: '#3b82f6',
    dark: 'bg-blue-500/10 border-blue-500/25',
    light: 'bg-blue-50 border-blue-200',
    label: 'Blue'
  },
  emerald: {
    dot: '#10b981',
    dark: 'bg-emerald-500/10 border-emerald-500/25',
    light: 'bg-emerald-50 border-emerald-200',
    label: 'Green'
  },
  rose: {
    dot: '#f43f5e',
    dark: 'bg-rose-500/10 border-rose-500/25',
    light: 'bg-rose-50 border-rose-200',
    label: 'Rose'
  },
  violet: {
    dot: '#8b5cf6',
    dark: 'bg-violet-500/10 border-violet-500/25',
    light: 'bg-violet-50 border-violet-200',
    label: 'Violet'
  }
};

export default function NotepadView({ isDark = true, currentUser, members = [] }) {
  const [notes, setNotes] = useState([]);
  const [teamUsers, setTeamUsers] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [viewMode, setViewMode] = useState('split'); // 'split' | 'board'
  const [filterScope, setFilterScope] = useState('all'); // 'all' | 'private' | 'shared'
  const [shareOpen, setShareOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [saveState, setSaveState] = useState('saved'); // 'saved' | 'saving' | 'error'
  const saveTimerRef = useRef(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      api.getNotes(),
      api.getNoteTeam().catch(() => [])
    ])
      .then(([list, team]) => {
        if (!active) return;
        const arr = Array.isArray(list) ? list : [];
        setNotes(arr);
        const apiTeam = Array.isArray(team) ? team : [];
        if (apiTeam.length > 0) {
          setTeamUsers(apiTeam);
        } else {
          // Fallback to already-loaded members if backend hasn't restarted yet
          const fallback = (members || [])
            .filter((m) => m.id !== currentUser?.id)
            .map((m) => ({
              id: m.id,
              name: m.name,
              email: m.email || '',
              role: m.role || 'MEMBER',
              department: m.department || '',
              avatar: m.avatar || String(m.name || 'U').charAt(0).toUpperCase(),
              avatarBg: m.avatarBg || 'bg-indigo-600'
            }));
          setTeamUsers(fallback);
        }
        setActiveId((prev) => prev || arr[0]?.id || null);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, [currentUser?.id, members]);

  const counts = useMemo(() => {
    const priv = notes.filter((n) => n.isOwner !== false && !n.isShared).length;
    const shared = notes.filter((n) => n.isShared || n.isOwner === false).length;
    return { all: notes.length, private: priv, shared };
  }, [notes]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const scoped = notes.filter((n) => {
      if (filterScope === 'private') return n.isOwner !== false && !n.isShared;
      if (filterScope === 'shared') return n.isShared || n.isOwner === false;
      return true;
    });
    const list = q
      ? scoped.filter(
          (n) =>
            String(n.title || '').toLowerCase().includes(q) ||
            String(n.content || '').toLowerCase().includes(q) ||
            String(n.ownerName || '').toLowerCase().includes(q)
        )
      : scoped;
    return [...list].sort((a, b) => {
      if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
      return String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));
    });
  }, [notes, search, filterScope]);

  const activeNote = notes.find((n) => n.id === activeId) || filtered[0] || null;
  const isOwnerOfActive = !activeNote || activeNote.isOwner !== false;

  useEffect(() => {
    setShareOpen(false);
  }, [activeId]);

  const handleToggleShareUser = async (note, targetUserId) => {
    if (!note || note.isOwner === false) return;
    const currentIds = Array.isArray(note.sharedWithIds) ? note.sharedWithIds : [];
    const nextIds = currentIds.includes(targetUserId)
      ? currentIds.filter((id) => id !== targetUserId)
      : [...currentIds, targetUserId];
    const nextUsers = nextIds.map((uid) => {
      const u = teamUsers.find((t) => t.id === uid);
      return u ? { id: u.id, name: u.name, avatar: u.avatar, avatarBg: u.avatarBg } : { id: uid, name: uid };
    });
    setNotes((prev) =>
      prev.map((n) =>
        n.id === note.id
          ? { ...n, sharedWithIds: nextIds, sharedWithUsers: nextUsers, isShared: nextIds.length > 0 }
          : n
      )
    );
    setSaveState('saving');
    try {
      const updated = await api.updateNote(note.id, { sharedWithIds: nextIds });
      if (updated && updated.id) {
        setNotes((prev) => prev.map((n) => (n.id === updated.id ? updated : n)));
      }
      setSaveState('saved');
    } catch {
      setSaveState('error');
    }
  };

  const handleMakePrivate = async (note) => {
    if (!note || note.isOwner === false) return;
    setNotes((prev) =>
      prev.map((n) =>
        n.id === note.id
          ? { ...n, sharedWithIds: [], sharedWithUsers: [], isShared: false }
          : n
      )
    );
    setSaveState('saving');
    try {
      const updated = await api.updateNote(note.id, { sharedWithIds: [] });
      if (updated && updated.id) {
        setNotes((prev) => prev.map((n) => (n.id === updated.id ? updated : n)));
      }
      setSaveState('saved');
    } catch {
      setSaveState('error');
    }
  };

  const handleCreate = async (color = 'slate') => {
    try {
      const created = await api.createNote({
        title: 'Untitled Note',
        content: '',
        color,
        isPinned: false
      });
      setNotes((prev) => [created, ...prev]);
      setActiveId(created.id);
      setViewMode('split');
    } catch {
      setSaveState('error');
    }
  };

  const patchNoteLocalAndSave = (noteId, patch, immediate = false) => {
    const nowIso = new Date().toISOString();
    setNotes((prev) =>
      prev.map((n) => (n.id === noteId ? { ...n, ...patch, updatedAt: nowIso } : n))
    );
    setSaveState('saving');
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    const run = async () => {
      try {
        await api.updateNote(noteId, patch);
        setSaveState('saved');
      } catch {
        setSaveState('error');
      }
    };
    if (immediate) run();
    else saveTimerRef.current = setTimeout(run, 420);
  };

  const handleDelete = async (noteId) => {
    setNotes((prev) => {
      const next = prev.filter((n) => n.id !== noteId);
      if (activeId === noteId) setActiveId(next[0]?.id || null);
      return next;
    });
    try {
      await api.deleteNote(noteId);
    } catch {
      // ignore
    }
  };

  const handleInsertChecklist = () => {
    if (!activeNote) return;
    const prefix = activeNote.content && !activeNote.content.endsWith('\n') ? '\n' : '';
    patchNoteLocalAndSave(activeNote.id, {
      content: `${activeNote.content || ''}${prefix}☐ New item\n`
    });
  };

  const toggleChecklistLine = (note, lineIndex) => {
    const lines = String(note.content || '').split('\n');
    const line = lines[lineIndex];
    if (line.startsWith('☐ ')) lines[lineIndex] = `☑ ${line.slice(2)}`;
    else if (line.startsWith('☑ ')) lines[lineIndex] = `☐ ${line.slice(2)}`;
    patchNoteLocalAndSave(note.id, { content: lines.join('\n') }, true);
  };

  const cardSurface = isDark ? 'bg-[#14151f] border-white/[0.08] text-white' : 'bg-white border-zinc-200 text-zinc-900 shadow-sm';
  const muted = isDark ? 'text-zinc-400' : 'text-zinc-500';

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight flex items-center gap-2.5">
            <StickyNote className="w-7 h-7 text-amber-400" />
            <span>My Notepad</span>
          </h1>
          <p className={`text-xs mt-1 flex items-center gap-1.5 ${muted}`}>
            <Lock className="w-3.5 h-3.5 text-emerald-400" />
            <span>Private by default for {currentUser?.name || 'you'} — optionally share any note with selected teammates</span>
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <div className={`inline-flex items-center p-1 rounded-full border text-xs ${
            isDark ? 'bg-white/[0.04] border-white/10' : 'bg-white border-zinc-200'
          }`}>
            {[
              { id: 'all', label: `All (${counts.all})` },
              { id: 'private', label: `Private (${counts.private})` },
              { id: 'shared', label: `Shared (${counts.shared})` }
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterScope(tab.id)}
                className={`px-3 py-1 rounded-full text-[11px] font-bold transition ${
                  filterScope === tab.id
                    ? isDark ? 'bg-indigo-600 text-white' : 'bg-zinc-900 text-white'
                    : muted
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs ${
            isDark ? 'bg-white/[0.04] border-white/10 text-zinc-200' : 'bg-white border-zinc-200 text-zinc-800'
          }`}>
            <Search className="w-3.5 h-3.5 text-zinc-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search my notes..."
              className="bg-transparent outline-none text-xs w-32 sm:w-44"
            />
          </div>

          <div className={`inline-flex items-center p-1 rounded-full border ${
            isDark ? 'bg-white/[0.04] border-white/10' : 'bg-white border-zinc-200'
          }`}>
            <button
              type="button"
              onClick={() => setViewMode('split')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold transition ${
                viewMode === 'split'
                  ? isDark ? 'bg-white text-zinc-950' : 'bg-zinc-900 text-white'
                  : muted
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Write</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('board')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold transition ${
                viewMode === 'board'
                  ? isDark ? 'bg-white text-zinc-950' : 'bg-zinc-900 text-white'
                  : muted
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Board</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => handleCreate('slate')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white shadow-md transition"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Note</span>
          </button>
        </div>
      </div>

      {loading ? (
        <div className={`rounded-3xl border p-12 flex items-center justify-center gap-2 text-xs ${cardSurface} ${muted}`}>
          <Loader2 className="w-4 h-4 animate-spin" /> Loading your private notes...
        </div>
      ) : notes.length === 0 ? (
        <div className={`rounded-3xl border p-12 text-center space-y-3 ${cardSurface}`}>
          <StickyNote className="w-10 h-10 mx-auto text-amber-400/70" />
          <div className="text-sm font-extrabold">Your personal notepad is empty</div>
          <p className={`text-xs max-w-sm mx-auto ${muted}`}>
            Jot down daily ideas, meeting notes, personal checklists, or color-coded reminders — saved automatically to your account.
          </p>
          <button
            type="button"
            onClick={() => handleCreate('amber')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold bg-amber-500 hover:bg-amber-400 text-zinc-950"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create First Note</span>
          </button>
        </div>
      ) : viewMode === 'board' ? (
        /* BOARD / STICKY-NOTE VISUAL WALL */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((n) => {
            const theme = NOTE_COLORS[n.color] || NOTE_COLORS.slate;
            const lines = String(n.content || '').split('\n');
            return (
              <div
                key={n.id}
                onClick={() => { setActiveId(n.id); setViewMode('split'); }}
                className={`rounded-2xl border p-5 space-y-2.5 cursor-pointer transition hover:scale-[1.01] ${isDark ? theme.dark : theme.light}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: theme.dot }} />
                    <h3 className="text-sm font-extrabold truncate">{n.title || 'Untitled Note'}</h3>
                  </div>
                  <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => patchNoteLocalAndSave(n.id, { isPinned: !n.isPinned }, true)}
                      title={n.isPinned ? 'Unpin' : 'Pin'}
                      className={`p-1 rounded-lg ${n.isPinned ? 'text-amber-400' : 'text-zinc-500 hover:text-zinc-300'}`}
                    >
                      <Pin className="w-3.5 h-3.5" />
                    </button>
                    {n.isOwner !== false && (
                      <button
                        type="button"
                        onClick={() => handleDelete(n.id)}
                        title="Delete note"
                        className="p-1 rounded-lg text-zinc-500 hover:text-rose-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {n.isOwner === false ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-500/15 text-sky-400 border border-sky-500/25">
                      <Users className="w-2.5 h-2.5" />
                      Shared by {n.ownerName}
                    </span>
                  ) : n.isShared ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/15 text-indigo-400 border border-indigo-500/25">
                      <Users className="w-2.5 h-2.5" />
                      Shared with {n.sharedWithIds?.length || 0}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                      <Lock className="w-2.5 h-2.5" />
                      Private
                    </span>
                  )}
                </div>
                <div className={`text-xs space-y-1 max-h-40 overflow-hidden ${muted}`}>
                  {n.content ? (
                    lines.slice(0, 7).map((line, idx) =>
                      line.startsWith('☐ ') || line.startsWith('☑ ') ? (
                        <button
                          key={idx}
                          type="button"
                          onClick={(e) => { e.stopPropagation(); toggleChecklistLine(n, idx); }}
                          className={`block text-left w-full truncate hover:opacity-100 ${line.startsWith('☑ ') ? 'line-through opacity-55' : ''}`}
                        >
                          {line}
                        </button>
                      ) : (
                        <div key={idx} className="truncate min-h-[14px]">{line}</div>
                      )
                    )
                  ) : (
                    <span className="italic opacity-60">Empty note — click to write...</span>
                  )}
                </div>
                <div className="text-[10px] opacity-55 pt-1">
                  {n.updatedAt ? `Updated ${new Date(n.updatedAt).toLocaleString()}` : ''}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* SPLIT PANE WRITER */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-[520px]">
          {/* Notes List */}
          <div className={`lg:col-span-4 rounded-3xl border p-3 space-y-1.5 max-h-[600px] overflow-y-auto ${cardSurface}`}>
            {filtered.map((n) => {
              const theme = NOTE_COLORS[n.color] || NOTE_COLORS.slate;
              const isSelected = activeNote?.id === n.id;
              return (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => setActiveId(n.id)}
                  className={`w-full text-left p-3 rounded-2xl border transition ${
                    isSelected
                      ? isDark ? 'bg-indigo-500/15 border-indigo-500/40' : 'bg-indigo-50 border-indigo-300'
                      : isDark ? 'border-transparent hover:bg-white/[0.04]' : 'border-transparent hover:bg-zinc-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: theme.dot }} />
                      <span className="text-xs font-extrabold truncate">{n.title || 'Untitled Note'}</span>
                    </div>
                    {n.isPinned && <Pin className="w-3 h-3 text-amber-400 shrink-0" />}
                  </div>
                  <p className={`text-[11px] truncate mt-1 ${muted}`}>
                    {n.content ? n.content.split('\n')[0] : 'No content yet...'}
                  </p>
                  <div className="mt-1.5 flex items-center gap-1.5">
                    {n.isOwner === false ? (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-sky-500/15 text-sky-400">
                        <Users className="w-2.5 h-2.5" />
                        From {n.ownerName}
                      </span>
                    ) : n.isShared ? (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-indigo-500/15 text-indigo-400">
                        <Users className="w-2.5 h-2.5" />
                        Shared ({n.sharedWithIds?.length || 0})
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-emerald-500/10 text-emerald-400">
                        <Lock className="w-2.5 h-2.5" />
                        Private
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Live Editor */}
          <div className={`lg:col-span-8 rounded-3xl border flex flex-col overflow-hidden ${cardSurface} ${isDark ? (NOTE_COLORS[activeNote?.color]?.dark || '') : (NOTE_COLORS[activeNote?.color]?.light || '')}`}>
            {activeNote ? (
              <>
                <div className={`px-5 py-3 border-b flex flex-wrap items-center justify-between gap-2 ${isDark ? 'border-white/10' : 'border-zinc-200'}`}>
                  {/* Color Swatches */}
                  <div className="flex items-center gap-1.5">
                    {Object.entries(NOTE_COLORS).map(([key, val]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => patchNoteLocalAndSave(activeNote.id, { color: key }, true)}
                        title={val.label}
                        style={{ backgroundColor: val.dot }}
                        className={`w-4 h-4 rounded-full transition ${
                          activeNote.color === key ? 'ring-2 ring-offset-2 ring-indigo-500 scale-110' : 'opacity-70 hover:opacity-100'
                        }`}
                      />
                    ))}
                  </div>

                  <div className="flex items-center gap-2">
                    <span className={`text-[10px] font-bold flex items-center gap-1 ${saveState === 'error' ? 'text-rose-400' : muted}`}>
                      {saveState === 'saving' ? (
                        <>
                          <Loader2 className="w-3 h-3 animate-spin" /> Saving...
                        </>
                      ) : saveState === 'error' ? (
                        'Save failed'
                      ) : (
                        <>
                          <Check className="w-3 h-3 text-emerald-400" /> Saved
                        </>
                      )}
                    </span>

                    <button
                      type="button"
                      onClick={handleInsertChecklist}
                      title="Insert checklist item"
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-bold ${
                        isDark ? 'border-white/10 hover:bg-white/10' : 'border-zinc-200 hover:bg-zinc-100'
                      }`}
                    >
                      <CheckSquare className="w-3.5 h-3.5" />
                      <span>Checklist</span>
                    </button>

                    {isOwnerOfActive ? (
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => setShareOpen((v) => !v)}
                          title="Share note with teammates"
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-bold transition ${
                            activeNote.isShared
                              ? 'bg-indigo-500/20 border-indigo-500/40 text-indigo-300'
                              : isDark
                              ? 'border-white/10 hover:bg-white/10 text-zinc-300'
                              : 'border-zinc-200 hover:bg-zinc-100 text-zinc-700'
                          }`}
                        >
                          {activeNote.isShared ? <Users className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
                          <span>
                            {activeNote.isShared ? `Shared (${activeNote.sharedWithIds?.length || 0})` : 'Share'}
                          </span>
                        </button>

                        {shareOpen && (
                          <div
                            className={`absolute right-0 mt-2 w-64 rounded-2xl border shadow-2xl p-3 z-30 space-y-2.5 ${
                              isDark ? 'bg-[#1a1b27] border-white/15 text-white' : 'bg-white border-zinc-200 text-zinc-900'
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-[11px] font-extrabold">Share this note</span>
                              <button
                                type="button"
                                onClick={() => setShareOpen(false)}
                                className="p-0.5 rounded hover:bg-white/10 text-zinc-400"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            <button
                              type="button"
                              onClick={() => handleMakePrivate(activeNote)}
                              className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl border text-[11px] font-bold transition ${
                                !activeNote.isShared
                                  ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-400'
                                  : isDark
                                  ? 'border-white/10 hover:bg-white/5 text-zinc-300'
                                  : 'border-zinc-200 hover:bg-zinc-50 text-zinc-700'
                              }`}
                            >
                              <span className="inline-flex items-center gap-1.5">
                                <Lock className="w-3 h-3" /> Private (Only Me)
                              </span>
                              {!activeNote.isShared && <Check className="w-3.5 h-3.5" />}
                            </button>

                            <div className={`text-[10px] font-bold uppercase tracking-wider pt-1 ${muted}`}>
                              Share with team members
                            </div>

                            <div className="max-h-48 overflow-y-auto space-y-1">
                              {teamUsers.length === 0 ? (
                                <div className={`text-[11px] py-2 text-center ${muted}`}>No other team members found.</div>
                              ) : (
                                teamUsers.map((u) => {
                                  const selected = (activeNote.sharedWithIds || []).includes(u.id);
                                  return (
                                    <button
                                      key={u.id}
                                      type="button"
                                      onClick={() => handleToggleShareUser(activeNote, u.id)}
                                      className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl text-left text-[11px] font-semibold transition ${
                                        selected
                                          ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/35'
                                          : isDark
                                          ? 'hover:bg-white/5 border border-transparent text-zinc-200'
                                          : 'hover:bg-zinc-50 border border-transparent text-zinc-800'
                                      }`}
                                    >
                                      <span className="flex items-center gap-2 min-w-0">
                                        <span className={`w-5 h-5 rounded-full text-[9px] font-extrabold text-white flex items-center justify-center shrink-0 ${u.avatarBg || 'bg-indigo-600'}`}>
                                          {u.avatar || u.name.charAt(0).toUpperCase()}
                                        </span>
                                        <span className="truncate">{u.name}</span>
                                        <span className="text-[9px] opacity-55 uppercase">{u.role}</span>
                                      </span>
                                      {selected && <Check className="w-3.5 h-3.5 text-indigo-400 shrink-0" />}
                                    </button>
                                  );
                                })
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-sky-500/30 bg-sky-500/15 text-sky-400 text-[11px] font-bold">
                        <Users className="w-3 h-3" />
                        Shared by {activeNote.ownerName}
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={() => patchNoteLocalAndSave(activeNote.id, { isPinned: !activeNote.isPinned }, true)}
                      title={activeNote.isPinned ? 'Unpin note' : 'Pin note'}
                      className={`p-1.5 rounded-lg border ${
                        activeNote.isPinned
                          ? 'bg-amber-500/20 border-amber-500/40 text-amber-400'
                          : isDark ? 'border-white/10 hover:bg-white/10 text-zinc-400' : 'border-zinc-200 hover:bg-zinc-100 text-zinc-600'
                      }`}
                    >
                      <Pin className="w-3.5 h-3.5" />
                    </button>

                    {isOwnerOfActive && (
                      <button
                        type="button"
                        onClick={() => handleDelete(activeNote.id)}
                        title="Delete note"
                        className="p-1.5 rounded-lg border border-rose-500/25 text-rose-400 hover:bg-rose-500/15"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="p-5 flex-1 flex flex-col gap-3">
                  <input
                    type="text"
                    value={activeNote.title}
                    onChange={(e) => patchNoteLocalAndSave(activeNote.id, { title: e.target.value })}
                    placeholder="Note title..."
                    className="w-full bg-transparent outline-none text-xl font-extrabold tracking-tight"
                  />

                  {(() => {
                    const allLines = String(activeNote.content || '').split('\n');
                    const textLines = [];
                    const checklistItems = [];
                    allLines.forEach((line, idx) => {
                      if (line.startsWith('☐ ') || line.startsWith('☑ ')) {
                        checklistItems.push({ idx, checked: line.startsWith('☑ '), text: line.slice(2) });
                      } else {
                        textLines.push({ idx, text: line });
                      }
                    });
                    const doneCount = checklistItems.filter((c) => c.checked).length;

                    const updateTextBody = (newText) => {
                      const checkPart = checklistItems.map((c) => `${c.checked ? '☑' : '☐'} ${c.text}`);
                      const merged = [newText, ...checkPart].filter((s, i) => i === 0 || s !== '').join('\n');
                      patchNoteLocalAndSave(activeNote.id, { content: merged });
                    };

                    const updateChecklistText = (lineIdx, newVal) => {
                      const next = [...allLines];
                      const prefix = next[lineIdx].startsWith('☑ ') ? '☑ ' : '☐ ';
                      next[lineIdx] = `${prefix}${newVal}`;
                      patchNoteLocalAndSave(activeNote.id, { content: next.join('\n') });
                    };

                    const removeChecklistLine = (lineIdx) => {
                      const next = allLines.filter((_, i) => i !== lineIdx);
                      patchNoteLocalAndSave(activeNote.id, { content: next.join('\n') }, true);
                    };

                    return (
                      <>
                        <textarea
                          value={textLines.map((t) => t.text).join('\n')}
                          onChange={(e) => updateTextBody(e.target.value)}
                          placeholder="Write your thoughts, daily plan, or project notes here... (auto-saved privately)"
                          className={`w-full bg-transparent outline-none text-sm leading-relaxed resize-none ${
                            checklistItems.length > 0 ? 'min-h-[140px]' : 'flex-1 min-h-[340px]'
                          }`}
                        />

                        {checklistItems.length > 0 && (
                          <div className={`rounded-2xl border p-3.5 space-y-2 ${isDark ? 'bg-black/20 border-white/10' : 'bg-zinc-50 border-zinc-200'}`}>
                            <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-zinc-400 pb-1 border-b border-white/10">
                              <span>Checklist ({doneCount}/{checklistItems.length} done)</span>
                              <button
                                type="button"
                                onClick={handleInsertChecklist}
                                className="text-indigo-400 hover:underline normal-case font-bold"
                              >
                                + Add item
                              </button>
                            </div>
                            <div className="space-y-1.5">
                              {checklistItems.map((item) => (
                                <div key={item.idx} className="flex items-center gap-2.5 group">
                                  <button
                                    type="button"
                                    onClick={() => toggleChecklistLine(activeNote, item.idx)}
                                    title={item.checked ? 'Mark incomplete' : 'Mark complete'}
                                    className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition ${
                                      item.checked
                                        ? 'bg-emerald-500 border-emerald-500 text-white'
                                        : isDark
                                        ? 'border-white/30 hover:border-emerald-400'
                                        : 'border-zinc-400 hover:border-emerald-500'
                                    }`}
                                  >
                                    {item.checked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                                  </button>
                                  <input
                                    type="text"
                                    value={item.text}
                                    onChange={(e) => updateChecklistText(item.idx, e.target.value)}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') {
                                        e.preventDefault();
                                        handleInsertChecklist();
                                      }
                                    }}
                                    placeholder="Checklist item..."
                                    className={`flex-1 bg-transparent outline-none text-sm ${
                                      item.checked ? 'line-through opacity-50' : ''
                                    }`}
                                  />
                                  <button
                                    type="button"
                                    onClick={() => removeChecklistLine(item.idx)}
                                    title="Delete item"
                                    className="opacity-40 group-hover:opacity-100 text-zinc-400 hover:text-rose-400 px-1 text-sm font-bold"
                                  >
                                    ×
                                  </button>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </>
                    );
                  })()}
                </div>
              </>
            ) : (
              <div className={`p-12 text-center text-xs ${muted}`}>Select or create a note to start writing.</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
