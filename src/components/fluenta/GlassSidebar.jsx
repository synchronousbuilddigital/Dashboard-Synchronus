import React, { useState, useRef, useEffect } from 'react';
import {
  Search,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Sun,
  Moon,
  X
} from 'lucide-react';

export default function GlassSidebar({
  navItems = [],
  activeTab,
  onSelectTab,
  onOpenCampaignDrilldown,
  searchQuery = '',
  setSearchQuery,
  isDark = true,
  themeTemplate = 'fluenta-dark',
  toggleFluentaDark,
  currentUser,
  tasks = [],
  timeOffList = [],
  adCampaigns = [],
  clients = [],
  onOpenUserMenu,
  mobileOpen = false,
  onCloseMobile
}) {
  const [desktopExpanded, setExpanded] = useState(true);
  const expanded = mobileOpen || desktopExpanded;
  const dialogRef = useRef(null);
  React.useLayoutEffect(() => {
    if (!mobileOpen) return;
    const dialog = dialogRef.current;
    dialog.showModal();
    return () => dialog.close();
  }, [mobileOpen]);

  useEffect(() => {
    if (!mobileOpen) return;
    const desktop = window.matchMedia('(min-width: 768px)');
    const dismissOnDesktop = () => { if (desktop.matches) onCloseMobile(); };
    desktop.addEventListener('change', dismissOnDesktop);
    return () => desktop.removeEventListener('change', dismissOnDesktop);
  }, [mobileOpen, onCloseMobile]);

  const [adsSubOpen, setAdsSubOpen] = useState(true);
  const [companySubOpen, setCompanySubOpen] = useState(true);
  const [platformSubOpen, setPlatformSubOpen] = useState(true);
  const searchInputRef = useRef(null);

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setExpanded(true);
        setTimeout(() => searchInputRef.current?.focus(), 60);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const mainIds = new Set(['Overview', 'Calendar', 'Events', 'Tasks', 'Team']);
  const mainItems = navItems.filter((item) => mainIds.has(item.id));
  const workspaceItems = navItems.filter((item) => !mainIds.has(item.id));

  const pendingTasksCount = tasks.filter((t) => t.column !== 'COMPLETE').length;
  const pendingLeaveCount = timeOffList.filter((l) => l.status === 'PENDING').length;

  const getBadge = (id) => {
    if (id === 'Tasks' && pendingTasksCount > 0) return { text: pendingTasksCount, dot: false };
    if (id === 'Time Off' && pendingLeaveCount > 0) return { text: pendingLeaveCount, dot: true };
    return null;
  };

  const companyColors = ['bg-amber-400', 'bg-purple-400', 'bg-sky-400', 'bg-rose-400', 'bg-teal-400'];
  const platformColors = ['bg-indigo-400', 'bg-emerald-400', 'bg-orange-400', 'bg-cyan-400', 'bg-pink-400'];

  const perfMarketingClients = (clients || [])
    .filter((c) => {
      const hasFlag = Array.isArray(c.services) && c.services.includes('Performance Marketing');
      const hasType = /performance\s*marketing/i.test(String(c.type || ''));
      return hasFlag || hasType;
    })
    .map((c) => String(c.name || c.brand || '').trim())
    .filter(Boolean);

  const dynamicCompanies = Array.from(new Set(['Bworth', 'SEEMEE', ...perfMarketingClients])).map((comp, idx) => ({
    label: comp,
    dot: companyColors[idx % companyColors.length],
    view: { type: 'company', key: comp }
  }));

  const dynamicPlatforms = Array.from(
    new Set(['Meta', 'Google', ...adCampaigns.map((c) => String(c.platform || '').trim()).filter(Boolean)])
  ).map((plat, idx) => ({
    label: plat.toLowerCase().includes('ads') ? plat : `${plat} Ads`,
    dot: platformColors[idx % platformColors.length],
    view: { type: 'platform', key: plat }
  }));

  const isPaper = themeTemplate === 'paper-planner';
  const isNotes = themeTemplate === 'notes';
  const glassShell = isDark
    ? 'bg-[#111111]/95 border-[#242424] text-[#f0ece3] shadow-[inset_0_1px_0_rgba(240,236,227,0.05),0_24px_60px_rgba(0,0,0,0.75)]'
    : isNotes
    ? 'notes-leather-texture border-[#543c30] text-[#f5ede3]'
    : isPaper
    ? 'bg-[#fbfaf7]/90 border-[#e4dfd5] text-[#24211d] shadow-[0_12px_32px_rgba(36,33,29,0.06)] ring-1 ring-inset ring-white/80'
    : 'bg-white/75 border-black/10 text-zinc-900 shadow-[0_20px_50px_rgba(15,23,42,0.12)] ring-1 ring-inset ring-white/60';

  const renderNavItem = (item) => {
    const Icon = item.icon;
    const isActive = activeTab === item.id;
    const badge = getBadge(item.id);
    const isAds = item.id === 'Campaigns / Ads';

    return (
      <div key={item.id} className="relative group/nav">
        <button
          type="button"
          onClick={() => {
            onSelectTab(item.id);
            if (isAds && expanded) setAdsSubOpen((v) => !v);
            if (!isAds && onCloseMobile) onCloseMobile();
          }}
          className={`w-full flex items-center ${
            expanded ? 'justify-between px-3 py-2.5 rounded-2xl' : 'justify-center w-11 h-11 mx-auto rounded-full'
          } text-xs font-semibold transition-all duration-200 ${
            isActive
              ? isDark
                ? 'bg-white/[0.16] text-white border border-white/20 shadow-sm font-bold'
                : isNotes
                ? 'bg-[#463126] text-[#fff8ef] border border-[#65493a] shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_2px_6px_rgba(0,0,0,0.28)] font-bold'
                : 'bg-[#19181d] text-white shadow-md font-bold'
              : isDark || isNotes
              ? 'text-zinc-300/85 hover:text-white hover:bg-white/[0.08] border border-transparent'
              : 'text-zinc-600 hover:text-zinc-950 hover:bg-black/[0.05] border border-transparent'
          }`}
        >
          <div className={`flex items-center ${expanded ? 'gap-3 min-w-0' : ''}`}>
            <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'opacity-100' : 'opacity-80'}`} />
            {expanded && <span className="truncate">{item.id}</span>}
          </div>

          {expanded && (
            <div className="flex items-center gap-1.5 shrink-0">
              {badge && (
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold font-mono ${
                  badge.dot
                    ? 'bg-emerald-400/20 text-emerald-300 border border-emerald-400/30'
                    : isDark
                    ? 'bg-white/15 text-white'
                    : 'bg-black/10 text-zinc-800'
                }`}>
                  {badge.text}
                </span>
              )}
              {isAds && (
                adsSubOpen ? <ChevronUp className="w-3.5 h-3.5 opacity-60" /> : <ChevronDown className="w-3.5 h-3.5 opacity-60" />
              )}
            </div>
          )}

          {!expanded && badge && (
            <span className="absolute top-1 right-1.5 w-2 h-2 rounded-full bg-[#E04F26] ring-2 ring-[#111111]" />
          )}
        </button>

        {/* Floating Glass Tooltip when collapsed */}
        {!expanded && (
          <div className={`pointer-events-none opacity-0 group-hover/nav:opacity-100 translate-x-1 group-hover/nav:translate-x-0 transition-all duration-150 absolute left-full top-1/2 -translate-y-1/2 ml-3 z-50 px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap backdrop-blur-xl border shadow-xl flex items-center gap-2 ${
            isDark
              ? 'bg-[#16191E]/95 border-white/10 text-white'
              : 'bg-white/95 border-black/10 text-zinc-900'
          }`}>
            <span>{item.id}</span>
            {badge && (
              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-mono bg-indigo-500/20 text-indigo-300">
                {badge.text}
              </span>
            )}
          </div>
        )}

        {/* Expandable Sub-tree for Campaigns / Ads (Company & Platform dropdowns) */}
        {expanded && isAds && adsSubOpen && (
          <div className={`ml-5 mt-1 pl-3 border-l space-y-1.5 ${
            isDark ? 'border-white/15' : 'border-black/10'
          }`}>
            {/* Company Dropdown */}
            <div>
              <button
                type="button"
                onClick={() => setCompanySubOpen((v) => !v)}
                className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-[11px] font-bold transition-colors ${
                  isDark
                    ? 'text-zinc-200 hover:text-white hover:bg-white/[0.07]'
                    : 'text-zinc-700 hover:text-zinc-950 hover:bg-black/[0.05]'
                }`}
              >
                <span>Company</span>
                {companySubOpen ? <ChevronUp className="w-3 h-3 opacity-60" /> : <ChevronDown className="w-3 h-3 opacity-60" />}
              </button>
              {companySubOpen && (
                <div className={`ml-2.5 mt-0.5 pl-2.5 border-l space-y-0.5 ${
                  isDark ? 'border-white/10' : 'border-black/10'
                }`}>
                  {dynamicCompanies.map((sub) => (
                    <button
                      key={`comp-${sub.label}`}
                      type="button"
                      onClick={() => {
                        if (onOpenCampaignDrilldown) {
                          onOpenCampaignDrilldown(sub.view);
                        } else {
                          onSelectTab('Campaigns / Ads');
                        }
                        if (mobileOpen) onCloseMobile();
                      }}
                      className={`w-full flex items-center gap-2.5 px-2 py-1.5 rounded-xl text-[11px] font-semibold transition-colors ${
                        isDark
                          ? 'text-zinc-300/80 hover:text-white hover:bg-white/[0.07]'
                          : 'text-zinc-600 hover:text-zinc-950 hover:bg-black/[0.05]'
                      }`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${sub.dot}`} />
                      <span className="truncate">{sub.label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Platform Dropdown */}
            <div>
              <button
                type="button"
                onClick={() => setPlatformSubOpen((v) => !v)}
                className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-[11px] font-bold transition-colors ${
                  isDark
                    ? 'text-zinc-200 hover:text-white hover:bg-white/[0.07]'
                    : 'text-zinc-700 hover:text-zinc-950 hover:bg-black/[0.05]'
                }`}
              >
                <span>Platform</span>
                {platformSubOpen ? <ChevronUp className="w-3 h-3 opacity-60" /> : <ChevronDown className="w-3 h-3 opacity-60" />}
              </button>
              {platformSubOpen && (
                <div className={`ml-2.5 mt-0.5 pl-2.5 border-l space-y-0.5 ${
                  isDark ? 'border-white/10' : 'border-black/10'
                }`}>
                  {dynamicPlatforms.map((sub) => (
                    <button
                      key={`plat-${sub.label}`}
                      type="button"
                      onClick={() => {
                        if (onOpenCampaignDrilldown) {
                          onOpenCampaignDrilldown(sub.view);
                        } else {
                          onSelectTab('Campaigns / Ads');
                        }
                        if (mobileOpen) onCloseMobile();
                      }}
                      className={`w-full flex items-center gap-2.5 px-2 py-1.5 rounded-xl text-[11px] font-semibold transition-colors ${
                        isDark
                          ? 'text-zinc-300/80 hover:text-white hover:bg-white/[0.07]'
                          : 'text-zinc-600 hover:text-zinc-950 hover:bg-black/[0.05]'
                      }`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${sub.dot}`} />
                      <span className="truncate">{sub.label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    );
  };

  const sidebar = (
      <aside className={mobileOpen ? 'phone-menu' : `hidden md:block relative h-full shrink-0 transition-all duration-300 ease-out select-none ${expanded ? 'w-[260px]' : 'w-[68px]'}`}>
        {/* Subtle Ambient Glass Glow behind Sidebar (hidden in calm Paper Planner / Notes modes) */}
        {!mobileOpen && !isPaper && !isNotes && !isDark && (
          <div className="pointer-events-none absolute -inset-1 rounded-[34px] bg-gradient-to-b from-indigo-500/15 via-slate-500/5 to-transparent blur-xl opacity-60" />
        )}

        {/* Floating Collapse / Expand Circular Button on Top-Right Edge (Desktop only) */}
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          title={expanded ? 'Collapse sidebar' : 'Expand sidebar'}
          className={`hidden md:flex absolute -right-3 top-6 z-30 w-6 h-6 rounded-full border items-center justify-center shadow-lg transition-transform hover:scale-110 ${
            isDark
              ? 'bg-[#242336] border-white/25 text-white'
              : 'bg-white border-black/15 text-zinc-900'
          }`}
        >
          {expanded ? <ChevronLeft className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
        </button>

      {/* Main Frosted Glass / Leather Container */}
      <div className={`relative h-full min-h-0 overflow-y-auto no-scrollbar flex flex-col justify-between backdrop-blur-2xl border transition-all duration-300 ${
        expanded ? 'rounded-[28px] p-3.5' : 'rounded-[34px] p-2.5'
      } ${glassShell}`}>
        {/* Subtle Stitched Leather Inner Trim in Notes Mode */}
        {isNotes && (
          <div className="pointer-events-none absolute inset-2 rounded-[22px] border border-dashed border-[#7a5b48]/40" />
        )}

        {/* TOP SECTION: Brand + Search + Navigation Groups */}
        <div className="space-y-3.5">
          {/* Brand Header */}
          <div className={`menu-brand flex items-center ${expanded ? 'justify-center px-2 pt-1 pb-1' : 'justify-center pt-1'}`}>
            {expanded ? (
              <img
                src={isDark || isNotes ? '/synchronous-logo-dark-v2.png' : '/synchronous-logo-light.png?v=2'}
                alt="Synchronous Build Digital Private Limited"
                className="w-full max-w-[180px] h-auto object-contain select-none"
              />
            ) : (
              <img
                src="/synchronous-dome.png"
                alt="Synchronous"
                className="w-10 h-10 object-contain select-none"
              />
            )}
          </div>

          {/* Search Pill */}
          {expanded ? (
            <div className={`flex items-center gap-2 px-3 py-2 rounded-2xl border transition-colors ${
              isNotes
                ? 'bg-[#19100c] border-[#4b362b] shadow-[inset_0_2px_5px_rgba(0,0,0,0.65),0_1px_0_rgba(255,255,255,0.08)] text-white'
                : isDark
                ? 'bg-white/[0.06] border-white/10 focus-within:border-amber-400/40 text-white'
                : 'bg-black/[0.04] border-black/10 focus-within:border-indigo-500/50'
            }`}>
              <Search className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search workspace"
                className="bg-transparent border-none outline-none text-xs w-full placeholder:text-zinc-400"
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="text-zinc-400 hover:text-white"
                >
                  <X className="w-3 h-3" />
                </button>
              ) : (
                <span className={`menu-shortcut px-1.5 py-0.5 rounded-md text-[9px] font-mono font-bold ${
                  isDark || isNotes ? 'bg-white/10 text-zinc-300' : 'bg-black/10 text-zinc-600'
                }`}>
                  ⌘K
                </span>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                setExpanded(true);
                setTimeout(() => searchInputRef.current?.focus(), 60);
              }}
              title="Search (Ctrl+K)"
              className={`w-11 h-11 mx-auto rounded-full flex items-center justify-center transition-colors ${
                isDark ? 'text-zinc-300 hover:bg-white/10' : 'text-zinc-600 hover:bg-black/5'
              }`}
            >
              <Search className="w-4 h-4" />
            </button>
          )}

          {/* MAIN Group */}
          <div className="space-y-1">
            {expanded ? (
              <div className="px-3 text-[10px] font-extrabold uppercase tracking-widest text-zinc-400/80 mb-1">
                MAIN
              </div>
            ) : (
              <div className={`mx-3 h-px ${isDark ? 'bg-white/10' : 'bg-black/10'}`} />
            )}
            <div className="space-y-1">
              {mainItems.map(renderNavItem)}
            </div>
          </div>

          {/* WORKSPACE Group */}
          {workspaceItems.length > 0 && (
            <div className="space-y-1 pt-1">
              {expanded ? (
                <div className="px-3 text-[10px] font-extrabold uppercase tracking-widest text-zinc-400/80 mb-1">
                  WORKSPACE
                </div>
              ) : (
                <div className={`mx-3 h-px ${isDark ? 'bg-white/10' : 'bg-black/10'}`} />
              )}
              <div className="space-y-1">
                {workspaceItems.map(renderNavItem)}
              </div>
            </div>
          )}
        </div>

        {/* BOTTOM SECTION: Night Mode Switch + User Profile */}
        <div className={`space-y-2.5 pt-3 border-t ${isDark || isNotes ? 'border-white/10' : 'border-black/10'}`}>
          {/* Night Mode Toggle */}
          {expanded ? (
            <button
              type="button"
              onClick={toggleFluentaDark}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-2xl text-xs font-semibold transition-colors ${
                isDark || isNotes ? 'hover:bg-white/[0.07] text-zinc-200' : 'hover:bg-black/[0.05] text-zinc-700'
              }`}
            >
              <div className="flex items-center gap-2.5">
                {isDark ? <Moon className="w-4 h-4 text-indigo-400" /> : <Sun className="w-4 h-4 text-amber-500" />}
                <span>Night mode</span>
              </div>
              <div className={`w-9 h-5 rounded-full p-0.5 transition-colors flex items-center ${
                isDark ? 'bg-emerald-500 justify-end' : 'bg-zinc-300 justify-start'
              }`}>
                <span className="w-4 h-4 rounded-full bg-white shadow-sm" />
              </div>
            </button>
          ) : (
            <button
              type="button"
              onClick={toggleFluentaDark}
              title={isDark ? 'Switch to Light mode' : 'Switch to Night mode'}
              className={`w-11 h-11 mx-auto rounded-full flex items-center justify-center transition-colors ${
                isDark ? 'bg-white/10 text-indigo-300 hover:bg-white/15' : 'bg-black/5 text-amber-600 hover:bg-black/10'
              }`}
            >
              {isDark ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
          )}

          {/* User Profile Pill */}
          <button
            type="button"
            onClick={() => { if (mobileOpen) onCloseMobile(); onOpenUserMenu(); }}
            title={currentUser ? `${currentUser.name} (${currentUser.role})` : 'Account'}
            className={`w-full flex items-center ${
              expanded ? 'gap-2.5 px-2.5 py-2 rounded-2xl' : 'justify-center py-1 rounded-full'
            } transition-colors ${
              isDark ? 'hover:bg-white/[0.08]' : 'hover:bg-black/[0.05]'
            }`}
          >
            <div className="relative shrink-0">
              <div className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-extrabold text-white shadow-md ${
                currentUser?.avatarBg || 'bg-indigo-600'
              }`}>
                {currentUser?.avatar || currentUser?.name?.charAt(0)?.toUpperCase() || 'A'}
              </div>
              <span className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-400 ring-2 ${
                isDark ? 'ring-[#161525]' : 'ring-white'
              }`} />
            </div>
            {expanded && (
              <div className="min-w-0 text-left">
                <div className="text-xs font-extrabold truncate leading-tight">
                  {currentUser?.name || 'Admin'}
                </div>
                <div className="text-[10px] text-zinc-400 truncate">
                  {currentUser?.role || 'ADMIN'} • {currentUser?.email || 'synchronous'}
                </div>
              </div>
            )}
          </button>
        </div>
      </div>
    </aside>
  );

  if (!mobileOpen) return sidebar;
  return (
    <dialog ref={dialogRef} className="phone-menu-dialog" aria-labelledby="phone-menu-title"
      onCancel={(event) => { event.preventDefault(); onCloseMobile(); }}
      onClick={(event) => { if (event.target === event.currentTarget) onCloseMobile(); }}>
      <div className="phone-menu-drawer">
        <div className="phone-menu-heading">
          <h2 id="phone-menu-title" className="sr-only">Workspace navigation</h2>
          <img src={isDark ? '/synchronous-logo-dark-v2.png' : '/synchronous-logo-light.png?v=2'}
            alt="Synchronous" className="w-32 h-auto object-contain" />
          <button type="button" onClick={onCloseMobile} aria-label="Close navigation menu"><X size={20} /></button>
        </div>
        {sidebar}
      </div>
    </dialog>
  );
}
