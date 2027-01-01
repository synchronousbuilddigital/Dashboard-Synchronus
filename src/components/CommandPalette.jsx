import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Search,
  Plus,
  CheckSquare,
  Briefcase,
  Users,
  BookOpen,
  Table2,
  MessageSquare,
  Calendar,
  Sparkles,
  StickyNote,
  CornerDownLeft,
  ArrowRight,
  X
} from 'lucide-react';

/**
 * Linear / Raycast-style Spotlight Command Palette (⌘K / Ctrl+K).
 * Zero clutter in the header; instant jump + quick actions + live entity search.
 */
export default function CommandPalette({
  isOpen,
  onClose,
  isDark = true,
  navItems = [],
  tasks = [],
  clients = [],
  members = [],
  onSelectTab,
  onOpenTaskModal,
  onOpenPostModal,
  onOpenEventModal,
  onOpenContentMaster,
  onOpenTask
}) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [isOpen]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const groups = [];

    // 1. Quick Actions
    const actions = [
      onOpenTaskModal && {
        id: 'act-task',
        group: 'Quick Actions',
        label: 'New Task',
        hint: 'Create and assign a task',
        icon: Plus,
        accent: 'text-indigo-400',
        run: () => onOpenTaskModal()
      },
      onOpenPostModal && {
        id: 'act-post',
        group: 'Quick Actions',
        label: 'Track Post',
        hint: 'Schedule a post in Post Tracker',
        icon: Table2,
        accent: 'text-emerald-400',
        run: () => onOpenPostModal()
      },
      onOpenContentMaster && {
        id: 'act-cm',
        group: 'Quick Actions',
        label: 'Open Content Master',
        hint: 'Jump straight to linked master sheet',
        icon: BookOpen,
        accent: 'text-sky-400',
        run: () => onOpenContentMaster()
      },
      onOpenEventModal && {
        id: 'act-event',
        group: 'Quick Actions',
        label: 'Add Company Event',
        hint: 'Log a meeting, shoot, or launch',
        icon: Sparkles,
        accent: 'text-purple-400',
        run: () => onOpenEventModal()
      },
      navItems.some((n) => n.id === 'Chat') && {
        id: 'act-chat',
        group: 'Quick Actions',
        label: 'Start Chat',
        hint: 'Open Team Chat DMs & groups',
        icon: MessageSquare,
        accent: 'text-indigo-400',
        run: () => onSelectTab('Chat')
      },
      navItems.some((n) => n.id === 'Notepad') && {
        id: 'act-note',
        group: 'Quick Actions',
        label: 'Open Notepad',
        hint: 'Private & shared team notes',
        icon: StickyNote,
        accent: 'text-amber-400',
        run: () => onSelectTab('Notepad')
      }
    ].filter(Boolean);

    const matchedActions = q
      ? actions.filter((a) => `${a.label} ${a.hint}`.toLowerCase().includes(q))
      : actions;
    if (matchedActions.length > 0) groups.push({ title: 'Quick Actions', items: matchedActions });

    // 2. Pages / Navigation
    const pages = navItems.map((n) => ({
      id: `page-${n.id}`,
      group: 'Pages',
      label: n.id,
      hint: 'Jump to page',
      icon: n.icon || ArrowRight,
      accent: 'text-zinc-400',
      run: () => onSelectTab(n.id)
    }));
    const matchedPages = q
      ? pages.filter((p) => p.label.toLowerCase().includes(q))
      : pages.slice(0, 6);
    if (matchedPages.length > 0) groups.push({ title: 'Pages', items: matchedPages });

    // 3. Matching Tasks (when searching)
    if (q) {
      const matchedTasks = tasks
        .filter((t) =>
          `${t.title || ''} ${t.code || ''} ${t.assignee || ''} ${t.brand || ''}`.toLowerCase().includes(q)
        )
        .slice(0, 5)
        .map((t) => ({
          id: `task-${t.id}`,
          group: 'Tasks',
          label: `${t.title}`,
          hint: [t.code, t.assignee, t.column].filter(Boolean).join(' • '),
          icon: CheckSquare,
          accent: 'text-amber-400',
          run: () => (onOpenTask ? onOpenTask(t) : onSelectTab('Tasks'))
        }));
      if (matchedTasks.length > 0) groups.push({ title: 'Tasks', items: matchedTasks });

      const matchedBrands = clients
        .filter((c) => `${c.name || ''} ${c.type || ''} ${c.lead || ''}`.toLowerCase().includes(q))
        .slice(0, 4)
        .map((c) => ({
          id: `brand-${c.id}`,
          group: 'Brands',
          label: c.name,
          hint: [c.type, c.lead].filter(Boolean).join(' • '),
          icon: Briefcase,
          accent: 'text-emerald-400',
          run: () => onSelectTab('Brands')
        }));
      if (matchedBrands.length > 0) groups.push({ title: 'Brands', items: matchedBrands });

      const matchedMembers = members
        .filter((m) => `${m.name || ''} ${m.department || ''} ${m.email || ''}`.toLowerCase().includes(q))
        .slice(0, 4)
        .map((m) => ({
          id: `member-${m.id}`,
          group: 'Team',
          label: m.name,
          hint: [m.role, m.department].filter(Boolean).join(' • '),
          icon: Users,
          accent: 'text-sky-400',
          run: () => onSelectTab('Team')
        }));
      if (matchedMembers.length > 0) groups.push({ title: 'Team', items: matchedMembers });
    }

    return groups;
  }, [query, navItems, tasks, clients, members, onOpenTaskModal, onOpenPostModal, onOpenContentMaster, onOpenEventModal, onSelectTab, onOpenTask]);

  const flatItems = useMemo(() => results.flatMap((g) => g.items), [results]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((i) => (flatItems.length ? (i + 1) % flatItems.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((i) => (flatItems.length ? (i - 1 + flatItems.length) % flatItems.length : 0));
      } else if (e.key === 'Enter' && flatItems[activeIndex]) {
        e.preventDefault();
        flatItems[activeIndex].run();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, flatItems, activeIndex, onClose]);

  let runningIdx = -1;

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={onClose}
          className="fixed inset-0 z-[130] bg-black/60 backdrop-blur-sm flex items-start justify-center pt-[12vh] px-4"
        >
          <motion.div
            initial={{ opacity: 0, y: -14, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 460, damping: 34 }}
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-xl rounded-3xl border shadow-2xl overflow-hidden ${
              isDark
                ? 'bg-[#14151f]/95 border-white/12 text-white'
                : 'bg-white/95 border-zinc-200 text-zinc-900'
            }`}
          >
            {/* Search Input */}
            <div className={`px-4 py-3.5 flex items-center gap-3 border-b ${
              isDark ? 'border-white/10' : 'border-zinc-200'
            }`}>
              <Search className="w-4 h-4 text-zinc-400 shrink-0" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search tasks, brands, people, or run a command..."
                className="flex-1 bg-transparent outline-none text-sm placeholder:text-zinc-400"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="p-1 rounded-lg text-zinc-400 hover:text-zinc-200"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              <kbd className={`hidden sm:inline-block px-1.5 py-0.5 rounded-md text-[10px] font-bold border ${
                isDark ? 'bg-white/5 border-white/10 text-zinc-400' : 'bg-zinc-100 border-zinc-200 text-zinc-500'
              }`}>
                ESC
              </kbd>
            </div>

            {/* Results */}
            <div className="max-h-[58vh] overflow-y-auto p-2 space-y-2">
              {flatItems.length === 0 ? (
                <div className="py-10 text-center text-xs text-zinc-400">
                  No matches found for &ldquo;{query}&rdquo;.
                </div>
              ) : (
                results.map((group) => (
                  <div key={group.title}>
                    <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                      {group.title}
                    </div>
                    <div className="space-y-0.5">
                      {group.items.map((item) => {
                        runningIdx += 1;
                        const idx = runningIdx;
                        const isActive = idx === activeIndex;
                        const Icon = item.icon;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onMouseEnter={() => setActiveIndex(idx)}
                            onClick={() => {
                              item.run();
                              onClose();
                            }}
                            className={`w-full px-3 py-2.5 rounded-xl flex items-center justify-between gap-3 text-left transition-colors ${
                              isActive
                                ? isDark
                                  ? 'bg-indigo-600/25 text-white'
                                  : 'bg-indigo-50 text-indigo-950'
                                : isDark
                                ? 'text-zinc-200 hover:bg-white/5'
                                : 'text-zinc-800 hover:bg-zinc-50'
                            }`}
                          >
                            <span className="flex items-center gap-3 min-w-0">
                              <Icon className={`w-4 h-4 shrink-0 ${item.accent}`} />
                              <span className="min-w-0">
                                <span className="block text-xs font-bold truncate">{item.label}</span>
                                {item.hint && (
                                  <span className="block text-[10px] text-zinc-400 truncate">{item.hint}</span>
                                )}
                              </span>
                            </span>
                            {isActive && <CornerDownLeft className="w-3.5 h-3.5 text-indigo-400 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Footer Hints */}
            <div className={`px-4 py-2 border-t flex items-center justify-between text-[10px] text-zinc-400 ${
              isDark ? 'border-white/10 bg-black/20' : 'border-zinc-200 bg-zinc-50'
            }`}>
              <span>↑↓ Navigate • ↵ Open • Esc Close</span>
              <span className="inline-flex items-center gap-1 font-bold">
                <Calendar className="w-3 h-3 opacity-60" /> Command Palette
              </span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
