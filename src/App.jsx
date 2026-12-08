import React, { useState, useEffect, useCallback } from 'react';
import { useTheme } from './context/ThemeContext';
import ShowcaseShell from './components/ShowcaseShell';
import FluentaApp from './components/fluenta/FluentaApp';
import { api, getToken, setToken } from './api/client';

// Modals
import TrackPostModal from './components/TrackPostModal';
import CreateTaskModal from './components/CreateTaskModal';
import AddMemberModal from './components/AddMemberModal';
import AddReelModal from './components/AddReelModal';
import AddProjectModal from './components/AddProjectModal';
import TaskChatModal from './components/TaskChatModal';
import LoginModal from './components/LoginModal';
import AddEventModal from './components/AddEventModal';
import AddCampaignModal from './components/AddCampaignModal';

// Fallback Initial Data (used only if backend is unreachable, e.g. static preview)
import {
  initialMembers,
  initialTasks,
  initialPosts,
  initialTimeOff,
  initialReels,
  initialClients,
  initialAttendance
} from './data/initialData';
import { initialAdCampaigns } from '../server/seedCampaigns';
import { initialSeemeeFunnel, initialDailyTrackers, initialAppAcquisition } from '../server/seedAdSheets';

export default function App() {
  const { themeMode, setThemeMode, fluentaTheme, toggleFluentaDark } = useTheme();

  const [currentUser, setCurrentUser] = useState(null);
  const [backendOnline, setBackendOnline] = useState(false);
  const [needsLogin, setNeedsLogin] = useState(false);
  const [googleClientId, setGoogleClientId] = useState('');
  const [adminUsers, setAdminUsers] = useState([]);

  const [tasks, setTasks] = useState(initialTasks);
  const [posts, setPosts] = useState(initialPosts);
  const [members, setMembers] = useState(initialMembers);
  const [timeOffList, setTimeOffList] = useState(initialTimeOff);
  const [reels, setReels] = useState(initialReels);
  const [clients, setClients] = useState(initialClients);
  const [attendance, setAttendance] = useState(initialAttendance);
  const [attendanceLogs, setAttendanceLogs] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [adCampaigns, setAdCampaigns] = useState(initialAdCampaigns);
  const [adDailyLogs, setAdDailyLogs] = useState(initialDailyTrackers);
  const [adFunnelRows, setAdFunnelRows] = useState(initialSeemeeFunnel);
  const [appAcquisitionLogs, setAppAcquisitionLogs] = useState(initialAppAcquisition);
  const [calendarEvents, setCalendarEvents] = useState(() => ([
    {
      id: 'ev-local-1',
      title: 'Weekly Operations & Brand Sync Standup',
      note: 'Reviewed active deliverables across Intelexa AI, BoxFox, and Bworth.',
      eventDate: new Date().toISOString().slice(0, 10),
      eventTime: '11:00 AM',
      category: 'MEETING',
      createdBy: 'Admin (Boss)'
    }
  ]));

  // Modals state
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [isPostModalOpen, setIsPostModalOpen] = useState(false);
  const [isMemberModalOpen, setIsMemberModalOpen] = useState(false);
  const [isReelModalOpen, setIsReelModalOpen] = useState(false);
  const [isProjectModalOpen, setIsProjectModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState(null);
  const [isEventModalOpen, setIsEventModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState(null);
  const [eventDefaultDate, setEventDefaultDate] = useState(null);
  const [isCampaignModalOpen, setIsCampaignModalOpen] = useState(false);
  const [editingCampaign, setEditingCampaign] = useState(null);
  const [activeChatTask, setActiveChatTask] = useState(null);

  const loadFromBackend = useCallback(async () => {
    try {
      const data = await api.bootstrap();
      setMembers(data.members);
      setTasks(data.tasks);
      setPosts(data.posts);
      setTimeOffList(data.timeOff);
      setReels(data.reels);
      setClients(data.clients);
      setAttendance(data.attendance);
      if (data.attendanceLogs) setAttendanceLogs(data.attendanceLogs);
      setAuditLogs(data.auditLogs || []);
      if (data.calendarEvents) setCalendarEvents(data.calendarEvents);
      if (data.adCampaigns) setAdCampaigns(data.adCampaigns);
      if (data.adDailyLogs) setAdDailyLogs(data.adDailyLogs);
      if (data.adFunnelRows) setAdFunnelRows(data.adFunnelRows);
      if (data.appAcquisitionLogs) setAppAcquisitionLogs(data.appAcquisitionLogs);
      setBackendOnline(true);

      setActiveChatTask((prev) => {
        if (!prev) return null;
        return data.tasks.find((t) => t.id === prev.id) || prev;
      });

      // Refresh admin user allowlist if current user is ADMIN
      try {
        const me = await api.me();
        setCurrentUser(me.user);
        if (me.user?.role === 'ADMIN') {
          const users = await api.getAdminUsers();
          setAdminUsers(users);
        }
      } catch {
        // ignore if not logged in
      }
    } catch (err) {
      console.warn('Backend sync unavailable, using local fallback:', err.message);
    }
  }, []);

  const connectSse = useCallback((token) => {
    if (!token) return null;
    const es = new EventSource(`/api/events?token=${encodeURIComponent(token)}`);
    es.addEventListener('data_changed', () => {
      loadFromBackend();
    });
    return es;
  }, [loadFromBackend]);

  // Authenticate & bootstrap on mount
  useEffect(() => {
    let eventSource = null;

    async function init() {
      try {
        // Check if backend is reachable
        const health = await fetch('/api/health').then((r) => r.json()).catch(() => null);
        if (!health?.ok) {
          return; // Offline static preview mode
        }
        setBackendOnline(true);
        const cfg = await api.getAuthConfig().catch(() => ({ googleClientId: '', allowDemoSwitch: true }));
        setGoogleClientId(cfg.googleClientId || '');

        let token = getToken();
        if (token) {
          try {
            const me = await api.me();
            setCurrentUser(me.user);
            await loadFromBackend();
            eventSource = connectSse(token);
            return;
          } catch {
            token = null;
            setToken(null);
          }
        }

        // Try dev quick-switch only if enabled; otherwise show LoginModal
        if (cfg.allowDemoSwitch) {
          try {
            const auth = await api.quickSwitch('admin-1');
            setToken(auth.token);
            setCurrentUser(auth.user);
            await loadFromBackend();
            eventSource = connectSse(auth.token);
            return;
          } catch {
            // fall through to login modal
          }
        }
        setNeedsLogin(true);
      } catch (err) {
        console.warn('Running in offline/static mode:', err.message);
      }
    }

    init();

    return () => {
      if (eventSource) eventSource.close();
    };
  }, [loadFromBackend, connectSse]);

  const handleLogin = async (email, password, expectedRole) => {
    const auth = await api.login(email, password, expectedRole);
    setToken(auth.token);
    setCurrentUser(auth.user);
    setNeedsLogin(false);
    await loadFromBackend();
    connectSse(auth.token);
  };

  const handleGoogleLogin = async (credential, expectedRole) => {
    const auth = await api.googleLogin(credential, expectedRole);
    setToken(auth.token);
    setCurrentUser(auth.user);
    setNeedsLogin(false);
    await loadFromBackend();
    connectSse(auth.token);
  };

  const handleLogout = () => {
    setToken(null);
    setCurrentUser(null);
    setAdminUsers([]);
    setNeedsLogin(true);
  };

  // Admin Access Control Handlers
  const handleCreateAdminUser = async (payload) => {
    await api.createAdminUser(payload);
    await loadFromBackend();
  };
  const handleUpdateUserAccess = async (id, payload) => {
    await api.updateUserAccess(id, payload);
    await loadFromBackend();
  };
  const handleDeleteAdminUser = async (id) => {
    await api.deleteAdminUser(id);
    await loadFromBackend();
  };

  // Actions wired to Backend API (with optimistic local updates)
  const handleUpdateTaskColumn = async (taskId, newCol) => {
    setTasks(prev => prev.map(t => t.id === taskId ? {
      ...t,
      column: newCol,
      statusBadge: newCol === 'COMPLETED' ? 'COMPLETE' : newCol === 'WORKING' ? 'IN PROGRESS' : 'PENDING'
    } : t));

    if (backendOnline) {
      try {
        await api.updateTaskColumn(taskId, newCol);
        await loadFromBackend();
      } catch (err) {
        console.error(err);
      }
    }
  };

  const handleSaveTask = async (taskData) => {
    const isEdit = Boolean(editingTask && editingTask.id);
    if (isEdit) {
      setTasks(prev => prev.map(t => t.id === editingTask.id ? { ...t, ...taskData } : t));
      setEditingTask(null);
      if (backendOnline) {
        try {
          await api.updateTask(editingTask.id, taskData);
          await loadFromBackend();
        } catch (err) {
          console.error(err);
        }
      }
    } else {
      setTasks(prev => [taskData, ...prev]);
      if (backendOnline) {
        try {
          await api.createTask(taskData);
          await loadFromBackend();
        } catch (err) {
          console.error(err);
        }
      }
    }
  };

  const handleDeleteTask = async (taskId) => {
    setTasks(prev => prev.filter(t => t.id !== taskId));
    if (backendOnline) {
      try {
        await api.deleteTask(taskId);
        await loadFromBackend();
      } catch (err) {
        console.error(err);
      }
    }
  };

  const handleOpenTaskModal = (task = null) => {
    setEditingTask(task);
    setIsTaskModalOpen(true);
  };

  const handleAddPost = async (postData) => {
    setPosts(prev => [postData, ...prev]);
    if (backendOnline) {
      try {
        await api.addPost(postData);
        await loadFromBackend();
      } catch (err) {
        console.error(err);
      }
    }
  };

  const handleAddMember = async (memberData) => {
    setMembers(prev => [...prev, memberData]);
    if (backendOnline) {
      try {
        await api.addMember(memberData);
        await loadFromBackend();
      } catch (err) {
        console.error(err);
      }
    }
  };

  const handleDeleteMember = async (memberId) => {
    setMembers(prev => prev.filter(m => m.id !== memberId));
    if (backendOnline) {
      try {
        await api.deleteMember(memberId);
        await loadFromBackend();
      } catch (err) {
        console.error(err);
      }
    }
  };

  const handleUpdateTimeOffStatus = async (id, newStatus) => {
    setTimeOffList(prev => prev.map(to => to.id === id ? { ...to, status: newStatus } : to));
    if (backendOnline) {
      try {
        await api.updateTimeOffStatus(id, newStatus);
        await loadFromBackend();
      } catch (err) {
        console.error(err);
      }
    }
  };

  const handleAddLeaveRequest = async (leaveReq) => {
    setTimeOffList(prev => [leaveReq, ...prev]);
    if (backendOnline) {
      try {
        await api.addLeaveRequest(leaveReq);
        await loadFromBackend();
      } catch (err) {
        console.error(err);
      }
    }
  };

  const handleAddReel = async (reelData) => {
    setReels(prev => [reelData, ...prev]);
    if (backendOnline) {
      try {
        await api.addReel(reelData);
        await loadFromBackend();
      } catch (err) {
        console.error(err);
      }
    }
  };

  const handleDeleteReel = async (reelId) => {
    setReels(prev => prev.filter(r => r.id !== reelId));
    if (backendOnline) {
      try {
        await api.deleteReel(reelId);
        await loadFromBackend();
      } catch (err) {
        console.error(err);
      }
    }
  };

  const handleAddProject = async (projectData) => {
    const isEdit = Boolean(editingProject && editingProject.id);
    if (isEdit) {
      setClients(prev => prev.map(c => c.id === editingProject.id ? { ...c, ...projectData } : c));
      setEditingProject(null);
      if (backendOnline) {
        try {
          await api.updateProject(editingProject.id, projectData);
          await loadFromBackend();
        } catch (err) {
          console.error(err);
        }
      }
    } else {
      setClients(prev => [projectData, ...prev]);
      if (backendOnline) {
        try {
          await api.addProject(projectData);
          await loadFromBackend();
        } catch (err) {
          console.error(err);
        }
      }
    }
  };

  const handleDeleteClient = async (id) => {
    setClients(prev => prev.filter(c => c.id !== id));
    if (backendOnline) {
      try {
        await api.deleteProject(id);
        await loadFromBackend();
      } catch (err) {
        console.error(err);
      }
    }
  };

  const handleUpdateClientEstDate = async (id, estCompletion) => {
    const cleanEst = String(estCompletion || '').trim() || 'EST. TBD';
    setClients(prev => prev.map(c => (c.id === id ? { ...c, estCompletion: cleanEst } : c)));
    if (backendOnline) {
      try {
        await api.updateProject(id, { estCompletion: cleanEst });
        await loadFromBackend();
      } catch (err) {
        console.error(err);
      }
    }
  };

  const handleIncreaseClientProgress = async (id) => {
    setClients(prev => prev.map(c => {
      if (c.id === id) {
        const next = Math.min(100, c.executionLevel + 10);
        return { ...c, executionLevel: next, status: next === 100 ? 'COMPLETED' : 'ACTIVE' };
      }
      return c;
    }));
    if (backendOnline) {
      try {
        await api.increaseProjectProgress(id, 10);
        await loadFromBackend();
      } catch (err) {
        console.error(err);
      }
    }
  };

  const handleDeliverClient = async (id) => {
    setClients(prev => prev.map(c => {
      if (c.id !== id) return c;
      if (c.status === 'DELIVERED') return { ...c, status: 'ACTIVE' };
      return { ...c, executionLevel: 100, status: 'DELIVERED' };
    }));
    if (backendOnline) {
      try {
        await api.deliverProject(id);
        await loadFromBackend();
      } catch (err) {
        console.error(err);
      }
    }
  };

  const handleToggleAttendance = async (id, newStatus) => {
    setAttendance(prev => prev.map(a => a.id === id ? { ...a, status: newStatus, checkIn: newStatus === 'PRESENT' ? '10:00 AM' : '-' } : a));
    if (backendOnline) {
      try {
        await api.toggleAttendance(id, newStatus);
        await loadFromBackend();
      } catch (err) {
        console.error(err);
      }
    }
  };

  const handleMarkDailyAttendance = async ({ attendanceId, name, department, date, status }) => {
    const checkIn = status === 'PRESENT' ? new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '-';
    setAttendanceLogs((prev) => {
      const idx = prev.findIndex((l) => l.name.toLowerCase() === name.toLowerCase() && l.date === date);
      const entry = { id: `al-${Date.now()}`, attendanceId, name, department, date, status, checkIn };
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = { ...copy[idx], ...entry };
        return copy;
      }
      return [entry, ...prev];
    });
    const todayIso = new Date().toISOString().slice(0, 10);
    if (date === todayIso && attendanceId) {
      setAttendance(prev => prev.map(a => a.id === attendanceId ? { ...a, status, checkIn } : a));
    }
    if (backendOnline) {
      try {
        await api.markDailyAttendance({ attendanceId, name, department, date, status });
        await loadFromBackend();
      } catch (err) {
        console.error(err);
      }
    }
  };

  const handleOpenEventModal = (ev = null, defaultDate = null) => {
    setEditingEvent(ev);
    setEventDefaultDate(defaultDate);
    setIsEventModalOpen(true);
  };

  const handleSaveEvent = async (eventData) => {
    const isEdit = Boolean(editingEvent && editingEvent.id);
    if (isEdit) {
      setCalendarEvents(prev => prev.map(e => e.id === editingEvent.id ? { ...e, ...eventData } : e));
      setEditingEvent(null);
      if (backendOnline) {
        try {
          await api.updateCalendarEvent(editingEvent.id, eventData);
          await loadFromBackend();
        } catch (err) {
          console.error(err);
        }
      }
    } else {
      const createdLocal = { ...eventData, createdBy: currentUser?.name || 'Admin (Boss)' };
      setCalendarEvents(prev => [createdLocal, ...prev]);
      if (backendOnline) {
        try {
          await api.addCalendarEvent(createdLocal);
          await loadFromBackend();
        } catch (err) {
          console.error(err);
        }
      }
    }
  };

  const handleDeleteEvent = async (eventId) => {
    setCalendarEvents(prev => prev.filter(e => e.id !== eventId));
    if (backendOnline) {
      try {
        await api.deleteCalendarEvent(eventId);
        await loadFromBackend();
      } catch (err) {
        console.error(err);
      }
    }
  };

  const handleUpdateEventStatus = async (eventId, status, declineReason = '') => {
    setCalendarEvents(prev =>
      prev.map(e =>
        e.id === eventId
          ? { ...e, status, declineReason: status === 'DECLINED' ? declineReason : '' }
          : e
      )
    );
    if (backendOnline) {
      try {
        await api.updateCalendarEvent(eventId, {
          status,
          declineReason: status === 'DECLINED' ? declineReason : ''
        });
        await loadFromBackend();
      } catch (err) {
        console.error(err);
      }
    }
  };

  const handleOpenCampaignModal = (campaign = null) => {
    setEditingCampaign(campaign);
    setIsCampaignModalOpen(true);
  };

  const handleSaveCampaign = async (campaignData) => {
    const isEdit = Boolean(editingCampaign && editingCampaign.id);
    if (isEdit) {
      setAdCampaigns(prev => prev.map(c => c.id === editingCampaign.id ? { ...c, ...campaignData } : c));
      setEditingCampaign(null);
      if (backendOnline) {
        try {
          await api.updateAdCampaign(editingCampaign.id, campaignData);
          await loadFromBackend();
        } catch (err) {
          console.error(err);
        }
      }
    } else {
      setAdCampaigns(prev => [campaignData, ...prev]);
      if (backendOnline) {
        try {
          await api.addAdCampaign(campaignData);
          await loadFromBackend();
        } catch (err) {
          console.error(err);
        }
      }
    }
  };

  const handleDeleteCampaign = async (campaignId) => {
    setAdCampaigns(prev => prev.filter(c => c.id !== campaignId));
    if (backendOnline) {
      try {
        await api.deleteAdCampaign(campaignId);
        await loadFromBackend();
      } catch (err) {
        console.error(err);
      }
    }
  };

  const handleInlineUpdateCampaign = async (campaignId, patch) => {
    setAdCampaigns(prev => prev.map(c => {
      if (c.id !== campaignId) return c;
      const updated = { ...c, ...patch };
      const spend = Number(updated.spend || 0);
      const impressions = Number(updated.impressions || 0);
      const clicks = Number(updated.clicks || 0);
      const conversions = Number(updated.conversions || 0);
      updated.ctr = impressions > 0 ? Number(((clicks / impressions) * 100).toFixed(2)) : 0;
      updated.cpc = clicks > 0 ? Number((spend / clicks).toFixed(2)) : 0;
      updated.costPerConv = conversions > 0 ? Number((spend / conversions).toFixed(2)) : 0;
      return updated;
    }));

    if (backendOnline) {
      try {
        await api.updateAdCampaign(campaignId, patch);
        await loadFromBackend();
      } catch (err) {
        console.error(err);
      }
    }
  };

  // Workbook Sheet Handlers
  const handleAddDailyLog = async (row) => {
    setAdDailyLogs(prev => [...prev, row]);
    if (backendOnline) {
      try { await api.addDailyLog(row); await loadFromBackend(); } catch (e) { console.error(e); }
    }
  };
  const handleUpdateDailyLog = async (id, patch) => {
    setAdDailyLogs(prev => prev.map(r => r.id === id ? { ...r, ...patch } : r));
    if (backendOnline) {
      try { await api.updateDailyLog(id, patch); await loadFromBackend(); } catch (e) { console.error(e); }
    }
  };
  const handleDeleteDailyLog = async (id) => {
    setAdDailyLogs(prev => prev.filter(r => r.id !== id));
    if (backendOnline) {
      try { await api.deleteDailyLog(id); await loadFromBackend(); } catch (e) { console.error(e); }
    }
  };
  const handleUpdateFunnelRow = async (id, patch) => {
    setAdFunnelRows(prev => prev.map(r => r.id === id ? { ...r, ...patch } : r));
    if (backendOnline) {
      try { await api.updateFunnelRow(id, patch); await loadFromBackend(); } catch (e) { console.error(e); }
    }
  };
  const handleAddAcquisitionRow = async (row) => {
    setAppAcquisitionLogs(prev => [...prev, row]);
    if (backendOnline) {
      try { await api.addAcquisitionRow(row); await loadFromBackend(); } catch (e) { console.error(e); }
    }
  };
  const handleUpdateAcquisitionRow = async (id, patch) => {
    setAppAcquisitionLogs(prev => prev.map(r => r.id === id ? { ...r, ...patch } : r));
    if (backendOnline) {
      try { await api.updateAcquisitionRow(id, patch); await loadFromBackend(); } catch (e) { console.error(e); }
    }
  };
  const handleDeleteAcquisitionRow = async (id) => {
    setAppAcquisitionLogs(prev => prev.filter(r => r.id !== id));
    if (backendOnline) {
      try { await api.deleteAcquisitionRow(id); await loadFromBackend(); } catch (e) { console.error(e); }
    }
  };

  const handleAddChat = async (taskId, chatMsg) => {
    setTasks(prev => prev.map(t => {
      if (t.id === taskId) {
        const chats = t.chats || [];
        return { ...t, chats: [...chats, chatMsg] };
      }
      return t;
    }));

    if (activeChatTask && activeChatTask.id === taskId) {
      setActiveChatTask(prev => ({
        ...prev,
        chats: [...(prev.chats || []), chatMsg]
      }));
    }

    if (backendOnline) {
      try {
        await api.addTaskChat(taskId, chatMsg);
        await loadFromBackend();
      } catch (err) {
        console.error(err);
      }
    }
  };

  const commonProps = {
    tasks,
    onUpdateTaskColumn: handleUpdateTaskColumn,
    onOpenTaskModal: handleOpenTaskModal,
    onDeleteTask: handleDeleteTask,
    posts,
    onOpenPostModal: () => setIsPostModalOpen(true),
    members,
    attendance,
    attendanceLogs,
    onToggleAttendance: handleToggleAttendance,
    onMarkDailyAttendance: handleMarkDailyAttendance,
    reels,
    onDeleteReel: handleDeleteReel,
    timeOffList,
    onUpdateTimeOffStatus: handleUpdateTimeOffStatus,
    onAddLeaveRequest: handleAddLeaveRequest,
    clients,
    onOpenClientModal: (proj = null) => {
      setEditingProject(proj && proj.id ? proj : null);
      setIsProjectModalOpen(true);
    },
    onDeleteClient: handleDeleteClient,
    onIncreaseClientProgress: handleIncreaseClientProgress,
    onDeliverClient: handleDeliverClient,
    onUpdateClientEstDate: handleUpdateClientEstDate,
    onOpenReelModal: () => setIsReelModalOpen(true),
    onOpenMemberModal: () => setIsMemberModalOpen(true),
    onDeleteMember: handleDeleteMember,
    onOpenChat: (task) => setActiveChatTask(task),
    currentUser,
    googleClientId,
    adminUsers,
    onCreateAdminUser: handleCreateAdminUser,
    onUpdateUserAccess: handleUpdateUserAccess,
    onDeleteAdminUser: handleDeleteAdminUser,
    backendOnline,
    auditLogs,
    calendarEvents,
    onOpenEventModal: handleOpenEventModal,
    onDeleteEvent: handleDeleteEvent,
    onUpdateEventStatus: handleUpdateEventStatus,
    adCampaigns,
    adDailyLogs,
    adFunnelRows,
    appAcquisitionLogs,
    onOpenCampaignModal: handleOpenCampaignModal,
    onSaveCampaign: handleSaveCampaign,
    onInlineUpdateCampaign: handleInlineUpdateCampaign,
    onDeleteCampaign: handleDeleteCampaign,
    onAddDailyLog: handleAddDailyLog,
    onUpdateDailyLog: handleUpdateDailyLog,
    onDeleteDailyLog: handleDeleteDailyLog,
    onUpdateFunnelRow: handleUpdateFunnelRow,
    onAddAcquisitionRow: handleAddAcquisitionRow,
    onUpdateAcquisitionRow: handleUpdateAcquisitionRow,
    onDeleteAcquisitionRow: handleDeleteAcquisitionRow,
    onRefreshData: loadFromBackend,
    onLogout: handleLogout,
    onOpenLogin: () => setNeedsLogin(true)
  };

  return (
    <ShowcaseShell>
      <FluentaApp
        {...commonProps}
        fluentaTheme={fluentaTheme}
        toggleFluentaDark={toggleFluentaDark}
      />

      {/* Login Modal */}
      <LoginModal
        isOpen={needsLogin}
        onLoginSuccess={handleLogin}
        onGoogleLoginSuccess={handleGoogleLogin}
        googleClientId={googleClientId}
        backendOnline={backendOnline}
      />

      {/* Global Action Modals */}
      <CreateTaskModal
        isOpen={isTaskModalOpen}
        onClose={() => {
          setIsTaskModalOpen(false);
          setEditingTask(null);
        }}
        onSaveTask={handleSaveTask}
        members={members}
        editTask={editingTask}
      />

      <TrackPostModal
        isOpen={isPostModalOpen}
        onClose={() => setIsPostModalOpen(false)}
        onAddPost={handleAddPost}
      />

      <AddMemberModal
        isOpen={isMemberModalOpen}
        onClose={() => setIsMemberModalOpen(false)}
        onAddMember={handleAddMember}
      />

      <AddReelModal
        isOpen={isReelModalOpen}
        onClose={() => setIsReelModalOpen(false)}
        onAddReel={handleAddReel}
      />

      <AddProjectModal
        isOpen={isProjectModalOpen}
        onClose={() => { setIsProjectModalOpen(false); setEditingProject(null); }}
        onAddProject={handleAddProject}
        editProject={editingProject}
      />

      <TaskChatModal
        isOpen={!!activeChatTask}
        onClose={() => setActiveChatTask(null)}
        task={activeChatTask}
        onAddChat={handleAddChat}
      />

      <AddEventModal
        isOpen={isEventModalOpen}
        onClose={() => {
          setIsEventModalOpen(false);
          setEditingEvent(null);
          setEventDefaultDate(null);
        }}
        onSaveEvent={handleSaveEvent}
        editEvent={editingEvent}
        defaultDate={eventDefaultDate}
      />

      <AddCampaignModal
        isOpen={isCampaignModalOpen}
        onClose={() => {
          setIsCampaignModalOpen(false);
          setEditingCampaign(null);
        }}
        onSaveCampaign={handleSaveCampaign}
        editCampaign={editingCampaign}
      />
    </ShowcaseShell>
  );
}
