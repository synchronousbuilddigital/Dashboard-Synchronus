import usePhoneViewport from '../../usePhoneViewport';
import React, { useState, useMemo, lazy, Suspense } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { getDepartmentScope, getCombinedPermissionsForRoles, parseWorkRoles } from '../../constants/permissions';
import {
  Home,
  Clock,
  Calendar,
  BookOpen,
  Mail,
  Settings,
  Search,
  Bell,
  Sun,
  Moon,
  Maximize2,
  ChevronRight,
  Play,
  Check,
  Plus,
  RotateCw,
  ExternalLink,
  Users,
  CheckSquare,
  Film,
  Briefcase,
  TrendingUp,
  UserCheck,
  Coffee,
  X,
  Trash2,
  MessageSquare,
  Star,
  Edit3,
  Activity,
  LogOut,
  Shield,
  Sparkles,
  Megaphone,
  Palette,
  Table2,
  LayoutGrid,
  ChevronDown,
  ChevronUp,
  Wallet,
  Code2,
  Menu,
  Video,
  StickyNote
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import OverviewAnalyticsWidget from './OverviewAnalyticsWidget';
import GlassSidebar from './GlassSidebar';
import PaginationBar from '../PaginationBar';
import SlidingTabs from '../SlidingTabs';
import AnimatedNumber from '../AnimatedNumber';
import { api } from '../../api/client';

// Code-split heavy workspace views so initial dashboard load stays fast
const MeetingsView = lazy(() => import('../MeetingsView'));
const CalendarEventsView = lazy(() => import('../CalendarEventsView'));
const CampaignsAdsView = lazy(() => import('../CampaignsAdsView'));
const AccessControlView = lazy(() => import('../AccessControlView'));
const BrandSyncView = lazy(() => import('../BrandSyncView'));
const AttendanceMonSatView = lazy(() => import('../AttendanceMonSatView'));
const PostTrackerSheetView = lazy(() => import('../PostTrackerSheetView'));
const ContentMasterSheetView = lazy(() => import('../ContentMasterSheetView'));
const SalaryManagementView = lazy(() => import('../SalaryManagementView'));
const DevTrackerView = lazy(() => import('../DevTrackerView'));
const NotepadView = lazy(() => import('../NotepadView'));
const TeamChatView = lazy(() => import('../TeamChatView'));

export default function FluentaApp({
  tasks,
  onUpdateTaskColumn,
  onOpenTaskModal,
  onDeleteTask,
  posts,
  contentMaster = [],
  postSheetColumns = [],
  onAddPost,
  onUpdatePost,
  onDeletePost,
  onAddPostSheetColumn,
  onDeletePostSheetColumn,
  onAddContentMaster,
  onUpdateContentMaster,
  onDeleteContentMaster,
  onOpenPostModal,
  members,
  fluentaTheme,
  toggleFluentaDark,
  timeOffList,
  onUpdateTimeOffStatus,
  onAddLeaveRequest,
  clients,
  onOpenClientModal,
  onDeleteClient,
  onIncreaseClientProgress,
  onDeliverClient,
  onUpdateClientEstDate,
  reels,
  onDeleteReel,
  onOpenReelModal,
  attendance,
  attendanceLogs = [],
  onToggleAttendance,
  onMarkDailyAttendance,
  onOpenMemberModal,
  onDeleteMember,
  onOpenChat,
  currentUser,
  googleClientId = '',
  adminUsers = [],
  onCreateAdminUser,
  onUpdateUserAccess,
  onDeleteAdminUser,
  backendOnline,
  auditLogs = [],
  calendarEvents = [],
  onOpenEventModal,
  onDeleteEvent,
  onUpdateEventStatus,
  adCampaigns = [],
  adDailyLogs = [],
  adFunnelRows = [],
  appAcquisitionLogs = [],
  onOpenCampaignModal,
  onSaveCampaign,
  onInlineUpdateCampaign,
  onDeleteCampaign,
  onAddDailyLog,
  onUpdateDailyLog,
  onDeleteDailyLog,
  onUpdateFunnelRow,
  onAddAcquisitionRow,
  onUpdateAcquisitionRow,
  onDeleteAcquisitionRow,
  salaries = [],
  onUpsertSalary,
  devProjects = [],
  onCreateDevProject,
  onUpdateDevProject,
  onAddDevProjectUpdate,
  onDeleteDevProject,
  meetings = [],
  notifications = [],
  onCreateMeeting,
  onJoinMeeting,
  onEndMeeting,
  onDeleteMeeting,
  onMarkNotificationsRead,
  onRefreshData,
  onLogout,
  onOpenLogin
}) {
  const [activeTab, setActiveTab] = useState('Overview');
  const isPhone = usePhoneViewport();
  const PageTransition = isPhone ? React.Fragment : AnimatePresence;
  const Page = isPhone ? 'div' : motion.div;
  const [navDirection, setNavDirection] = useState('forward');
  const resetMobileScroll = React.useCallback((page) => {
    if (page && window.matchMedia('(width < 768px)').matches) page.parentElement.scrollTop = 0;
  }, []);
  const prevTabRef = React.useRef('Overview');
  const [nowClock, setNowClock] = useState(() => new Date());
  const isDark = fluentaTheme === 'dark';

  React.useEffect(() => {
    const id = setInterval(() => setNowClock(new Date()), 30000);
    return () => clearInterval(id);
  }, []);

  const [showNotifications, setShowNotifications] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showThemeMenu, setShowThemeMenu] = useState(false);
  const { themeTemplate, setThemeTemplate, themeTemplates } = useTheme();
  const [showSearchBar, setShowSearchBar] = useState(false);
  const [chartMode, setChartMode] = useState('week');
  const [auditFilter, setAuditFilter] = useState('ALL');
  const [auditPage, setAuditPage] = useState(1);
  const [auditLimit, setAuditLimit] = useState(20);
  const [auditPaged, setAuditPaged] = useState({ items: [], total: 0, totalPages: 1, loading: false });
  const [activeDeliverable, setActiveDeliverable] = useState('Intelexa Ai Video Campaign');
  const [searchQuery, setSearchQuery] = useState('');
  const [taskColumnFilter, setTaskColumnFilter] = useState('ALL');
  const [draggedTaskId, setDraggedTaskId] = useState(null);
  const [dragOverCol, setDragOverCol] = useState(null);
  const [expandedTaskId, setExpandedTaskId] = useState(null);
  const [expandedMemberTasks, setExpandedMemberTasks] = useState({});
  const [brandFilter, setBrandFilter] = useState('ALL');
  const [postViewMode, setPostViewMode] = useState('CARDS');
  const [activePostSheet, setActivePostSheet] = useState('POST_TRACKER');
  const [reelCategoryFilter, setReelCategoryFilter] = useState('ALL');
  const [showLeaveForm, setShowLeaveForm] = useState(false);
  const [leaveForm, setLeaveForm] = useState({ user: 'VAASU', from: '', to: '', days: 1, reason: '' });
  const [pendingCampaignView, setPendingCampaignView] = useState(null);
  const [adminViewDept, setAdminViewDept] = useState('EXECUTIVE');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const navigateToTab = (tabId, { search = '', campaignView = null } = {}) => {
    setActiveTab(tabId);
    setSearchQuery(search);
    if (campaignView) {
      setPendingCampaignView(campaignView);
    }
  };

  // Client project execution levels with interactive +10% progress
  const [clientUnits, setClientUnits] = useState(clients);

  React.useEffect(() => {
    setClientUnits(clients);
  }, [clients]);

  React.useEffect(() => {
    if (activeTab !== 'Audit Log') return;
    let cancelled = false;
    setAuditPaged((prev) => ({ ...prev, loading: true }));
    api.getAuditLogsPage({ page: auditPage, limit: auditLimit, entityType: auditFilter })
      .then((res) => {
        if (cancelled) return;
        if (res && Array.isArray(res.items)) {
          setAuditPaged({
            items: res.items,
            total: res.total,
            totalPages: res.totalPages,
            loading: false
          });
        } else if (Array.isArray(res)) {
          const filtered = res.filter((l) => auditFilter === 'ALL' || l.entity_type === auditFilter);
          setAuditPaged({
            items: filtered.slice((auditPage - 1) * auditLimit, auditPage * auditLimit),
            total: filtered.length,
            totalPages: Math.max(1, Math.ceil(filtered.length / auditLimit)),
            loading: false
          });
        }
      })
      .catch(() => {
        if (cancelled) return;
        const filtered = auditLogs.filter((l) => auditFilter === 'ALL' || l.entity_type === auditFilter);
        setAuditPaged({
          items: filtered.slice((auditPage - 1) * auditLimit, auditPage * auditLimit),
          total: filtered.length,
          totalPages: Math.max(1, Math.ceil(filtered.length / auditLimit)),
          loading: false
        });
      });
    return () => { cancelled = true; };
  }, [activeTab, auditPage, auditLimit, auditFilter, auditLogs]);

  const handleIncreaseClientProgress = (id) => {
    if (onIncreaseClientProgress) {
      onIncreaseClientProgress(id);
      return;
    }
    setClientUnits(prev => prev.map(c => {
      if (c.id === id) {
        const next = Math.min(100, c.executionLevel + 10);
        return { ...c, executionLevel: next, status: next === 100 ? 'COMPLETED' : 'ACTIVE' };
      }
      return c;
    }));
  };

  const handleMarkClientDelivered = (id) => {
    if (onDeliverClient) {
      onDeliverClient(id);
      return;
    }
    setClientUnits(prev => prev.map(c => {
      if (c.id === id) {
        return { ...c, executionLevel: 100, status: 'DELIVERED' };
      }
      return c;
    }));
  };

  const handleUpdateClientEstDate = (id, estCompletion) => {
    if (onUpdateClientEstDate) {
      onUpdateClientEstDate(id, estCompletion);
      return;
    }
    const cleanEst = String(estCompletion || '').trim() || 'EST. TBD';
    setClientUnits(prev => prev.map(c => (c.id === id ? { ...c, estCompletion: cleanEst } : c)));
  };

  const hasPerm = (permKey) => {
    if (!currentUser || currentUser.role === 'ADMIN') return true;
    return Array.isArray(currentUser.permissions) && currentUser.permissions.includes(permKey);
  };

  const allNavItems = [
    { id: 'Overview', icon: Home, perm: 'view_overview' },
    { id: 'Calendar', icon: Calendar, perm: 'view_calendar' },
    { id: 'Events', icon: Sparkles, perm: 'view_events' },
    { id: 'Meetings', icon: Video, perm: 'view_overview' },
    { id: 'Chat', icon: MessageSquare, perm: 'view_overview' },
    { id: 'Notepad', icon: StickyNote, perm: 'view_overview' },
    { id: 'Team', icon: Users, perm: 'view_team' },
    { id: 'Tasks', icon: CheckSquare, perm: 'view_tasks' },
    { id: 'Post Tracker', icon: BookOpen, perm: 'view_posts' },
    { id: 'Campaigns / Ads', icon: Megaphone, perm: 'view_ads' },
    { id: 'Time Off', icon: Clock, perm: 'view_overview' },
    { id: 'Brands', icon: Briefcase, perm: 'view_brandsync' },
    { id: 'Dev Tracker', icon: Code2, perm: 'view_dev_tracker' },
    { id: 'Attendance', icon: UserCheck, perm: 'view_attendance' },
    { id: 'Salary', icon: Wallet, adminOnly: true },
    { id: 'Audit Log', icon: Activity, perm: 'view_audit' },
    { id: 'Access Control', icon: Shield, adminOnly: true }
  ];

  const effectiveUser = useMemo(() => {
    if (!currentUser || currentUser.role !== 'ADMIN') return currentUser;
    if (adminViewDept === 'EXECUTIVE') return currentUser;
    const previewRoles = parseWorkRoles(adminViewDept);
    return {
      ...currentUser,
      role: 'EMPLOYEE',
      department: adminViewDept,
      permissions: getCombinedPermissionsForRoles(previewRoles)
    };
  }, [currentUser, adminViewDept]);

  const deptScope = useMemo(() => getDepartmentScope(effectiveUser), [effectiveUser]);

  const effectiveHasPerm = (permKey) => {
    if (!effectiveUser || effectiveUser.role === 'ADMIN') return true;
    return Array.isArray(effectiveUser.permissions) && effectiveUser.permissions.includes(permKey);
  };

  const navItems = allNavItems.filter((item) => {
    if (item.adminOnly) return currentUser?.role === 'ADMIN';
    return effectiveHasPerm(item.perm);
  });

  React.useEffect(() => {
    if (isPhone || prevTabRef.current === activeTab) return;
    const prevIdx = navItems.findIndex((i) => i.id === prevTabRef.current);
    const nextIdx = navItems.findIndex((i) => i.id === activeTab);
    setNavDirection(nextIdx >= prevIdx ? 'forward' : 'backward');
    prevTabRef.current = activeTab;
  }, [activeTab, navItems, isPhone]);

  // Lightweight cursor-tracking radial spotlight (updates CSS vars directly, zero re-renders)
  React.useEffect(() => {
    const onMove = (e) => {
      if (e.pointerType === 'touch') return;
      const card = e.target?.closest?.('.spotlight-card');
      if (!card) return;
      const rect = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${e.clientX - rect.left}px`);
      card.style.setProperty('--my', `${e.clientY - rect.top}px`);
    };
    document.addEventListener('pointermove', onMove, { passive: true });
    return () => document.removeEventListener('pointermove', onMove);
  }, []);

  const scopedTasks = useMemo(
    () => (deptScope.isUnrestricted ? tasks : tasks.filter(deptScope.matchesTask)),
    [tasks, deptScope]
  );

  const scopedClients = useMemo(() => {
    if (deptScope.isUnrestricted) return clientUnits;
    const matched = clientUnits.filter(deptScope.matchesProject);
    return matched.length > 0 ? matched : clientUnits;
  }, [clientUnits, deptScope]);

  const scopedMembers = useMemo(() => {
    if (deptScope.isUnrestricted) return members;
    const matched = members.filter(deptScope.matchesMember);
    return matched.length > 0 ? matched : members;
  }, [members, deptScope]);

  // Filtering helpers
  const q = searchQuery.toLowerCase().trim();

  const filteredTasks = scopedTasks.filter(t => {
    const matchesSearch = !q ||
      t.title.toLowerCase().includes(q) ||
      t.assignee.toLowerCase().includes(q) ||
      t.code.toLowerCase().includes(q) ||
      (t.adminNotes && t.adminNotes.toLowerCase().includes(q));
    const matchesCol = taskColumnFilter === 'ALL' || t.column === taskColumnFilter;
    return matchesSearch && matchesCol;
  });

  const filteredPosts = posts.filter(p => {
    const matchesSearch = !q ||
      p.company.toLowerCase().includes(q) ||
      p.title.toLowerCase().includes(q) ||
      p.contentId.toLowerCase().includes(q) ||
      p.assignedTo.toLowerCase().includes(q);
    const matchesBrand = brandFilter === 'ALL' || p.company.toLowerCase().includes(brandFilter.toLowerCase());
    return matchesSearch && matchesBrand;
  });

  const filteredMembers = scopedMembers.filter(m => {
    return !q ||
      m.name.toLowerCase().includes(q) ||
      m.email.toLowerCase().includes(q) ||
      m.department.toLowerCase().includes(q);
  });

  const filteredReels = reels.filter(r => {
    const matchesSearch = !q ||
      r.title.toLowerCase().includes(q) ||
      r.category.toLowerCase().includes(q) ||
      r.description.toLowerCase().includes(q);
    const matchesCat = reelCategoryFilter === 'ALL' || r.category.toLowerCase() === reelCategoryFilter.toLowerCase();
    return matchesSearch && matchesCat;
  });

  const filteredClients = clientUnits.filter(c => {
    return !q ||
      c.name.toLowerCase().includes(q) ||
      c.type.toLowerCase().includes(q) ||
      c.lead.toLowerCase().includes(q);
  });

  const filteredAttendance = attendance.filter(a => {
    return !q ||
      a.name.toLowerCase().includes(q) ||
      a.department.toLowerCase().includes(q) ||
      a.status.toLowerCase().includes(q);
  });

  const brandsList = useMemo(() => {
    const map = new Map();
    const add = (raw) => {
      const s = String(raw || '').trim();
      if (!s) return;
      const k = s.toLowerCase();
      if (!map.has(k)) map.set(k, s);
    };
    (clients || []).forEach((c) => add(c.name || c.brand));
    (posts || []).forEach((p) => add(p.company));
    (contentMaster || []).forEach((cm) => add(cm.brand));
    return ['ALL', ...Array.from(map.values())];
  }, [clients, posts, contentMaster]);
  const reelCategories = ['ALL', 'AI AND AUTOMATION', 'SOCIAL MEDIA', 'SEO OPTIMIZATION'];

  // Live-computed Velocity & Burndown Chart Data from DB records (tasks, posts, calendarEvents)
  const velocityChart = React.useMemo(() => {
    const parseDate = (raw) => {
      if (!raw || typeof raw !== 'string') return null;
      const s = raw.trim();
      if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
        const [y, m, d] = s.split('-').map(Number);
        return new Date(y, m - 1, d);
      }
      const dmy = s.match(/^(\d{1,2})-(\d{1,2})-(\d{4})$/);
      if (dmy) return new Date(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1]));
      const p = new Date(s);
      return Number.isNaN(p.getTime()) ? null : p;
    };

    const labels = chartMode === 'week'
      ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
      : Array.from({ length: 7 }, (_, i) => {
        const d = new Date();
        d.setMonth(d.getMonth() - (6 - i));
        return d.toLocaleString('en-US', { month: 'short' });
      });

    const video = new Array(7).fill(0);
    const design = new Array(7).fill(0);
    const dev = new Array(7).fill(0);

    const getBucket = (d) => {
      if (!d) return null;
      if (chartMode === 'week') return d.getDay();
      const nowD = new Date();
      const diffMonths = (nowD.getFullYear() - d.getFullYear()) * 12 + (nowD.getMonth() - d.getMonth());
      const idx = 6 - diffMonths;
      return idx >= 0 && idx < 7 ? idx : null;
    };

    for (const t of tasks) {
      const idx = getBucket(parseDate(t.endDate || t.scheduledDate || t.startDate));
      const b = idx !== null ? idx : 3;
      const weight = t.column === 'COMPLETED' ? 3 : t.column === 'WORKING' ? 2 : 1;
      if (t.category === 'CONTENT') video[b] += weight;
      else if (t.category === 'DESIGN') design[b] += weight;
      else dev[b] += weight;
    }

    for (const p of posts) {
      const idx = getBucket(parseDate(p.date));
      const b = idx !== null ? idx : 1;
      video[b] += 1;
      design[b] += 1;
    }

    for (const ev of calendarEvents) {
      const idx = getBucket(parseDate(ev.eventDate));
      if (idx !== null) dev[idx] += 2;
    }

    const totals = labels.map((_, i) => video[i] + design[i] + dev[i]);
    const maxVal = Math.max(1, ...video, ...design, ...dev);
    const maxTotal = Math.max(1, ...totals);

    const toPoints = (arr) => arr.map((v, i) => ({
      x: Math.round((i / 6) * 600),
      y: Math.round(155 - (v / maxVal) * 120)
    }));

    const buildSmoothPath = (pts) => {
      if (!pts.length) return '';
      let d = `M ${pts[0].x} ${pts[0].y}`;
      for (let i = 0; i < pts.length - 1; i++) {
        const xc = (pts[i].x + pts[i + 1].x) / 2;
        const yc = (pts[i].y + pts[i + 1].y) / 2;
        d += ` Q ${pts[i].x} ${pts[i].y}, ${xc} ${yc}`;
      }
      const last = pts[pts.length - 1];
      d += ` T ${last.x} ${last.y}`;
      return d;
    };

    const designPts = toPoints(design);
    const videoPts = toPoints(video);
    const devPts = toPoints(dev);
    const designPath = buildSmoothPath(designPts);
    const peakIdx = totals.indexOf(Math.max(...totals));

    return {
      labels,
      totals,
      pcts: totals.map((t) => Math.round((t / maxTotal) * 100)),
      videoPath: buildSmoothPath(videoPts),
      designPath,
      designAreaPath: `${designPath} L 600 180 L 0 180 Z`,
      devPath: buildSmoothPath(devPts),
      peakPoint: designPts[peakIdx] || { x: 300, y: 60 },
      peakTotal: totals[peakIdx] || 0,
      peakLabel: labels[peakIdx] || ''
    };
  }, [tasks, posts, calendarEvents, chartMode]);

  return (
    <div className={`paper-canvas p-3 sm:p-5 lg:p-6 h-full overflow-hidden flex gap-4 sm:gap-6 transition-colors duration-300 ${isDark ? 'bg-[#0B0C0E] text-zinc-100' : 'bg-[#f4f5fa] text-zinc-900'
      }`}>
      {/* LEFT FROSTED GLASS SIDEBAR (Desktop Rail + Mobile Slide-Over Drawer) */}
      <GlassSidebar
        navItems={navItems}
        activeTab={activeTab}
        onSelectTab={(tabId) => setActiveTab(tabId)}
        onOpenCampaignDrilldown={(view) => navigateToTab('Campaigns / Ads', { campaignView: view })}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        isDark={isDark}
        themeTemplate={themeTemplate}
        toggleFluentaDark={toggleFluentaDark}
        currentUser={currentUser}
        tasks={tasks}
        timeOffList={timeOffList}
        adCampaigns={adCampaigns}
        clients={clients}
        onOpenUserMenu={() => { setShowUserMenu((prev) => !prev); setShowNotifications(false); }}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
      />

      {/* RIGHT MAIN WORKSPACE COLUMN */}
      <div className="workspace-column flex-1 min-w-0 h-full min-h-0 flex flex-col gap-3 sm:gap-4">
        {/* Compact Top Status & Action Bar */}
        <header className={`workspace-header relative z-40 px-3 py-2 sm:px-4 sm:py-2.5 rounded-2xl border backdrop-blur-xl flex items-center justify-between gap-2 sm:gap-4 transition-all ${isDark
          ? 'bg-white/[0.03] border-white/[0.08] shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_8px_24px_-8px_rgba(0,0,0,0.45)]'
          : 'bg-white/80 border-black/[0.06] shadow-[0_8px_24px_-8px_rgba(15,23,42,0.08)]'
          }`}>
          <div className="flex items-center gap-2 text-xs font-bold shrink-0 whitespace-nowrap">
            <span className="relative flex h-2.5 w-2.5 shrink-0">
              {backendOnline && (
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              )}
              <span className={`relative inline-flex rounded-full h-2.5 w-2.5 ${backendOnline ? 'bg-emerald-400' : 'bg-amber-400'}`} />
            </span>
            <span className="text-zinc-400 font-semibold hidden xl:inline">Workspace</span>
            <span className="opacity-30 hidden xl:inline">/</span>
            <span className={`font-extrabold tracking-tight whitespace-nowrap ${isDark ? 'text-white' : 'text-zinc-950'}`}>{activeTab}</span>
          </div>

          {/* Center Role-Wise Live Operations Strip (auto-hides when search is open to prevent clutter) */}
          {!showSearchBar && (
            <div className="hidden lg:flex items-center gap-1.5 min-w-0">
              <div className={`hidden 2xl:flex px-2.5 py-1 rounded-full border text-[11px] font-semibold items-center gap-1.5 whitespace-nowrap ${isDark
                ? 'bg-white/[0.04] border-white/[0.08] text-zinc-300'
                : 'bg-zinc-50 border-black/[0.06] text-zinc-700'
                }`}>
                <Clock className="w-3 h-3 text-indigo-400 shrink-0" />
                <span className="tabular-nums">
                  {nowClock.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'short' })}
                  {' • '}
                  {nowClock.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>

              <button
                type="button"
                onClick={() => navigateToTab('Tasks')}
                className={`px-2.5 py-1 rounded-full border text-[11px] font-bold flex items-center gap-1 whitespace-nowrap transition hover:scale-[1.02] ${isDark
                  ? 'bg-amber-500/10 border-amber-500/25 text-amber-300 hover:bg-amber-500/20'
                  : 'bg-amber-50 border-amber-200 text-amber-700 hover:bg-amber-100'
                  }`}
                title="Open Tasks Board"
              >
                <CheckSquare className="w-3 h-3 shrink-0" />
                <span className="tabular-nums">
                  {scopedTasks.filter((t) => t.column !== 'COMPLETE' && t.column !== 'COMPLETED').length} Tasks
                </span>
              </button>

              {/* TECH role pill */}
              {!deptScope.isUnrestricted && deptScope.hasRole('TECH') && effectiveHasPerm('view_dev_tracker') && (
                <button
                  type="button"
                  onClick={() => navigateToTab('Dev Tracker')}
                  className={`px-3 py-1.5 rounded-full border text-[11px] font-bold flex items-center gap-1.5 whitespace-nowrap transition hover:scale-[1.02] ${isDark
                    ? 'bg-cyan-500/10 border-cyan-500/25 text-cyan-300 hover:bg-cyan-500/20'
                    : 'bg-cyan-50 border-cyan-200 text-cyan-700 hover:bg-cyan-100'
                    }`}
                  title="Open Dev Tracker"
                >
                  <Code2 className="w-3.5 h-3.5 shrink-0" />
                  <span className="tabular-nums">{devProjects.length} Dev Projects</span>
                </button>
              )}

              {/* MARKETING role pill */}
              {!deptScope.isUnrestricted && deptScope.hasRole('MARKETING') && effectiveHasPerm('view_ads') && (
                <button
                  type="button"
                  onClick={() => navigateToTab('Campaigns / Ads')}
                  className={`px-3 py-1.5 rounded-full border text-[11px] font-bold flex items-center gap-1.5 whitespace-nowrap transition hover:scale-[1.02] ${isDark
                    ? 'bg-rose-500/10 border-rose-500/25 text-rose-300 hover:bg-rose-500/20'
                    : 'bg-rose-50 border-rose-200 text-rose-700 hover:bg-rose-100'
                    }`}
                  title="Open Campaigns / Ads"
                >
                  <Megaphone className="w-3.5 h-3.5 shrink-0" />
                  <span className="tabular-nums">
                    {adCampaigns.filter((c) => String(c.status || '').toUpperCase() === 'ACTIVE').length} Active Ads
                  </span>
                </button>
              )}

              {/* SOCIAL MEDIA or ADMIN pill: Content Master */}
              {(deptScope.isUnrestricted || deptScope.hasRole('SOCIAL MEDIA')) && effectiveHasPerm('view_posts') && (
                <button
                  type="button"
                  onClick={() => {
                    setPostViewMode('SHEET');
                    setActivePostSheet('CONTENT_MASTER');
                    navigateToTab('Post Tracker');
                  }}
                  className={`px-2.5 py-1 rounded-full border text-[11px] font-bold flex items-center gap-1 whitespace-nowrap transition hover:scale-[1.02] ${isDark
                    ? 'bg-indigo-500/10 border-indigo-500/25 text-indigo-300 hover:bg-indigo-500/20'
                    : 'bg-indigo-50 border-indigo-200 text-indigo-700 hover:bg-indigo-100'
                    }`}
                  title="Open Content Master Sheet"
                >
                  <BookOpen className="w-3 h-3 shrink-0" />
                  <span className="tabular-nums">
                    {contentMaster.length} {deptScope.isUnrestricted ? 'Content' : 'My Content'}
                  </span>
                </button>
              )}

              {/* SOCIAL MEDIA-only pill: Posts */}
              {!deptScope.isUnrestricted && deptScope.hasRole('SOCIAL MEDIA') && effectiveHasPerm('view_posts') && (
                <button
                  type="button"
                  onClick={() => {
                    setPostViewMode('SHEET');
                    setActivePostSheet('POST_TRACKER');
                    navigateToTab('Post Tracker');
                  }}
                  className={`px-3 py-1.5 rounded-full border text-[11px] font-bold flex items-center gap-1.5 whitespace-nowrap transition hover:scale-[1.02] ${isDark
                    ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300 hover:bg-emerald-500/20'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                    }`}
                  title="Open Post Tracker Sheet"
                >
                  <Table2 className="w-3.5 h-3.5 shrink-0" />
                  <span className="tabular-nums">{posts.length} Posts</span>
                </button>
              )}

              {/* ADMIN / EXECUTIVE pill: Team Present */}
              {deptScope.isUnrestricted && (
                <button
                  type="button"
                  onClick={() => navigateToTab('Attendance')}
                  className={`px-2.5 py-1 rounded-full border text-[11px] font-bold flex items-center gap-1 whitespace-nowrap transition hover:scale-[1.02] ${isDark
                    ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300 hover:bg-emerald-500/20'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                    }`}
                  title="Open Attendance"
                >
                  <UserCheck className="w-3 h-3 shrink-0" />
                  <span className="tabular-nums">
                    {attendance.filter((a) => String(a.status || '').toUpperCase() === 'PRESENT').length} Present
                  </span>
                </button>
              )}

              {/* Quick action button (only if user can manage tasks) */}
              {effectiveHasPerm('manage_tasks') && (
                <button
                  type="button"
                  onClick={() => onOpenTaskModal && onOpenTaskModal()}
                  className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm flex items-center gap-1 whitespace-nowrap"
                  title="Quick Create Task"
                >
                  <Plus className="w-3 h-3" />
                  <span>Task</span>
                </button>
              )}
            </div>
          )}

          {/* Right Controls Pill (Theme Templates + Search + Bell + Profile) */}
          <div className="workspace-controls relative flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => { setShowThemeMenu((p) => !p); setShowNotifications(false); setShowUserMenu(false); }}
              className={`px-3.5 py-2 rounded-full border text-xs font-bold flex items-center gap-2 shadow-sm transition-all ${isDark
                ? 'bg-[#1d1c2a] border-white/10 text-zinc-200 hover:bg-white/10'
                : 'bg-white border-black/5 text-zinc-800 hover:bg-zinc-50'
                }`}
              title="Switch Theme Template"
            >
              <Palette className="w-3.5 h-3.5 text-indigo-400" />
              <span className="hidden sm:inline">
                {themeTemplates.find((t) => t.id === themeTemplate)?.name || 'Themes'}
              </span>
            </button>

            {showThemeMenu && (
              <div className={`absolute right-0 top-14 w-72 rounded-3xl border shadow-2xl p-3.5 z-50 animate-in fade-in-50 zoom-in-95 ${isDark ? 'bg-[#14171B] border-white/[0.08] text-white' : 'bg-white border-black/10 text-zinc-900'
                }`}>
                <div className="flex items-center justify-between px-1 pb-2.5 mb-2 border-b border-zinc-100 dark:border-white/10">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-zinc-400">
                    Theme Templates
                  </span>
                  <button onClick={() => setShowThemeMenu(false)} className="text-zinc-400 hover:text-zinc-600 dark:hover:text-white">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="space-y-1.5">
                  {themeTemplates.map((tpl) => {
                    const active = themeTemplate === tpl.id;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => { setThemeTemplate(tpl.id); setShowThemeMenu(false); }}
                        className={`w-full p-2.5 rounded-2xl border text-left flex items-center justify-between gap-2 transition-all ${active
                          ? (isDark ? 'bg-white/10 border-indigo-400/50' : 'bg-zinc-100 border-zinc-900/20')
                          : (isDark ? 'border-transparent hover:bg-white/5' : 'border-transparent hover:bg-zinc-50')
                          }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold flex items-center gap-1.5">
                            <span>{tpl.name}</span>
                            {active && <Check className="w-3.5 h-3.5 text-emerald-500" />}
                          </div>
                          <div className="text-[10px] text-zinc-400 truncate">{tpl.subtitle}</div>
                        </div>
                        <div className="flex items-center -space-x-1 shrink-0">
                          {tpl.swatches.map((hex) => (
                            <span
                              key={hex}
                              className="w-4 h-4 rounded-full border border-black/15 dark:border-white/20 shadow-sm"
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className={`flex items-center gap-1 p-1 rounded-full border shadow-sm transition-all ${isDark ? 'bg-[#1d1c2a] border-white/10' : 'bg-white border-black/5'
              }`}>
              {showSearchBar ? (
                <div className="workspace-search flex items-center gap-1.5 px-3 py-1">
                  <Search className="w-3.5 h-3.5 text-zinc-400" />
                  <input
                    type="text"
                    autoFocus
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    aria-label="Search workspace" placeholder="Search..."
                    className="bg-transparent border-none outline-none text-xs w-28 sm:w-36 placeholder:text-zinc-400"
                  />
                  <button
                    aria-label="Close search" onClick={() => { setSearchQuery(''); setShowSearchBar(false); }}
                    className="text-zinc-400 hover:text-zinc-600 dark:hover:text-white"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setShowSearchBar(true)}
                  className="w-9 h-9 rounded-full flex items-center justify-center text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white transition-colors"
                  title="Search"
                >
                  <Search className="w-4 h-4" />
                </button>
              )}

              <button
                onClick={() => setShowNotifications(prev => !prev)}
                className="w-9 h-9 rounded-full flex items-center justify-center text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white relative transition-colors"
                title="Notifications"
              >
                <Bell className="w-4 h-4" />
                {(tasks.filter(t => t.column === 'PENDING').length > 0 || notifications.some(n => !n.isRead)) && (
                  <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-rose-500" />
                )}
              </button>

              <button
                onClick={() => { setShowUserMenu(prev => !prev); setShowNotifications(false); }}
                className={`w-9 h-9 rounded-full ring-2 ring-white dark:ring-[#0B0C0E] relative cursor-pointer flex items-center justify-center text-xs font-extrabold text-white shadow-sm ${isDark ? 'bg-[#1F242C] border border-white/10' : (currentUser?.avatarBg || 'bg-zinc-900')
                  }`}
                title={currentUser ? `${currentUser.name} (${currentUser.role})` : 'Account'}
              >
                {currentUser?.avatar || currentUser?.name?.charAt(0)?.toUpperCase() || 'A'}
              </button>
            </div>

            {/* User Profile & Session Menu Popover */}
            {showUserMenu && (
              <div className={`absolute right-0 top-14 w-72 rounded-3xl border shadow-2xl p-4 z-50 animate-in fade-in-50 zoom-in-95 ${isDark ? 'bg-[#14171B] border-white/[0.08] text-white' : 'bg-white border-black/5 text-zinc-900'
                }`}>
                <div className="flex items-center justify-between pb-3 border-b border-zinc-100 dark:border-white/5">
                  <div>
                    <div className="text-sm font-extrabold">{currentUser?.name || 'Admin (Offline)'}</div>
                    <div className="text-[11px] text-zinc-400">{currentUser?.email || 'Static preview mode'}</div>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/15 text-indigo-400 border border-indigo-500/20">
                    {currentUser?.role || 'PREVIEW'}
                  </span>
                </div>

                <div className="py-2.5 flex items-center justify-between text-xs">
                  <span className="text-zinc-400">Database Sync</span>
                  <span className={`font-bold flex items-center gap-1.5 ${backendOnline ? 'text-emerald-500' : 'text-amber-500'}`}>
                    <span className={`w-2 h-2 rounded-full ${backendOnline ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'}`} />
                    {backendOnline ? 'Live Connected' : 'Local Fallback'}
                  </span>
                </div>

                <div className="pt-2 border-t border-zinc-100 dark:border-white/5 flex flex-col gap-1.5">
                  {(!currentUser || currentUser.role === 'ADMIN') && (
                    <button
                      onClick={() => { setActiveTab('Access Control'); setShowUserMenu(false); }}
                      className="w-full px-3 py-2 rounded-xl text-xs font-bold text-left hover:bg-zinc-100 dark:hover:bg-white/5 flex items-center gap-2"
                    >
                      <Shield className="w-3.5 h-3.5 text-emerald-500" />
                      <span>Access Control &amp; Google IDs</span>
                    </button>
                  )}
                  {hasPerm('view_audit') && (
                    <button
                      onClick={() => { setActiveTab('Audit Log'); setShowUserMenu(false); }}
                      className="w-full px-3 py-2 rounded-xl text-xs font-bold text-left hover:bg-zinc-100 dark:hover:bg-white/5 flex items-center gap-2"
                    >
                      <Activity className="w-3.5 h-3.5 text-purple-500" />
                      <span>View Company Audit Log</span>
                    </button>
                  )}
                  {onLogout && (
                    <button
                      onClick={() => { setShowUserMenu(false); onLogout(); }}
                      className="w-full px-3 py-2 rounded-xl text-xs font-bold text-left text-rose-500 hover:bg-rose-500/10 flex items-center gap-2"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>{currentUser ? 'Sign Out / Switch User' : 'Sign In'}</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Custom Notifications Popover (replaces native browser alert) */}
            {showNotifications && (
              <div className={`absolute right-0 top-14 w-80 rounded-3xl border shadow-2xl p-4 z-50 animate-in fade-in-50 zoom-in-95 ${isDark ? 'bg-[#14171B] border-white/[0.08] text-white' : 'bg-white border-black/5 text-zinc-900'
                }`}>
                <div className="flex items-center justify-between mb-3 pb-2 border-b border-zinc-100 dark:border-white/5">
                  <span className="text-xs font-extrabold uppercase tracking-wider">Synchronous Alerts</span>
                  <div className="flex items-center gap-2">
                    {notifications.some(n => !n.isRead) && onMarkNotificationsRead && (
                      <button
                        type="button"
                        onClick={onMarkNotificationsRead}
                        className="text-[10px] font-bold text-blue-400 hover:underline"
                      >
                        Mark read
                      </button>
                    )}
                    <button onClick={() => setShowNotifications(false)} className="text-zinc-400 hover:text-zinc-600 dark:hover:text-white">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {notifications.map((n) => {
                    const roomMatch = (n.link || '').match(/^\/video-call\/(.+)$/);
                    const targetMeeting = roomMatch
                      ? meetings.find((m) => m.roomName === roomMatch[1]) || { roomName: roomMatch[1], title: n.title }
                      : null;
                    return (
                      <div
                        key={n.id}
                        onClick={() => {
                          if (targetMeeting && onJoinMeeting) {
                            onJoinMeeting(targetMeeting);
                            setShowNotifications(false);
                          } else {
                            setActiveTab('Meetings');
                            setShowNotifications(false);
                          }
                        }}
                        className={`p-2.5 rounded-2xl cursor-pointer transition-colors ${n.isRead
                          ? 'bg-zinc-50 dark:bg-white/5 hover:bg-zinc-100 dark:hover:bg-white/10'
                          : 'bg-blue-500/10 border border-blue-500/25 hover:bg-blue-500/15'
                          }`}
                      >
                        <div className="flex items-center justify-between text-[11px] font-bold">
                          <span className="text-blue-400 flex items-center gap-1">
                            <Video className="w-3 h-3" /> {n.title}
                          </span>
                          {!n.isRead && <span className="w-1.5 h-1.5 rounded-full bg-blue-400" />}
                        </div>
                        <p className="text-xs font-medium mt-0.5 text-zinc-600 dark:text-zinc-300">{n.message}</p>
                        {targetMeeting && (
                          <span className="inline-block mt-1 text-[10px] font-bold text-emerald-500">Click to Join Call →</span>
                        )}
                      </div>
                    );
                  })}
                  {tasks.filter(t => t.column === 'PENDING').length === 0 && notifications.length === 0 ? (
                    <p className="text-xs text-zinc-400 py-3 text-center">All tasks and meetings are up to date.</p>
                  ) : (
                    tasks.filter(t => t.column === 'PENDING').map(t => (
                      <div
                        key={t.id}
                        onClick={() => { setActiveTab('Tasks'); setShowNotifications(false); }}
                        className="p-2.5 rounded-2xl bg-zinc-50 dark:bg-white/5 hover:bg-zinc-100 dark:hover:bg-white/10 cursor-pointer transition-colors"
                      >
                        <div className="flex items-center justify-between text-[11px] font-bold">
                          <span className="text-orange-500">{t.code}</span>
                          <span className="text-zinc-400">{t.assignee}</span>
                        </div>
                        <p className="text-xs font-semibold truncate mt-0.5">{t.title}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </header>

        {/* Compact Mobile / Tablet Role-Wise Quick Bar */}
        <div className="hidden md:flex lg:hidden items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 shrink-0">
          <button
            type="button"
            onClick={() => navigateToTab('Tasks')}
            className={`px-2.5 py-1.5 rounded-full border text-[11px] font-bold flex items-center gap-1 whitespace-nowrap shrink-0 ${isDark
              ? 'bg-amber-500/10 border-amber-500/25 text-amber-300'
              : 'bg-amber-50 border-amber-200 text-amber-700'
              }`}
          >
            <CheckSquare className="w-3 h-3 shrink-0" />
            <span className="tabular-nums">
              {scopedTasks.filter((t) => t.column !== 'COMPLETE' && t.column !== 'COMPLETED').length} Tasks
            </span>
          </button>

          {!deptScope.isUnrestricted && deptScope.hasRole('TECH') && effectiveHasPerm('view_dev_tracker') && (
            <button
              type="button"
              onClick={() => navigateToTab('Dev Tracker')}
              className={`px-2.5 py-1.5 rounded-full border text-[11px] font-bold flex items-center gap-1 whitespace-nowrap shrink-0 ${isDark ? 'bg-cyan-500/10 border-cyan-500/25 text-cyan-300' : 'bg-cyan-50 border-cyan-200 text-cyan-700'
                }`}
            >
              <Code2 className="w-3 h-3 shrink-0" />
              <span className="tabular-nums">{devProjects.length} Dev</span>
            </button>
          )}

          {!deptScope.isUnrestricted && deptScope.hasRole('MARKETING') && effectiveHasPerm('view_ads') && (
            <button
              type="button"
              onClick={() => navigateToTab('Campaigns / Ads')}
              className={`px-2.5 py-1.5 rounded-full border text-[11px] font-bold flex items-center gap-1 whitespace-nowrap shrink-0 ${isDark ? 'bg-rose-500/10 border-rose-500/25 text-rose-300' : 'bg-rose-50 border-rose-200 text-rose-700'
                }`}
            >
              <Megaphone className="w-3 h-3 shrink-0" />
              <span className="tabular-nums">
                {adCampaigns.filter((c) => String(c.status || '').toUpperCase() === 'ACTIVE').length} Ads
              </span>
            </button>
          )}

          {(deptScope.isUnrestricted || deptScope.hasRole('SOCIAL MEDIA')) && effectiveHasPerm('view_posts') && (
            <button
              type="button"
              onClick={() => {
                setPostViewMode('SHEET');
                setActivePostSheet('CONTENT_MASTER');
                navigateToTab('Post Tracker');
              }}
              className={`px-2.5 py-1.5 rounded-full border text-[11px] font-bold flex items-center gap-1 whitespace-nowrap shrink-0 ${isDark ? 'bg-indigo-500/10 border-indigo-500/25 text-indigo-300' : 'bg-indigo-50 border-indigo-200 text-indigo-700'
                }`}
            >
              <BookOpen className="w-3 h-3 shrink-0" />
              <span className="tabular-nums">{contentMaster.length} Content</span>
            </button>
          )}

          {effectiveHasPerm('manage_tasks') && (
            <button
              type="button"
              onClick={() => onOpenTaskModal && onOpenTaskModal()}
              className="px-2.5 py-1.5 rounded-full text-[11px] font-bold bg-indigo-600 text-white flex items-center gap-1 whitespace-nowrap shrink-0 shadow-sm"
            >
              <Plus className="w-3 h-3" />
              <span>Task</span>
            </button>
          )}
        </div>

        {/* =================================================== */}
        {/* MAIN VIEW CONTENT AREA (Scrollable independently)   */}
        {/* =================================================== */}
        <div className="workspace-feed flex-1 min-h-0 overflow-y-auto overflow-x-hidden pr-0 md:pr-1 pb-4 md:pb-8 no-scrollbar md:scrollbar-auto">
          {!isPhone && <>
            <div key={`beam-${activeTab}`} className="motion-route-beam" aria-hidden="true" />
            <div key={`curtain-${activeTab}`} className="motion-curtain-wipe" aria-hidden="true" />
          </>}
          <PageTransition {...(isPhone ? {} : { mode: 'wait' })}>
            <Page key={activeTab} ref={resetMobileScroll} className="workspace-page"
              {...(isPhone ? {} : {
                initial: { opacity: 0, x: navDirection === 'backward' ? -38 : 38, scale: 0.985 },
                animate: { opacity: 1, x: 0, scale: 1 },
                exit: { opacity: 0, x: navDirection === 'backward' ? 28 : -28, scale: 0.988 },
                transition: { type: 'spring', stiffness: 360, damping: 30, mass: 0.75 }
              })}
            >
              <Suspense
                fallback={
                  <div className="flex items-center justify-center py-20 text-xs font-bold uppercase tracking-wider text-zinc-400">
                    Loading {activeTab}...
                  </div>
                }
              >

                {/* =================================================== */}
                {/* VIEW 1: FLUENTA OVERVIEW (Exact Cards from Video)   */}
                {/* =================================================== */}
                {activeTab === 'Overview' && (
                  <div className="space-y-5 sm:space-y-6">
                    <div className="overview-intro flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <span className="overview-date hidden">{nowClock.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}</span>
                        <div className="flex items-center gap-2.5 flex-wrap">
                          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight"><span className="hidden md:inline">Operations Dashboard</span><span className="md:hidden">Workspace overview</span></h1>
                          {!deptScope.isUnrestricted && (
                            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-indigo-500/15 text-indigo-400 border border-indigo-500/20 uppercase tracking-wider">
                              {deptScope.label}
                            </span>
                          )}
                        </div>
                        <p className="hidden md:block text-xs text-zinc-400 mt-1">
                          Live metrics across {scopedMembers.length} team members and {scopedClients.length} client brands
                        </p>
                      </div>

                      <dl className="phone-metrics hidden" aria-label="Workspace totals">
                        {[[scopedTasks.filter(t => !['COMPLETE', 'COMPLETED'].includes(t.column)).length, 'Open tasks'], [scopedClients.length, 'Brands'], [scopedMembers.length, 'Members']].map(([count, label]) => (
                          <div key={label}><dt>{label}</dt><dd>{count}</dd></div>
                        ))}
                      </dl>
                      <div className="overview-actions flex items-center gap-2 flex-wrap">
                        {currentUser?.role === 'ADMIN' && (
                          <select
                            value={adminViewDept}
                            onChange={(e) => setAdminViewDept(e.target.value)}
                            title="Switch Admin Dashboard Role View"
                            className={`px-3 py-2 rounded-full text-xs font-bold border outline-none cursor-pointer ${isDark
                              ? 'bg-[#181924] border-white/10 text-indigo-300'
                              : 'bg-white border-zinc-200 text-indigo-700'
                              }`}
                          >
                            <option value="EXECUTIVE">Admin: All 3 Roles</option>
                            <option value="TECH">Preview: Tech Only</option>
                            <option value="MARKETING">Preview: Marketing Only</option>
                            <option value="SOCIAL MEDIA">Preview: Social Media Only</option>
                          </select>
                        )}
                        {effectiveHasPerm('manage_tasks') && (
                          <button
                            onClick={() => onOpenTaskModal()}
                            className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 border ${isDark
                              ? 'bg-white/[0.04] hover:bg-white/[0.08] border-white/[0.1] text-zinc-100'
                              : 'bg-white hover:bg-zinc-50 border-zinc-200 text-zinc-900'
                              }`}
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>New Task</span>
                          </button>
                        )}
                        {(effectiveHasPerm('view_posts') || effectiveHasPerm('manage_posts')) && (
                          <button
                            onClick={onOpenPostModal}
                            className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#2563EB] hover:bg-[#1D4ED8] text-white shadow-sm flex items-center gap-1.5"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Track Post</span>
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="overview-grid grid grid-cols-1 lg:grid-cols-12 gap-5">
                      {/* Left Column: Live Deliverables Focus (4 cols) */}
                      <div className={`lg:col-span-4 p-6 rounded-3xl border flex flex-col justify-between transition-all ${isDark ? 'saas-card-dark border-white/[0.08]' : 'saas-card-light border-black/[0.06]'
                        }`}>
                        <div>
                          <div className="flex items-center justify-between mb-4">
                            <div>
                              <h2 className="text-base font-extrabold">Live Deliverables</h2>
                              <p className="text-xs text-zinc-400">High priority brand campaigns</p>
                            </div>
                            <button
                              aria-label="Open brands"
                              onClick={() => setActiveTab('Brands')}
                              className="w-8 h-8 rounded-full border border-zinc-200 dark:border-white/10 flex items-center justify-center text-zinc-400 hover:text-zinc-600 dark:hover:text-white"
                            >
                              <Maximize2 className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          {/* Live Deliverable Cards computed from Brands */}
                          <div className="deliverable-list space-y-3">
                            {scopedClients.slice(0, 3).map((proj, idx) => {
                              const styles = [
                                {
                                  wrap: isDark
                                    ? 'bg-[#101215] border border-white/[0.07] hover:border-white/[0.15] text-zinc-100'
                                    : 'bg-[#f8f9fb] border border-zinc-200 text-zinc-900',
                                  ring: 'ring-blue-500/60',
                                  sub: isDark ? 'text-zinc-500' : 'text-zinc-500',
                                  meta: isDark ? 'text-zinc-400' : 'text-zinc-600',
                                  badge: isDark ? 'bg-emerald-500/12 text-emerald-400 border border-emerald-500/20' : 'bg-emerald-50 text-emerald-700',
                                  track: isDark ? 'bg-white/[0.07]' : 'bg-zinc-200',
                                  bar: 'bg-blue-500'
                                },
                                {
                                  wrap: isDark
                                    ? 'bg-[#101215] border border-white/[0.07] hover:border-white/[0.15] text-zinc-100'
                                    : 'bg-[#f8f9fb] border border-zinc-200 text-zinc-900',
                                  ring: 'ring-blue-500/60',
                                  sub: isDark ? 'text-zinc-500' : 'text-zinc-500',
                                  meta: isDark ? 'text-zinc-400' : 'text-zinc-600',
                                  badge: isDark ? 'bg-blue-500/12 text-blue-400 border border-blue-500/20' : 'bg-blue-50 text-blue-700',
                                  track: isDark ? 'bg-white/[0.07]' : 'bg-zinc-200',
                                  bar: 'bg-blue-400'
                                },
                                {
                                  wrap: isDark
                                    ? 'bg-[#101215] border border-white/[0.07] hover:border-white/[0.15] text-zinc-100'
                                    : 'bg-[#f8f9fb] border border-zinc-200 text-zinc-900',
                                  ring: 'ring-blue-500/60',
                                  sub: isDark ? 'text-zinc-500' : 'text-zinc-500',
                                  meta: isDark ? 'text-zinc-400' : 'text-zinc-600',
                                  badge: isDark ? 'bg-white/[0.06] text-zinc-300 border border-white/[0.1]' : 'bg-zinc-100 text-zinc-700',
                                  track: isDark ? 'bg-white/[0.07]' : 'bg-zinc-200',
                                  bar: 'bg-emerald-500/80'
                                }
                              ][idx % 3];
                              return (
                                <div
                                  role="button" tabIndex={0}
                                  onKeyDown={(event) => {
                                    if (event.key === 'Enter' || event.key === ' ') {
                                      event.preventDefault();
                                      setActiveDeliverable(proj.name);
                                    }
                                  }}
                                  key={proj.id}
                                  onClick={() => setActiveDeliverable(proj.name)}
                                  className={`deliverable-row p-5 rounded-2xl cursor-pointer transition-all ${styles.wrap} ${activeDeliverable === proj.name ? `ring-2 ${styles.ring}` : 'opacity-95 hover:opacity-100'
                                    }`}
                                >
                                  <div className="flex items-center justify-between text-xs mb-2">
                                    <span className={`font-bold tracking-wider uppercase text-[10px] ${styles.sub}`}>{proj.type}</span>
                                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${styles.badge}`}>{proj.status}</span>
                                  </div>
                                  <h3 className="font-extrabold text-base leading-snug">{proj.name}</h3>
                                  <p className={`text-xs mt-1 ${styles.meta}`}>Lead: {proj.lead} • Budget: {proj.budget}</p>

                                  <div className="mt-4 flex items-center justify-between text-xs">
                                    <span className={`font-semibold ${styles.sub}`}>Execution</span>
                                    <span className="font-bold font-mono">{proj.executionLevel}%</span>
                                  </div>
                                  <div className={`w-full h-1.5 rounded-full overflow-hidden mt-1.5 ${styles.track}`}>
                                    <div className={`h-full rounded-full transition-all duration-500 ${styles.bar}`} style={{ width: `${proj.executionLevel}%` }} />
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>

                        <div className="pt-4 border-t border-zinc-100 dark:border-white/5 flex items-center justify-between text-xs">
                          <span className="text-zinc-400">Total Pipeline</span>
                          <button
                            onClick={() => setActiveTab('Tasks')}
                            className="font-bold text-indigo-500 hover:underline flex items-center gap-1"
                          >
                            <span>View Tasks ({scopedTasks.length})</span>
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Right Column: Interactive Multi-View Workspace Analytics (8 cols) */}
                      <div className="lg:col-span-8 space-y-5">
                        <OverviewAnalyticsWidget
                          tasks={scopedTasks}
                          posts={deptScope.hasRole('SOCIAL MEDIA') ? posts : []}
                          reels={deptScope.hasRole('SOCIAL MEDIA') ? reels : []}
                          members={scopedMembers}
                          adCampaigns={deptScope.hasRole('MARKETING') ? adCampaigns : []}
                          clients={scopedClients}
                          isDark={isDark}
                          onNavigateTab={navigateToTab}
                          allowedViews={deptScope.overviewViews}
                          defaultView={deptScope.defaultOverviewView}
                          scopeLabel={deptScope.isUnrestricted ? '' : deptScope.label}
                        />

                        {/* Bottom Row: Active Tasks Progress & Team Leaderboard */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                          {/* Active Tasks Progress Card */}
                          <div className={`p-6 rounded-3xl border shadow-xl ${isDark ? 'bg-[#14171B] border-white/[0.07]' : 'bg-white border-black/5'
                            }`}>
                            <div className="flex items-center justify-between mb-4">
                              <div>
                                <h3 className="font-extrabold text-sm">Active Deliverables</h3>
                                <p className="text-[11px] text-zinc-400">Production completion status</p>
                              </div>
                              <span
                                onClick={() => setActiveTab('Tasks')}
                                className="text-xs text-zinc-400 font-semibold cursor-pointer hover:text-zinc-600 dark:hover:text-white"
                              >
                                Tasks Board ▾
                              </span>
                            </div>

                            <div className="space-y-3">
                              {scopedTasks.slice(0, 4).map((t) => {
                                const pct = t.column === 'COMPLETED' ? 100 : t.column === 'WORKING' ? 55 : 15;
                                const icon = t.category === 'CONTENT' ? '🎥' : t.category === 'DESIGN' ? '🎨' : t.category === 'TECH' ? '⚡' : '📦';
                                return (
                                  <div
                                    key={t.id}
                                    onClick={() => setActiveTab('Tasks')}
                                    className="flex items-center gap-3 cursor-pointer hover:opacity-85 transition-opacity"
                                  >
                                    <span className="w-7 h-7 rounded-xl bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-xs">
                                      {icon}
                                    </span>
                                    <div className="flex-1 min-w-0">
                                      <div className="text-xs font-semibold leading-tight truncate">{t.title}</div>
                                      <div className="w-full h-1.5 rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden mt-1">
                                        <div
                                          className={`h-full rounded-full transition-all duration-500 ${pct === 100 ? 'bg-emerald-500/85' : pct >= 50 ? 'bg-blue-500' : 'bg-amber-500/85'
                                            }`}
                                          style={{ width: `${pct}%` }}
                                        />
                                      </div>
                                    </div>
                                    <span className="text-xs font-mono font-bold">{pct}%</span>
                                  </div>
                                );
                              })}
                            </div>
                          </div>

                          {/* Team Leaderboard Card */}
                          <div className={`p-6 rounded-3xl border shadow-xl ${isDark ? 'bg-[#14171B] border-white/[0.07]' : 'bg-white border-black/5'
                            }`}>
                            <div className="flex items-center justify-between mb-4">
                              <div>
                                <h3 className="font-extrabold text-sm">Team Velocity</h3>
                                <p className="text-[11px] text-zinc-400">Top performers this cycle</p>
                              </div>
                              <button
                                onClick={() => setActiveTab('Team')}
                                className="text-xs font-semibold text-blue-400 hover:underline"
                              >
                                All Members
                              </button>
                            </div>

                            <div className="space-y-3">
                              {[...scopedMembers].sort((a, b) => b.score - a.score).slice(0, 4).map((m) => (
                                <div key={m.id} className="flex items-center justify-between">
                                  <div className="flex items-center gap-2.5">
                                    <div className={`w-8 h-8 rounded-xl flex items-center justify-center text-xs font-bold shadow-sm ${isDark ? 'bg-[#1F242C] border border-white/10 text-zinc-200' : `text-white ${m.avatarBg}`
                                      }`}>
                                      {m.avatar}
                                    </div>
                                    <div>
                                      <div className="text-xs font-bold leading-tight">{m.name}</div>
                                      <div className="text-[10px] text-zinc-400">{m.department}</div>
                                    </div>
                                  </div>
                                  <div className="text-right">
                                    <span className="text-xs font-extrabold font-mono text-emerald-500">{m.score}</span>
                                    <span className="text-[10px] text-zinc-400 block">{m.performanceRate}%</span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* =================================================== */}
                {/* VIEW 2: TEAM ROSTER                                 */}
                {/* =================================================== */}
                {activeTab === 'Team' && (
                  <div className="space-y-6 animate-in fade-in-50 duration-300">
                    <div className="flex items-center justify-between">
                      <div>
                        <h1 className="text-3xl font-extrabold tracking-tight">Team Roster</h1>
                        <p className="text-xs text-zinc-400 mt-1">Individual performance rates, active tasks, and member scores</p>
                      </div>

                      {currentUser?.role === 'ADMIN' && (
                        <button
                          onClick={onOpenMemberModal}
                          className="px-4 py-2 rounded-full text-xs font-bold bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 shadow-md flex items-center gap-1.5"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add Member</span>
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 items-start">
                      {filteredMembers.map((m) => {
                        const isCardOpen = Boolean(expandedMemberTasks[m.id]);
                        const memberTasks = m.tasks || [];
                        return (
                          <div
                            key={m.id}
                            className={`spotlight-card p-5 rounded-3xl border shadow-xl flex flex-col justify-between transition-all ${isDark ? 'bg-[#181924] border-white/5' : 'bg-white border-black/5'
                              }`}
                          >
                            <div>
                              <div className="flex items-start justify-between gap-3">
                                <div className="flex items-center gap-3 min-w-0">
                                  <div className={`w-11 h-11 rounded-2xl flex items-center justify-center font-extrabold text-base text-white shadow-md shrink-0 ${m.avatarBg}`}>
                                    {m.avatar}
                                  </div>
                                  <div className="min-w-0">
                                    <h3 className="font-extrabold text-base leading-tight truncate">{m.name}</h3>
                                    <p className="text-xs text-zinc-400 font-medium truncate max-w-[170px]">{m.email}</p>
                                    <div className="flex items-center gap-1.5 flex-wrap mt-1">
                                      <span className="inline-block px-2 py-0.5 rounded-full text-[9px] font-bold tracking-wider uppercase bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 border border-blue-100 dark:border-blue-900/40 whitespace-nowrap">
                                        {m.department}
                                      </span>
                                      {m.role && (
                                        <span className="inline-block px-2 py-0.5 rounded-full text-[9px] font-bold uppercase bg-purple-500/15 text-purple-400 border border-purple-500/20 whitespace-nowrap">
                                          {m.role}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </div>

                                <div className="flex items-center gap-1 shrink-0">
                                  {currentUser?.role === 'ADMIN' && (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => navigateToTab('Access Control', { search: m.name })}
                                        className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-indigo-500/15 text-indigo-400 hover:bg-indigo-500/25 border border-indigo-500/20 whitespace-nowrap shrink-0"
                                        title="Manage Role & Access Control"
                                      >
                                        Access ↗
                                      </button>
                                      <button
                                        onClick={() => onDeleteMember(m.id)}
                                        className="p-1.5 rounded-xl text-zinc-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                                        title="Delete Member"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </>
                                  )}
                                </div>
                              </div>

                              {/* Single Dropdown Toggle for Performance, Active/Score & Recent Tasks */}
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedMemberTasks((prev) => ({
                                    ...prev,
                                    [m.id]: !prev[m.id]
                                  }))
                                }
                                className={`mt-4 w-full px-3 py-2 rounded-xl border text-[10px] font-bold uppercase tracking-wider flex items-center justify-between transition ${isDark
                                  ? 'bg-white/[0.03] border-white/10 text-zinc-300 hover:bg-white/[0.06]'
                                  : 'bg-zinc-50 border-zinc-200/80 text-zinc-600 hover:bg-zinc-100'
                                  }`}
                              >
                                <span className="flex items-center gap-2">
                                  <span>{isCardOpen ? 'Hide Details' : 'Performance & Tasks'}</span>
                                  <span className="font-mono text-emerald-500">
                                    <AnimatedNumber value={m.performanceRate} suffix="%" />
                                  </span>
                                </span>
                                {isCardOpen ? (
                                  <ChevronUp className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                                ) : (
                                  <ChevronDown className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                                )}
                              </button>

                              <div className="accordion-grid" data-open={isCardOpen ? 'true' : 'false'}>
                                <div className="accordion-inner">
                                  <div className="pt-4 space-y-4">
                                    <div>
                                      <div className="flex items-center justify-between text-xs font-bold mb-1.5">
                                        <span className="text-zinc-400 uppercase tracking-wider text-[10px]">Performance Rate</span>
                                        <span className="font-mono">{m.performanceRate}%</span>
                                      </div>
                                      <div className="w-full h-2 rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
                                        <div
                                          className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                                          style={{ width: `${m.performanceRate}%` }}
                                        />
                                      </div>
                                    </div>

                                    <div className="grid grid-cols-2 gap-3">
                                      <div className="p-3 rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-100 dark:border-zinc-800">
                                        <span className="text-[10px] font-semibold text-zinc-400 uppercase block mb-1">Active</span>
                                        <span className="text-xl font-extrabold"><AnimatedNumber value={m.activeTasks} /></span>
                                      </div>
                                      <div className="p-3 rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-100 dark:border-zinc-800">
                                        <span className="text-[10px] font-semibold text-zinc-400 uppercase block mb-1">Score</span>
                                        <span className="text-xl font-extrabold text-emerald-500"><AnimatedNumber value={m.score} /></span>
                                      </div>
                                    </div>

                                    <div className="space-y-1.5">
                                      <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider block">
                                        Recent Tasks ({memberTasks.length})
                                      </span>
                                      {memberTasks.length === 0 ? (
                                        <div className="p-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-800/30 text-[11px] text-zinc-400 text-center">
                                          No tasks assigned yet
                                        </div>
                                      ) : (
                                        memberTasks.slice(0, 5).map((t, idx) => (
                                          <div
                                            key={idx}
                                            className="p-2 rounded-xl bg-zinc-50 dark:bg-zinc-800/40 text-xs flex items-center justify-between gap-2"
                                          >
                                            <span className="font-semibold truncate min-w-0">
                                              {t.title} <span className="text-[10px] opacity-60">({t.id})</span>
                                            </span>
                                            <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 whitespace-nowrap shrink-0">
                                              {t.status}
                                            </span>
                                          </div>
                                        ))
                                      )}
                                    </div>
                                  </div>
                                </div>
                              </div>
                            </div>

                            <div className="mt-4 pt-3 border-t border-zinc-100 dark:border-white/5 flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5">
                                {(() => {
                                  const att = attendance.find((a) => a.name.toLowerCase() === m.name.toLowerCase());
                                  const isPresent = att?.status === 'PRESENT';
                                  return (
                                    <button
                                      onClick={() => navigateToTab('Attendance', { search: m.name })}
                                      title="View in Attendance"
                                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold border transition-colors whitespace-nowrap ${isPresent
                                        ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/20'
                                        : 'bg-zinc-500/10 text-zinc-400 border-zinc-500/20 hover:text-zinc-200'
                                        }`}
                                    >
                                      {att?.status || 'OFFLINE'}
                                    </button>
                                  );
                                })()}
                                <button
                                  onClick={() => navigateToTab('Tasks', { search: m.name })}
                                  className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 hover:bg-indigo-500/20 whitespace-nowrap"
                                >
                                  View Tasks
                                </button>
                              </div>
                              <button
                                onClick={() => onOpenTaskModal({ assignee: m.name })}
                                className="px-3 py-1 rounded-full text-xs font-bold bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 whitespace-nowrap"
                              >
                                Assign Task
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* =================================================== */}
                {/* VIEW 3: TASKS KANBAN                                */}
                {/* =================================================== */}
                {activeTab === 'Tasks' && (
                  <div className="space-y-6 animate-in fade-in-50 duration-300">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <h1 className="text-3xl font-extrabold tracking-[-0.025em]">Tasks Board</h1>
                        <p className="text-xs text-zinc-400 mt-1">Pending, Working, and Completed task flows • Drag cards to update status</p>
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <div className={`task-filters flex items-center p-1 rounded-full border backdrop-blur-md ${isDark ? 'bg-white/[0.04] border-white/[0.08]' : 'bg-white border-zinc-200 shadow-sm'
                          }`}>
                          {['ALL', 'PENDING', 'WORKING', 'COMPLETED'].map(c => (
                            <button
                              key={c}
                              onClick={() => setTaskColumnFilter(c)}
                              className={`px-3.5 py-1.5 rounded-full text-[11px] tracking-wide transition-all ${taskColumnFilter === c
                                ? (isDark ? 'bg-white text-zinc-950 font-extrabold shadow-sm' : 'bg-zinc-900 text-white font-extrabold shadow-sm')
                                : 'text-zinc-400 font-semibold hover:text-zinc-200'
                                }`}
                            >
                              {c}
                            </button>
                          ))}
                        </div>

                        <button
                          onClick={() => onOpenTaskModal()}
                          className="px-4 py-2 rounded-full text-xs font-bold bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white shadow-lg shadow-indigo-600/25 flex items-center gap-1.5 transition-all active:scale-95"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Create Task</span>
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                      {['PENDING', 'WORKING', 'COMPLETED']
                        .filter(c => taskColumnFilter === 'ALL' || taskColumnFilter === c)
                        .map((col) => {
                          const colTasks = filteredTasks.filter(t => t.column === col);
                          const isDropTarget = dragOverCol === col;
                          const colTheme = col === 'PENDING'
                            ? { dot: 'bg-amber-400', topBar: 'from-amber-400/70 via-amber-500/30 to-transparent', badge: 'bg-amber-500/15 text-amber-400 border-amber-500/25', accent: 'bg-amber-400/80' }
                            : col === 'WORKING'
                              ? { dot: 'bg-indigo-400', topBar: 'from-indigo-400/80 via-violet-500/30 to-transparent', badge: 'bg-indigo-500/15 text-indigo-400 border-indigo-500/25', accent: 'bg-indigo-400/80' }
                              : { dot: 'bg-emerald-400', topBar: 'from-emerald-400/80 via-teal-500/30 to-transparent', badge: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/25', accent: 'bg-emerald-400/80' };

                          return (
                            <div
                              key={col}
                              data-task-col={col}
                              onDragOver={(e) => {
                                e.preventDefault();
                                e.dataTransfer.dropEffect = 'move';
                                if (dragOverCol !== col) setDragOverCol(col);
                              }}
                              onDragLeave={(e) => {
                                if (!e.currentTarget.contains(e.relatedTarget)) {
                                  setDragOverCol((prev) => (prev === col ? null : prev));
                                }
                              }}
                              onDrop={(e) => {
                                e.preventDefault();
                                const rawId = e.dataTransfer.getData('text/plain') || draggedTaskId;
                                const taskObj = tasks.find((tk) => String(tk.id) === String(rawId));
                                if (taskObj && taskObj.column !== col && onUpdateTaskColumn) {
                                  onUpdateTaskColumn(taskObj.id, col);
                                }
                                setDraggedTaskId(null);
                                setDragOverCol(null);
                              }}
                              className={`relative p-4 sm:p-5 rounded-3xl border space-y-3 sm:space-y-4 min-h-[120px] lg:min-h-[500px] overflow-hidden transition-all ${isDropTarget
                                ? isDark
                                  ? 'bg-indigo-500/[0.08] border-indigo-400/50 ring-2 ring-indigo-500/40'
                                  : 'bg-indigo-50/70 border-indigo-400/60 ring-2 ring-indigo-500/30'
                                : isDark
                                  ? 'saas-card-dark border-white/[0.07]'
                                  : 'saas-card-light border-black/[0.06]'
                                }`}
                            >
                              <div className={`absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r ${colTheme.topBar}`} />

                              <div className="flex items-center justify-between pb-3 border-b border-zinc-200/60 dark:border-white/[0.06]">
                                <div className="flex items-center gap-2">
                                  <span className={`w-2 h-2 rounded-full ${colTheme.dot}`} />
                                  <span className="text-[11px] font-extrabold tracking-widest text-zinc-500 dark:text-zinc-300 uppercase">{col}</span>
                                </div>
                                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border ${colTheme.badge}`}>
                                  {colTasks.length}
                                </span>
                              </div>

                              <div className="space-y-3 min-h-[64px] lg:min-h-[420px]">
                                {colTasks.length === 0 && (
                                  <div className={`h-16 lg:h-28 rounded-2xl border border-dashed flex flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors ${isDropTarget
                                    ? 'border-indigo-400 text-indigo-400 bg-indigo-500/5'
                                    : isDark
                                      ? 'border-white/10 text-zinc-500 bg-white/[0.01]'
                                      : 'border-zinc-200 text-zinc-400 bg-zinc-50/50'
                                    }`}>
                                    <span>{draggedTaskId ? `Drop task into ${col}` : `No ${col.toLowerCase()} tasks`}</span>
                                  </div>
                                )}
                                {colTasks.map((t) => {
                                  const isTaskOpen = expandedTaskId === t.id;
                                  const plat = String(t.platform || '').toUpperCase();
                                  const platClass = plat.includes('INSTA')
                                    ? 'bg-pink-500/15 text-pink-400 border-pink-500/25'
                                    : plat.includes('LINKED')
                                      ? 'bg-sky-500/15 text-sky-400 border-sky-500/25'
                                      : plat.includes('YOU')
                                        ? 'bg-rose-500/15 text-rose-400 border-rose-500/25'
                                        : 'bg-indigo-500/15 text-indigo-400 border-indigo-500/25';

                                  return (
                                    <div
                                      key={t.id}
                                      draggable
                                      onDragStart={(e) => {
                                        setDraggedTaskId(t.id);
                                        e.dataTransfer.effectAllowed = 'move';
                                        e.dataTransfer.setData('text/plain', String(t.id));
                                      }}
                                      onDragEnd={() => {
                                        setDraggedTaskId(null);
                                        setDragOverCol(null);
                                      }}
                                      onTouchStart={() => {
                                        setDraggedTaskId(t.id);
                                      }}
                                      onTouchMove={(e) => {
                                        const touch = e.touches?.[0];
                                        if (!touch) return;
                                        const el = document.elementFromPoint(touch.clientX, touch.clientY);
                                        const colEl = el?.closest?.('[data-task-col]');
                                        const targetCol = colEl?.getAttribute?.('data-task-col') || null;
                                        if (targetCol !== dragOverCol) setDragOverCol(targetCol);
                                      }}
                                      onTouchEnd={() => {
                                        if (dragOverCol && dragOverCol !== t.column && onUpdateTaskColumn) {
                                          onUpdateTaskColumn(t.id, dragOverCol);
                                        }
                                        setDraggedTaskId(null);
                                        setDragOverCol(null);
                                      }}
                                      className={`group relative rounded-2xl border transition-all duration-200 overflow-hidden cursor-grab active:cursor-grabbing touch-pan-y ${String(draggedTaskId) === String(t.id)
                                        ? 'opacity-50 scale-[0.98] ring-2 ring-indigo-500/50'
                                        : 'hover:-translate-y-0.5 hover:border-indigo-500/40 hover:shadow-lg hover:shadow-black/20'
                                        } ${isDark
                                          ? 'bg-[#12131d]/90 border-white/[0.07] shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]'
                                          : 'bg-white border-zinc-200/80 shadow-sm'
                                        }`}
                                    >
                                      <div className={`absolute left-0 top-3 bottom-3 w-[3px] rounded-r-full ${colTheme.accent}`} />

                                      {/* Compact Task Dropdown Header (div role="button" so HTML5 drag works smoothly) */}
                                      <div
                                        role="button"
                                        tabIndex={0}
                                        onClick={() => setExpandedTaskId(isTaskOpen ? null : t.id)}
                                        onKeyDown={(e) => {
                                          if (e.key === 'Enter' || e.key === ' ') {
                                            e.preventDefault();
                                            setExpandedTaskId(isTaskOpen ? null : t.id);
                                          }
                                        }}
                                        className="w-full p-4 pl-5 flex items-start justify-between gap-3 text-left hover:bg-black/[0.015] dark:hover:bg-white/[0.02] transition-colors select-none"
                                      >
                                        <div className="min-w-0 flex-1 space-y-2">
                                          <h3 className="font-bold text-[13px] leading-snug tracking-tight truncate group-hover:text-indigo-400 transition-colors">
                                            {t.title}
                                          </h3>
                                          <div className="flex items-center flex-wrap gap-2">
                                            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-zinc-400">
                                              <span className="w-4 h-4 rounded-full bg-indigo-500/20 text-indigo-400 text-[9px] font-extrabold flex items-center justify-center">
                                                {String(t.assignee || '?').charAt(0).toUpperCase()}
                                              </span>
                                              <span className="uppercase">{t.assignee}</span>
                                            </span>
                                            <span className="text-[10px] font-mono text-zinc-400 bg-zinc-200/70 dark:bg-white/[0.06] px-1.5 py-0.5 rounded-md">
                                              {t.code}
                                            </span>
                                            {t.scheduledDate && (
                                              <span className="text-[10px] font-mono text-zinc-500">
                                                • {t.scheduledDate}
                                              </span>
                                            )}
                                          </div>
                                        </div>
                                        <div className="flex flex-col items-end gap-2 shrink-0">
                                          <div className="flex items-center gap-1.5">
                                            <span className={`px-2 py-0.5 rounded-full text-[9px] font-extrabold border ${platClass}`}>
                                              {t.platform}
                                            </span>
                                            {isTaskOpen ? (
                                              <ChevronUp className="w-3.5 h-3.5 text-zinc-400" />
                                            ) : (
                                              <ChevronDown className="w-3.5 h-3.5 text-zinc-400" />
                                            )}
                                          </div>
                                          {t.chats && t.chats.length > 0 && (
                                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-purple-400">
                                              <MessageSquare className="w-2.5 h-2.5" />
                                              {t.chats.length}
                                            </span>
                                          )}
                                        </div>
                                      </div>

                                      {/* Expanded Task Dropdown Details */}
                                      {isTaskOpen && (
                                        <div className="px-4 pb-4 pt-2 border-t border-zinc-200/50 dark:border-white/5 space-y-3">
                                          <div className="p-3 rounded-xl bg-white dark:bg-zinc-900 text-[11px] space-y-1 text-zinc-400">
                                            <div className="flex items-center gap-3">
                                              {t.rawAssetUrl && (
                                                <a href={t.rawAssetUrl} target="_blank" rel="noreferrer" className="text-blue-500 hover:underline flex items-center gap-1 font-semibold">
                                                  <span>RAW ASSET</span>
                                                  <ExternalLink className="w-2.5 h-2.5" />
                                                </a>
                                              )}
                                              {t.finalOutputUrl && (
                                                <a href={t.finalOutputUrl} target="_blank" rel="noreferrer" className="text-purple-500 hover:underline flex items-center gap-1 font-semibold">
                                                  <span>FINAL OUTPUT</span>
                                                  <ExternalLink className="w-2.5 h-2.5" />
                                                </a>
                                              )}
                                            </div>
                                            <div>SCHEDULED: <strong>{t.scheduledDate}</strong> at <strong>{t.scheduledTime}</strong></div>
                                            {t.adminNotes && (
                                              <div className="italic text-zinc-500 border-l border-indigo-500 pl-2 mt-1 text-[10px]">
                                                "{t.adminNotes}"
                                              </div>
                                            )}
                                          </div>

                                          <div className="flex items-center justify-between pt-1">
                                            <button
                                              onClick={() => onOpenChat(t)}
                                              className="flex items-center gap-1 text-[11px] font-bold text-purple-600 dark:text-purple-400"
                                            >
                                              <MessageSquare className="w-3.5 h-3.5" />
                                              <span>CHAT ({t.chats ? t.chats.length : 0})</span>
                                            </button>

                                            <div className="flex items-center gap-1.5">
                                              <button
                                                onClick={() => onOpenTaskModal(t)}
                                                className="p-1 text-zinc-400 hover:text-zinc-600 dark:hover:text-white"
                                                title="Edit Task"
                                              >
                                                <Edit3 className="w-3.5 h-3.5" />
                                              </button>
                                              {onDeleteTask && (
                                                <button
                                                  onClick={() => onDeleteTask(t.id)}
                                                  className="p-1 text-zinc-400 hover:text-rose-500"
                                                  title="Delete task"
                                                >
                                                  <Trash2 className="w-3.5 h-3.5" />
                                                </button>
                                              )}
                                              {col === 'PENDING' && (
                                                <button
                                                  onClick={() => onUpdateTaskColumn(t.id, 'WORKING')}
                                                  className="px-3 py-1 rounded-full text-[10px] font-bold bg-blue-600 text-white"
                                                >
                                                  START
                                                </button>
                                              )}
                                              {col !== 'COMPLETED' && (
                                                <button
                                                  onClick={() => onUpdateTaskColumn(t.id, 'COMPLETED')}
                                                  className="px-3 py-1 rounded-full text-[10px] font-bold bg-emerald-600 text-white"
                                                >
                                                  DONE
                                                </button>
                                              )}
                                            </div>
                                          </div>
                                        </div>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })}
                    </div>
                  </div>
                )}

                {/* =================================================== */}
                {/* VIEW 4: POST TRACKER                                */}
                {/* =================================================== */}
                {activeTab === 'Post Tracker' && (
                  <div className="space-y-6 animate-in fade-in-50 duration-300">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <h1 className="text-3xl font-extrabold tracking-tight">Post Tracker</h1>
                        <p className="text-xs text-zinc-400 mt-1">Calendar schedule grouped by broadcast dates</p>
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <SlidingTabs
                          isDark={isDark}
                          activeId={postViewMode}
                          onChange={setPostViewMode}
                          pillClassName={postViewMode === 'SHEET' ? 'bg-emerald-600' : (isDark ? 'bg-white' : 'bg-zinc-900')}
                          tabs={[
                            {
                              id: 'CARDS',
                              label: 'Cards',
                              icon: LayoutGrid,
                              activeTextClass: isDark ? 'text-zinc-950' : 'text-white'
                            },
                            {
                              id: 'SHEET',
                              label: 'Sheet View',
                              icon: Table2,
                              activeTextClass: 'text-white'
                            }
                          ]}
                        />

                        <div className={`flex items-center p-1 rounded-full border overflow-x-auto no-scrollbar max-w-full ${isDark ? 'bg-[#181924] border-white/5' : 'bg-white border-zinc-200'
                          }`}>
                          {brandsList.map(b => (
                            <button
                              key={b}
                              onClick={() => setBrandFilter(b)}
                              className={`px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap ${brandFilter === b ? (isDark ? 'bg-white text-zinc-950 font-bold' : 'bg-zinc-900 text-white font-bold') : 'text-zinc-400'
                                }`}
                            >
                              {b}
                            </button>
                          ))}
                        </div>

                        <button
                          onClick={onOpenPostModal}
                          className="px-4 py-2 rounded-full text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-md flex items-center gap-1.5"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Track Post</span>
                        </button>
                      </div>
                    </div>

                    {postViewMode === 'SHEET' ? (
                      <div className="space-y-3">
                        {/* Active Sheet */}
                        <div key={activePostSheet} className="motion-sheet-swap">
                          {activePostSheet === 'POST_TRACKER' ? (
                            <PostTrackerSheetView
                              posts={filteredPosts}
                              contentMaster={contentMaster}
                              postSheetColumns={postSheetColumns}
                              canManage={effectiveHasPerm('manage_posts')}
                              isDark={isDark}
                              brandFilter={brandFilter}
                              onAddPost={onAddPost}
                              onUpdatePost={onUpdatePost}
                              onDeletePost={onDeletePost}
                              onAddColumn={onAddPostSheetColumn}
                              onDeleteColumn={onDeletePostSheetColumn}
                            />
                          ) : (
                            <ContentMasterSheetView
                              contentMaster={contentMaster}
                              canManage={effectiveHasPerm('manage_posts')}
                              isAdmin={currentUser?.role === 'ADMIN'}
                              isDark={isDark}
                              brandFilter={brandFilter}
                              onAddContent={onAddContentMaster}
                              onUpdateContent={onUpdateContentMaster}
                              onDeleteContent={onDeleteContentMaster}
                              onScheduleFromContent={async (cm) => {
                                if (!onAddPost) return;
                                await onAddPost({
                                  id: `p-${Date.now()}`,
                                  date: cm.creationDate || '',
                                  dayLabel: '',
                                  badge: '',
                                  company: cm.brand || '',
                                  contentId: cm.contentId || '',
                                  title: cm.topic || `${cm.contentFor || 'POST'} for ${cm.brand || 'Brand'}`,
                                  time: '11:00 AM',
                                  type: cm.contentFor || cm.contentType || 'STATIC POST',
                                  assignedTo: cm.editorName || cm.creatorName || currentUser?.name || '',
                                  status: 'SCHEDULED',
                                  liveLink: cm.editedLink || cm.rawLink || '',
                                  postedLink: '',
                                  clientRemarks: '',
                                  extraCols: {}
                                });
                                setActivePostSheet('POST_TRACKER');
                              }}
                            />
                          )}
                        </div>

                        {/* Excel-style Bottom Workbook Sheet Tabs (Sliding Shared Pill) */}
                        <SlidingTabs
                          isDark={isDark}
                          activeId={activePostSheet}
                          onChange={setActivePostSheet}
                          containerClassName="rounded-2xl"
                          pillClassName={activePostSheet === 'CONTENT_MASTER' ? 'bg-indigo-600' : 'bg-emerald-600'}
                          tabs={[
                            { id: 'POST_TRACKER', label: 'Post Tracker', icon: Table2, badge: posts.length, activeTextClass: 'text-white' },
                            { id: 'CONTENT_MASTER', label: 'Content Master', icon: BookOpen, badge: contentMaster.length, activeTextClass: 'text-white' }
                          ]}
                        />
                      </div>
                    ) : (
                      <div className="space-y-4">
                        {filteredPosts.length === 0 ? (
                          <div className={`p-10 rounded-3xl border text-center text-xs text-zinc-400 ${
                            isDark ? 'bg-[#181924] border-white/5' : 'bg-white border-black/5'
                          }`}>
                            No posts found matching your filters.
                          </div>
                        ) : (
                          filteredPosts.map((p) => (
                            <div
                              key={p.id}
                              className={`p-4 rounded-2xl border flex flex-wrap items-center justify-between gap-3 ${
                                isDark ? 'bg-[#181924] border-white/5' : 'bg-white border-black/5'
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-400">
                                    {p.company}
                                  </span>
                                  <span className="text-[10px] font-mono text-zinc-400">{p.contentId}</span>
                                </div>
                                <div className="text-sm font-extrabold mt-1 truncate">{p.title}</div>
                                <div className="text-[11px] text-zinc-400 mt-0.5">
                                  {p.date} • {p.time} • {p.assignedTo}
                                </div>
                              </div>
                              <div className="flex items-center gap-2">
                                <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                                  String(p.status || '').toUpperCase() === 'POSTED'
                                    ? 'bg-emerald-500/15 text-emerald-400'
                                    : 'bg-sky-500/15 text-sky-400'
                                }`}>
                                  {p.status}
                                </span>
                                {p.liveLink && (
                                  <a
                                    href={p.liveLink}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-indigo-600 text-white"
                                  >
                                    Link
                                  </a>
                                )}
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                )}

                        {/* =================================================== */}
                        {/* VIEW 5: TIME OFF                                    */}
                        {/* =================================================== */}
                        {activeTab === 'Time Off' && (
                          <div className="space-y-6">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <div>
                                <h1 className="text-3xl font-extrabold tracking-tight">Time Off Requests</h1>
                                <p className="text-xs text-zinc-400 mt-1">
                                  {effectiveHasPerm('approve_timeoff') || currentUser?.role === 'ADMIN'
                                    ? 'Review team leaves, approvals, and status tracking'
                                    : 'Apply for leave and track your approval status live'}
                                </p>
                              </div>

                              <button
                                onClick={() => {
                                  if (!showLeaveForm && currentUser?.name) {
                                    setLeaveForm((prev) => ({ ...prev, user: currentUser.name.toUpperCase() }));
                                  }
                                  setShowLeaveForm(prev => !prev);
                                }}
                                className="px-4 py-2 rounded-full text-xs font-bold bg-purple-600 text-white shadow-md flex items-center gap-1.5"
                              >
                                <Plus className="w-3.5 h-3.5" />
                                <span>{showLeaveForm ? 'Close Form' : 'Request Leave'}</span>
                              </button>
                            </div>

                    {/* Leave Request Submission Form */}
                    {showLeaveForm && (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (!leaveForm.from || !leaveForm.to || !leaveForm.reason) {
                            alert('Please complete all leave fields.');
                            return;
                          }
                          if (onAddLeaveRequest) {
                            onAddLeaveRequest({
                              id: Date.now(),
                              user: leaveForm.user,
                              from: leaveForm.from,
                              to: leaveForm.to,
                              days: Number(leaveForm.days) || 1,
                              reason: leaveForm.reason,
                              status: 'PENDING'
                            });
                          }
                          setShowLeaveForm(false);
                          setLeaveForm({ user: (currentUser?.name || 'MEMBER').toUpperCase(), from: '', to: '', days: 1, reason: '' });
                        }}
                        className={`p-6 rounded-3xl border shadow-xl space-y-4 animate-in fade-in-50 ${isDark ? 'bg-[#181924] border-white/5' : 'bg-white border-black/5'
                          }`}
                      >
                        <h3 className="font-extrabold text-sm">Submit New Leave Request</h3>
                        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                          <div>
                            <label className="text-[10px] font-bold text-zinc-400 block mb-1 uppercase">Member</label>
                            {currentUser?.role === 'ADMIN' || effectiveHasPerm('approve_timeoff') ? (
                              <select
                                value={leaveForm.user}
                                onChange={(e) => setLeaveForm({ ...leaveForm, user: e.target.value })}
                                className="w-full px-3 py-2 rounded-xl text-xs bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-white/5"
                              >
                                {members.map(m => (
                                  <option key={m.id} value={m.name.toUpperCase()}>{m.name.toUpperCase()}</option>
                                ))}
                              </select>
                            ) : (
                              <input
                                type="text"
                                readOnly
                                value={(currentUser?.name || leaveForm.user).toUpperCase()}
                                className="w-full px-3 py-2 rounded-xl text-xs font-bold bg-zinc-100 dark:bg-zinc-800/70 border border-zinc-200 dark:border-white/5 opacity-80"
                              />
                            )}
                          </div>
                          <div>
                            <label className="text-[10px] font-bold text-zinc-400 block mb-1 uppercase">From Date</label>
                            <input
                              type="date"
                              value={leaveForm.from}
                              onChange={(e) => setLeaveForm({ ...leaveForm, from: e.target.value })}
                              className="w-full px-3 py-2 rounded-xl text-xs bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-white/5"
                              required
                            />
                          </div>
                          <div>
                            <label className="text-[10px] font-bold text-zinc-400 block mb-1 uppercase">To Date</label>
                            <input
                              type="date"
                              value={leaveForm.to}
                              onChange={(e) => setLeaveForm({ ...leaveForm, to: e.target.value })}
                              className="w-full px-3 py-2 rounded-xl text-xs bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-white/5"
                              required
                            />
                          </div>
                          <div>
                            <label className="text-[10px] font-bold text-zinc-400 block mb-1 uppercase">Total Days</label>
                            <input
                              type="number"
                              min="1"
                              value={leaveForm.days}
                              onChange={(e) => setLeaveForm({ ...leaveForm, days: e.target.value })}
                              className="w-full px-3 py-2 rounded-xl text-xs bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-white/5"
                              required
                            />
                          </div>
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-zinc-400 block mb-1 uppercase">Reason</label>
                          <input
                            type="text"
                            placeholder="E.g., Medical appointment, Family obligation..."
                            value={leaveForm.reason}
                            onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl text-xs bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-white/5"
                            required
                          />
                        </div>
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setShowLeaveForm(false)}
                            className="px-4 py-1.5 rounded-full text-xs font-bold bg-zinc-100 dark:bg-zinc-800"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            className="px-4 py-1.5 rounded-full text-xs font-bold bg-purple-600 text-white"
                          >
                            Submit Request
                          </button>
                        </div>
                      </form>
                    )}

                    <div className="space-y-4">
                      {timeOffList.length === 0 && (
                        <div className={`p-10 rounded-3xl border text-center text-xs text-zinc-400 ${
                          isDark ? 'bg-[#181924] border-white/5' : 'bg-white border-black/5'
                        }`}>
                          No leave requests yet. Click <strong>+ Request Leave</strong> above to submit one.
                        </div>
                      )}
                      {timeOffList.map((item) => {
                        const canApprove = effectiveHasPerm('approve_timeoff') || currentUser?.role === 'ADMIN';
                        return (
                        <div
                          key={item.id}
                          className={`p-6 rounded-3xl border shadow-xl space-y-4 ${isDark ? 'bg-[#181924] border-white/5' : 'bg-white border-black/5'
                            }`}
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-2xl bg-purple-100 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 flex items-center justify-center font-bold">
                                <Calendar className="w-5 h-5" />
                              </div>
                              <div>
                                <h3 className="font-extrabold text-base">{item.user}</h3>
                                <p className="text-xs text-zinc-400">{item.from} – {item.to} • {item.days} Days</p>
                              </div>
                            </div>

                            <span className={`px-3 py-1 rounded-full text-xs font-bold ${
                              item.status === 'APPROVED' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300' : item.status === 'PENDING' ? 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300' : 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                            }`}>
                              {item.status}
                            </span>
                          </div>

                          <div className="p-4 rounded-2xl bg-zinc-50 dark:bg-zinc-900 text-xs italic text-zinc-600 dark:text-zinc-300">
                            "{item.reason}"
                          </div>

                                                    {canApprove ? (
                                                      <div className="flex flex-wrap items-center gap-3 pt-2">
                                                        <button
                                                          onClick={() => onUpdateTimeOffStatus(item.id, 'APPROVED')}
                                                          className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all ${item.status === 'APPROVED' ? 'bg-emerald-600 text-white' : 'border border-emerald-500/40 text-emerald-600'
                                                            }`}
                                                        >
                                                          APPROVE
                                                        </button>
                                                        <button
                                                          onClick={() => onUpdateTimeOffStatus(item.id, 'PENDING')}
                                                          className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all ${item.status === 'PENDING' ? 'bg-amber-500 text-white' : 'border border-amber-500/40 text-amber-500'
                                                            }`}
                                                        >
                                                          SET PENDING
                                                        </button>
                                                        <button
                                                          onClick={() => onUpdateTimeOffStatus(item.id, 'REJECTED')}
                                                          className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all ${item.status === 'REJECTED' ? 'bg-rose-600 text-white' : 'border border-rose-500/40 text-rose-500'
                                                            }`}
                                                        >
                                                          ✕ REJECTED
                                                        </button>
                                                      </div>
                                                    ) : (
                                                      <div className="pt-2 text-[11px] font-semibold text-zinc-400">
                                                        {item.status === 'APPROVED'
                                                          ? `✓ Approved${item.reviewedBy ? ` by ${item.reviewedBy}` : ''}`
                                                          : item.status === 'REJECTED'
                                                            ? `✕ Rejected${item.reviewedBy ? ` by ${item.reviewedBy}` : ''}`
                                                            : '⏳ Waiting for Admin review'}
                                                      </div>
                                                    )}
                                                  </div>
                                                  );
              })}
                                                </div>
          </div>
        )}

                                            {/* =================================================== */}
                                            {/* VIEW 7: BRANDS                                      */}
                                            {/* =================================================== */}
                                            {activeTab === 'Brands' && (
                                              <BrandSyncView
                                                clients={scopedClients}
                                                tasks={scopedTasks}
                                                posts={deptScope.hasRole('SOCIAL MEDIA') ? posts : []}
                                                reels={deptScope.hasRole('SOCIAL MEDIA') ? reels : []}
                                                adCampaigns={deptScope.hasRole('MARKETING') ? adCampaigns : []}
                                                calendarEvents={calendarEvents}
                                                isDark={isDark}
                                                searchQuery={searchQuery}
                                                onOpenClientModal={onOpenClientModal}
                                                onDeleteClient={onDeleteClient}
                                                onIncreaseClientProgress={handleIncreaseClientProgress}
                                                onMarkClientDelivered={handleMarkClientDelivered}
                                                onUpdateClientEstDate={handleUpdateClientEstDate}
                                                onOpenTaskModal={onOpenTaskModal}
                                                onOpenPostModal={onOpenPostModal}
                                                onNavigateTab={navigateToTab}
                                              />
                                            )}

                                            {/* =================================================== */}
                                            {/* VIEW 8: ATTENDANCE HQ                               */}
                                            {/* =================================================== */}
                                            {activeTab === 'Attendance' && (
                                              <div className="space-y-6 animate-in fade-in-50 duration-300">
                                                <AttendanceMonSatView
                                                  attendance={attendance}
                                                  attendanceLogs={attendanceLogs}
                                                  timeOffList={timeOffList}
                                                  isDark={isDark}
                                                  searchQuery={searchQuery}
                                                  canManageAttendance={effectiveHasPerm('manage_attendance') || currentUser?.role === 'ADMIN'}
                                                  currentUserName={currentUser?.name || ''}
                                                  onMarkDailyAttendance={onMarkDailyAttendance}
                                                />

                                                {/* Employee / Intern Leave Request Submission & Status */}
                                                <div className={`p-6 rounded-3xl border shadow-xl space-y-5 ${isDark ? 'bg-[#181924] border-white/5' : 'bg-white border-black/5'
                                                  }`}>
                                                  <div className="flex flex-wrap items-center justify-between gap-3">
                                                    <div>
                                                      <h2 className="text-lg font-extrabold tracking-tight">Request Leave</h2>
                                                      <p className="text-xs text-zinc-400 mt-0.5">
                                                        Submit a time-off request for Admin approval and track your request status
                                                      </p>
                                                    </div>
                                                    <button
                                                      onClick={() => {
                                                        setLeaveForm((prev) => ({
                                                          ...prev,
                                                          user: (currentUser?.name || prev.user || 'MEMBER').toUpperCase()
                                                        }));
                                                        setShowLeaveForm((prev) => !prev);
                                                      }}
                                                      className="px-4 py-2 rounded-full text-xs font-bold bg-purple-600 hover:bg-purple-700 text-white shadow-md flex items-center gap-1.5"
                                                    >
                                                      <Plus className="w-3.5 h-3.5" />
                                                      <span>{showLeaveForm ? 'Close Form' : 'Request Leave'}</span>
                                                    </button>
                                                  </div>

                                                  {showLeaveForm && (
                                                    <form
                                                      onSubmit={(e) => {
                                                        e.preventDefault();
                                                        if (!leaveForm.from || !leaveForm.to || !leaveForm.reason) {
                                                          alert('Please complete all leave fields.');
                                                          return;
                                                        }
                                                        const requesterName = (
                                                          currentUser?.role === 'ADMIN' || effectiveHasPerm('approve_timeoff')
                                                            ? leaveForm.user
                                                            : (currentUser?.name || leaveForm.user)
                                                        ).toUpperCase();
                                                        if (onAddLeaveRequest) {
                                                          onAddLeaveRequest({
                                                            id: Date.now(),
                                                            user: requesterName,
                                                            from: leaveForm.from,
                                                            to: leaveForm.to,
                                                            days: Number(leaveForm.days) || 1,
                                                            reason: leaveForm.reason,
                                                            status: 'PENDING'
                                                          });
                                                        }
                                                        setShowLeaveForm(false);
                                                        setLeaveForm({ user: (currentUser?.name || 'MEMBER').toUpperCase(), from: '', to: '', days: 1, reason: '' });
                                                      }}
                                                      className={`p-5 rounded-2xl border space-y-4 ${isDark ? 'bg-[#12131b] border-white/5' : 'bg-zinc-50 border-zinc-200'
                                                        }`}
                                                    >
                                                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                                                        <div>
                                                          <label className="text-[10px] font-bold text-zinc-400 block mb-1 uppercase">Member</label>
                                                          {currentUser?.role === 'ADMIN' || effectiveHasPerm('approve_timeoff') ? (
                                                            <select
                                                              value={leaveForm.user}
                                                              onChange={(e) => setLeaveForm({ ...leaveForm, user: e.target.value })}
                                                              className="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-white/5"
                                                            >
                                                              {members.map(m => (
                                                                <option key={m.id} value={m.name.toUpperCase()}>{m.name.toUpperCase()}</option>
                                                              ))}
                                                            </select>
                                                          ) : (
                                                            <input
                                                              type="text"
                                                              readOnly
                                                              value={(currentUser?.name || '').toUpperCase()}
                                                              className="w-full px-3 py-2 rounded-xl text-xs bg-zinc-100 dark:bg-zinc-800/70 border border-zinc-200 dark:border-white/5 text-zinc-500 font-bold"
                                                            />
                                                          )}
                                                        </div>
                                                        <div>
                                                          <label className="text-[10px] font-bold text-zinc-400 block mb-1 uppercase">From Date</label>
                                                          <input
                                                            type="date"
                                                            value={leaveForm.from}
                                                            onChange={(e) => setLeaveForm({ ...leaveForm, from: e.target.value })}
                                                            className="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-white/5"
                                                            required
                                                          />
                                                        </div>
                                                        <div>
                                                          <label className="text-[10px] font-bold text-zinc-400 block mb-1 uppercase">To Date</label>
                                                          <input
                                                            type="date"
                                                            value={leaveForm.to}
                                                            onChange={(e) => setLeaveForm({ ...leaveForm, to: e.target.value })}
                                                            className="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-white/5"
                                                            required
                                                          />
                                                        </div>
                                                        <div>
                                                          <label className="text-[10px] font-bold text-zinc-400 block mb-1 uppercase">Total Days</label>
                                                          <input
                                                            type="number"
                                                            min="1"
                                                            value={leaveForm.days}
                                                            onChange={(e) => setLeaveForm({ ...leaveForm, days: e.target.value })}
                                                            className="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-white/5"
                                                            required
                                                          />
                                                        </div>
                                                      </div>
                                                      <div>
                                                        <label className="text-[10px] font-bold text-zinc-400 block mb-1 uppercase">Reason</label>
                                                        <input
                                                          type="text"
                                                          placeholder="E.g., Medical appointment, Family obligation..."
                                                          value={leaveForm.reason}
                                                          onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })}
                                                          className="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-white/5"
                                                          required
                                                        />
                                                      </div>
                                                      <div className="flex justify-end gap-2">
                                                        <button
                                                          type="button"
                                                          onClick={() => setShowLeaveForm(false)}
                                                          className="px-4 py-1.5 rounded-full text-xs font-bold bg-zinc-200 dark:bg-zinc-800"
                                                        >
                                                          Cancel
                                                        </button>
                                                        <button
                                                          type="submit"
                                                          className="px-4 py-1.5 rounded-full text-xs font-bold bg-purple-600 text-white"
                                                        >
                                                          Submit Request
                                                        </button>
                                                      </div>
                                                    </form>
                                                  )}

                                                  {(() => {
                                                    const myRequests = (effectiveHasPerm('approve_timeoff') || currentUser?.role === 'ADMIN')
                                                      ? timeOffList
                                                      : timeOffList.filter(
                                                        (item) => String(item.user || '').toUpperCase() === String(currentUser?.name || '').toUpperCase()
                                                      );
                                                    if (myRequests.length === 0) {
                                                      return (
                                                        <p className="text-xs text-zinc-400">No leave requests submitted yet.</p>
                                                      );
                                                    }
                                                    return (
                                                      <div className="space-y-2.5">
                                                        {myRequests.map((item) => (
                                                          <div
                                                            key={item.id}
                                                            className={`p-4 rounded-2xl border flex flex-wrap items-center justify-between gap-3 ${isDark ? 'bg-[#12131b] border-white/5' : 'bg-zinc-50 border-zinc-200/70'
                                                              }`}
                                                          >
                                                            <div>
                                                              <div className="text-xs font-extrabold">
                                                                {item.user} • <span className="font-mono text-zinc-400">{item.from} – {item.to} ({item.days}d)</span>
                                                              </div>
                                                              <div className="text-[11px] text-zinc-400 italic mt-0.5">"{item.reason}"</div>
                                                            </div>
                                                            <span className={`px-3 py-1 rounded-full text-[10px] font-bold ${item.status === 'APPROVED'
                                                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                                                              : item.status === 'PENDING'
                                                                ? 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                                                                : 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                                                              }`}>
                                                              {item.status}
                                                            </span>
                                                          </div>
                                                        ))}
                                                      </div>
                                                    );
                                                  })()}
                                                </div>
                                              </div>
                                            )}
                                            {/* =================================================== */}
                                            {/* VIEW: CALENDAR & EVENTS                             */}
                                            {/* =================================================== */}
                                            {(activeTab === 'Calendar' || activeTab === 'Events') && (
                                              <CalendarEventsView
                                                mode={activeTab === 'Events' ? 'events' : 'calendar'}
                                                theme="fluenta"
                                                isDark={isDark}
                                                searchQuery={searchQuery}
                                                calendarEvents={calendarEvents}
                                                tasks={scopedTasks}
                                                posts={deptScope.hasRole('SOCIAL MEDIA') ? posts : []}
                                                timeOffList={timeOffList}
                                                clients={scopedClients}
                                                adCampaigns={deptScope.hasRole('MARKETING') ? adCampaigns : []}
                                                onOpenEventModal={onOpenEventModal}
                                                onDeleteEvent={onDeleteEvent}
                                                onUpdateEventStatus={onUpdateEventStatus}
                                                onOpenTaskModal={onOpenTaskModal}
                                                onOpenCampaignModal={onOpenCampaignModal}
                                              />
                                            )}

                                            {/* =================================================== */}
                                            {/* VIEW: CAMPAIGNS / ADS                               */}
                                            {/* =================================================== */}
                                            {activeTab === 'Campaigns / Ads' && (
                                              <CampaignsAdsView
                                                adCampaigns={adCampaigns}
                                                adDailyLogs={adDailyLogs}
                                                adFunnelRows={adFunnelRows}
                                                appAcquisitionLogs={appAcquisitionLogs}
                                                tasks={tasks}
                                                posts={posts}
                                                reels={reels}
                                                clients={clientUnits}
                                                calendarEvents={calendarEvents}
                                                initialSelectedView={pendingCampaignView}
                                                onClearInitialView={() => setPendingCampaignView(null)}
                                                onNavigateTab={navigateToTab}
                                                isDark={isDark}
                                                searchQuery={searchQuery}
                                                onOpenCampaignModal={onOpenCampaignModal}
                                                onSaveCampaign={onSaveCampaign}
                                                onInlineUpdateCampaign={onInlineUpdateCampaign}
                                                onDeleteCampaign={onDeleteCampaign}
                                                onAddDailyLog={onAddDailyLog}
                                                onUpdateDailyLog={onUpdateDailyLog}
                                                onDeleteDailyLog={onDeleteDailyLog}
                                                onUpdateFunnelRow={onUpdateFunnelRow}
                                                onAddAcquisitionRow={onAddAcquisitionRow}
                                                onUpdateAcquisitionRow={onUpdateAcquisitionRow}
                                                onDeleteAcquisitionRow={onDeleteAcquisitionRow}
                                              />
                                            )}

                                            {/* =================================================== */}
                                            {/* VIEW: TECH DEVELOPMENT TRACKER                      */}
                                            {/* =================================================== */}
                                            {activeTab === 'Dev Tracker' && (effectiveHasPerm('view_dev_tracker') || currentUser?.role === 'ADMIN') && (
                                              <DevTrackerView
                                                devProjects={devProjects}
                                                clients={clients}
                                                members={members}
                                                canManage={effectiveHasPerm('manage_dev_tracker') || currentUser?.role === 'ADMIN'}
                                                isDark={isDark}
                                                searchQuery={searchQuery}
                                                onCreateProject={onCreateDevProject}
                                                onUpdateProject={onUpdateDevProject}
                                                onAddUpdate={onAddDevProjectUpdate}
                                                onDeleteProject={onDeleteDevProject}
                                              />
                                            )}

                                            {/* =================================================== */}
                                            {/* VIEW: SALARY & PAYROLL (ADMIN ONLY)                 */}
                                            {/* =================================================== */}
                                            {activeTab === 'Salary' && currentUser?.role === 'ADMIN' && (
                                              <SalaryManagementView
                                                salaries={salaries}
                                                isDark={isDark}
                                                searchQuery={searchQuery}
                                                onUpsertSalary={onUpsertSalary}
                                              />
                                            )}

                                            {/* =================================================== */}
                                            {/* VIEW: PERSONAL NOTEPAD (PRIVATE PER USER)           */}
                                            {/* =================================================== */}
                                            {activeTab === 'Chat' && (
                                              <TeamChatView
                                                isDark={isDark}
                                                currentUser={currentUser}
                                                members={members}
                                              />
                                            )}

                                            {activeTab === 'Notepad' && (
                                              <NotepadView
                                                isDark={isDark}
                                                currentUser={currentUser}
                                                members={members}
                                              />
                                            )}

                                            {/* =================================================== */}
                                            {/* VIEW: VIDEO MEETINGS (JITSI / 8x8.VC)              */}
                                            {/* =================================================== */}
                                            {activeTab === 'Meetings' && (
                                              <MeetingsView
                                                meetings={meetings}
                                                members={members}
                                                adminUsers={adminUsers}
                                                currentUser={currentUser}
                                                isDark={isDark}
                                                onCreateMeeting={onCreateMeeting}
                                                onJoinMeeting={onJoinMeeting}
                                                onEndMeeting={onEndMeeting}
                                                onDeleteMeeting={onDeleteMeeting}
                                              />
                                            )}

                                            {/* =================================================== */}
                                            {/* VIEW: ACCESS CONTROL & GOOGLE ALLOWLIST (ADMIN)     */}
                                            {/* =================================================== */}
                                            {activeTab === 'Access Control' && currentUser?.role === 'ADMIN' && (
                                              <AccessControlView
                                                adminUsers={adminUsers}
                                                auditLogs={auditLogs}
                                                currentUser={currentUser}
                                                isDark={isDark}
                                                googleClientId={googleClientId}
                                                searchQuery={searchQuery}
                                                onNavigateTab={navigateToTab}
                                                onCreateAdminUser={onCreateAdminUser}
                                                onUpdateUserAccess={onUpdateUserAccess}
                                                onDeleteAdminUser={onDeleteAdminUser}
                                              />
                                            )}

                                            {/* =================================================== */}
                                            {/* VIEW 9: COMPANY AUDIT LOG (LIVE MONITORING)         */}
                                            {/* =================================================== */}
                                            {activeTab === 'Audit Log' && (
                                              <div className="space-y-6 animate-in fade-in-50 duration-300">
                                                <div className="flex flex-wrap items-center justify-between gap-4">
                                                  <div>
                                                    <h1 className="text-3xl font-extrabold tracking-tight">Company Audit Log</h1>
                                                    <p className="text-xs text-zinc-400 mt-1">Real-time activity trail across all team members, tasks, attendance, and approvals</p>
                                                  </div>

                                                  <div className="flex items-center gap-3">
                                                    <div className={`flex items-center p-1 rounded-full border overflow-x-auto ${isDark ? 'bg-[#1d1c2c] border-white/5' : 'bg-white border-zinc-200'
                                                      }`}>
                                                      {['ALL', 'TASK', 'ATTENDANCE', 'TIMEOFF', 'CLIENT', 'MEMBER', 'AUTH'].map(cat => (
                                                        <button
                                                          key={cat}
                                                          onClick={() => { setAuditFilter(cat); setAuditPage(1); }}
                                                          className={`px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap ${auditFilter === cat ? (isDark ? 'bg-white text-zinc-950 font-bold' : 'bg-[#19181d] text-white font-bold') : 'text-zinc-400'
                                                            }`}
                                                        >
                                                          {cat}
                                                        </button>
                                                      ))}
                                                    </div>

                                                    {onRefreshData && (
                                                      <button
                                                        onClick={onRefreshData}
                                                        className="px-4 py-2 rounded-full text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-md flex items-center gap-1.5"
                                                      >
                                                        <RotateCw className="w-3.5 h-3.5" />
                                                        <span>Refresh</span>
                                                      </button>
                                                    )}
                                                  </div>
                                                </div>

                                                <div className={`rounded-3xl border shadow-xl overflow-hidden ${isDark ? 'bg-[#1d1c2c] border-white/5' : 'bg-white border-black/5'
                                                  }`}>
                                                  {auditPaged.items.length === 0 && !auditPaged.loading ? (
                                                    <div className="p-10 text-center text-xs text-zinc-400">
                                                      {backendOnline
                                                        ? 'No audit events recorded yet.'
                                                        : 'Connect to the backend server to view live company audit logs.'}
                                                    </div>
                                                  ) : (
                                                    <>
                                                      <div className="overflow-x-auto">
                                                        <table className="w-full text-left text-xs min-w-[700px]">
                                                          <thead>
                                                            <tr className="border-b border-zinc-100 dark:border-white/5 text-[10px] text-zinc-400 font-bold uppercase tracking-wider">
                                                              <th className="py-4 px-6">Actor</th>
                                                              <th className="py-4 px-6">Role</th>
                                                              <th className="py-4 px-6">Action</th>
                                                              <th className="py-4 px-6">Entity</th>
                                                              <th className="py-4 px-6">Details</th>
                                                              <th className="py-4 px-6 text-right">Timestamp</th>
                                                            </tr>
                                                          </thead>
                                                          <tbody className="divide-y divide-zinc-100 dark:divide-white/5 font-medium">
                                                            {auditPaged.items
                                                              .filter(l => !q || l.actor_name?.toLowerCase().includes(q) || l.details?.toLowerCase().includes(q) || l.action?.toLowerCase().includes(q))
                                                              .map((log) => (
                                                                <tr key={log.id} className="hover:bg-zinc-50 dark:hover:bg-white/[0.02] transition-colors">
                                                                  <td className="py-3.5 px-6 font-bold">{log.actor_name}</td>
                                                                  <td className="py-3.5 px-6">
                                                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/10 text-indigo-500">
                                                                      {log.actor_role}
                                                                    </span>
                                                                  </td>
                                                                  <td className="py-3.5 px-6 font-mono text-[11px] text-purple-500 font-bold">{log.action}</td>
                                                                  <td className="py-3.5 px-6 text-zinc-400">{log.entity_type}</td>
                                                                  <td className="py-3.5 px-6 max-w-md truncate">{log.details}</td>
                                                                  <td className="py-3.5 px-6 text-right font-mono text-[11px] text-zinc-400">{log.created_at}</td>
                                                                </tr>
                                                              ))}
                                                          </tbody>
                                                        </table>
                                                      </div>
                                                      <PaginationBar
                                                        page={auditPage}
                                                        totalPages={auditPaged.totalPages}
                                                        total={auditPaged.total}
                                                        limit={auditLimit}
                                                        loading={auditPaged.loading}
                                                        isDark={isDark}
                                                        onPageChange={(p) => setAuditPage(p)}
                                                        onLimitChange={(nextLim) => {
                                                          setAuditLimit(nextLim);
                                                          setAuditPage(1);
                                                        }}
                                                      />
                                                    </>
                                                  )}
                                                </div>
                                              </div>
                                            )}
                                          </Suspense>
                                        </Page>
          </PageTransition>
                                </div>

                                {/* Mobile Bottom Floating App Dock with Spring Indicator */}
                                <nav aria-label="Workspace navigation" className={`workspace-dock md:hidden shrink-0 px-2 py-1.5 pb-[max(0.4rem,env(safe-area-inset-bottom))] rounded-2xl border backdrop-blur-2xl flex items-center justify-around gap-1 shadow-2xl ${isDark
                                  ? 'bg-[#0e1015]/95 border-white/[0.1] text-zinc-400'
                                  : 'bg-white/95 border-black/10 text-zinc-600'
                                  }`}>
                                  {(() => {
                                    const preferredOrder = ['Overview', 'Tasks', 'Chat', 'Calendar'];
                                    const picked = preferredOrder
                                      .map((id) => navItems.find((n) => n.id === id))
                                      .filter(Boolean);
                                    const mobileTabs = picked.length >= 4
                                      ? picked.slice(0, 4)
                                      : [...picked, ...navItems.filter((n) => !picked.includes(n))].slice(0, 4);
                                    return mobileTabs.map((item) => {
                                      const Icon = item.icon;
                                      const isActive = activeTab === item.id;
                                      return (
                                        <motion.button
                                          key={item.id}
                                          aria-current={isActive ? 'page' : undefined}
                                          type="button"
                                          whileTap={{ scale: 0.9 }}
                                          onClick={() => setActiveTab(item.id)}
                                          className={`relative flex-1 py-2 px-1 rounded-xl flex flex-col items-center gap-0.5 text-[10px] font-bold transition-colors focus:outline-none ${isActive
                                            ? isDark
                                              ? 'text-white'
                                              : 'text-indigo-700'
                                            : 'hover:text-zinc-200'
                                            }`}
                                        >
                                          {isActive && (
                                            <motion.span
                                              layoutId="mobile-nav-pill"
                                              transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                                              className={`absolute inset-0 rounded-xl pointer-events-none ${isDark ? 'bg-indigo-600/25 border border-indigo-400/35' : 'bg-indigo-50 border border-indigo-200'
                                                }`}
                                            />
                                          )}
                                          <Icon className="relative z-10 w-4 h-4" />
                                          <span className="relative z-10 truncate max-w-[64px]">{item.id}</span>
                                        </motion.button>
                                      );
                                    });
                                  })()}
                                  <motion.button
                                    type="button"
                                    whileTap={{ scale: 0.9 }}
                                    onClick={() => setMobileNavOpen(true)}
                                    className="flex-1 py-2 px-1 rounded-xl flex flex-col items-center gap-0.5 text-[10px] font-bold hover:text-zinc-200 focus:outline-none"
                                  >
                                    <Menu className="w-4 h-4" />
                                    <span>More</span>
                                  </motion.button>
                                </nav>
                              </div>
    </div>
                        );
}
