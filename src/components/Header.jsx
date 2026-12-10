import React from 'react';
import { useTheme } from '../context/ThemeContext';
import { Search, Bell, Sparkles, Plus, CheckCircle2, Flame, SlidersHorizontal } from 'lucide-react';

export default function Header({ 
  activeTab, 
  setActiveTab, 
  searchQuery, 
  setSearchQuery,
  onOpenModal
}) {
  const { themeMode, isDark } = useTheme();
  const isEmber = themeMode === 'ember';

  const tabs = [
    { id: 'overview', label: 'Dashboard' },
    { id: 'team', label: 'Team' },
    { id: 'tasks', label: 'Tasks' },
    { id: 'post-tracker', label: 'Post Tracker' },
    { id: 'time-off', label: 'Time Off' },
    { id: 'clients', label: 'Clients & Brands' },
    { id: 'velocity', label: 'Velocity & AI' },
    { id: 'attendance', label: 'Attendance' }
  ];

  return (
    <header className="w-full mb-6">
      <div className={`flex flex-col xl:flex-row items-center justify-between gap-4 p-3 md:px-6 rounded-3xl backdrop-blur-xl border transition-all duration-300 shadow-lg ${
        isEmber 
          ? 'bg-zinc-950/80 border-orange-500/20 text-white shadow-black/40' 
          : (isDark 
              ? 'bg-zinc-900/80 border-zinc-800 text-white shadow-black/20' 
              : 'bg-white/90 border-zinc-200/80 text-zinc-900 shadow-zinc-200/40')
      }`}>
        {/* Brand / Title & Segmented Pills */}
        <div className="flex flex-wrap items-center gap-3 w-full xl:w-auto">
          {/* Logo */}
          <div className="flex items-center gap-2 mr-2">
            {isEmber ? (
              <div className="flex items-center gap-1.5 font-bold tracking-tight text-lg text-white">
                <span className="text-orange-500 text-xl font-black">✦</span>
                <span className="bg-gradient-to-r from-orange-400 to-amber-300 bg-clip-text text-transparent">Ember</span>
                <span className="text-xs uppercase tracking-wider px-2 py-0.5 rounded-full bg-orange-500/20 text-orange-400 font-medium border border-orange-500/30">Ops</span>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 font-bold tracking-tight text-lg">
                <span className="w-6 h-6 rounded-lg bg-zinc-900 text-white dark:bg-white dark:text-zinc-900 flex items-center justify-center text-xs">■</span>
                <span className="font-extrabold tracking-tight">Fluenta</span>
                <span className="text-xs uppercase tracking-wider px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 font-semibold border border-indigo-100 dark:border-indigo-900/50">Admin</span>
              </div>
            )}
          </div>

          {/* Segmented Pill Tabs Navigation (Identical to niggamarda.mp4 top nav) */}
          <div className={`flex items-center p-1 rounded-full border overflow-x-auto max-w-full no-scrollbar ${
            isEmber 
              ? 'bg-zinc-900/90 border-zinc-800' 
              : (isDark ? 'bg-zinc-800/80 border-zinc-700/60' : 'bg-zinc-100/90 border-zinc-200/60')
          }`}>
            {tabs.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-4 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all duration-200 ${
                    isActive
                      ? isEmber
                        ? 'bg-gradient-to-r from-orange-500 to-amber-600 text-white shadow-md shadow-orange-500/30 font-bold'
                        : (isDark 
                            ? 'bg-white text-zinc-950 shadow-md font-bold' 
                            : 'bg-zinc-900 text-white shadow-sm font-bold')
                      : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Search, Actions & Profile */}
        <div className="flex items-center gap-3 w-full xl:w-auto justify-end">
          {/* Omni-Search input with pill design */}
          <div className="relative flex-1 md:w-64 max-w-xs">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={isEmber ? "Search something..." : "Search tasks, team, posts..."}
              className={`w-full pl-9 pr-8 py-1.5 rounded-full text-xs font-medium transition-all outline-none border ${
                isEmber 
                  ? 'bg-zinc-900/90 border-zinc-800 text-white placeholder-zinc-500 focus:border-orange-500/60 focus:ring-1 focus:ring-orange-500/30' 
                  : (isDark 
                      ? 'bg-zinc-800/80 border-zinc-700/70 text-white placeholder-zinc-400 focus:border-indigo-500/60' 
                      : 'bg-zinc-100/80 border-zinc-200 text-zinc-900 placeholder-zinc-400 focus:border-zinc-400')
              }`}
            />
            {searchQuery && (
              <button 
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
              >
                ✕
              </button>
            )}
          </div>

          {/* Quick Action Button */}
          <button
            onClick={() => onOpenModal('create-task')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold transition-all shadow-md active:scale-95 ${
              isEmber
                ? 'bg-orange-500 hover:bg-orange-600 text-white shadow-orange-500/30 ring-1 ring-orange-400/40'
                : 'bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-100 dark:text-zinc-900'
            }`}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Task</span>
          </button>

          {/* Profile / Status */}
          <div className="hidden sm:flex items-center gap-2 pl-2 border-l border-zinc-200 dark:border-zinc-800">
            <div className="text-right">
              <div className="text-xs font-bold leading-tight">Admin Console</div>
              <div className="text-[10px] text-zinc-400 flex items-center justify-end gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                <span>Live Sync</span>
              </div>
            </div>
            <div className={`w-8 h-8 rounded-full ring-2 overflow-hidden ${
              isEmber ? 'ring-orange-500/60' : 'ring-indigo-500/40'
            }`}>
              <img 
                src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80" 
                alt="Admin" 
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
