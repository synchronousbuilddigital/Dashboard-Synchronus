import React, { useState, useEffect, useCallback, useMemo, lazy, Suspense } from 'react';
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
import JoinMeetingRedirect from './components/JoinMeetingRedirect';
import ClickRippleOverlay from './components/ClickRippleOverlay';

const VideoCallModal = lazy(() => import('./components/VideoCallModal'));

export default function App() {
  const { themeMode, setThemeMode, fluentaTheme, toggleFluentaDark } = useTheme();

  const joinMatch = typeof window !== 'undefined' ? window.location.pathname.match(/^\/join\/([^/]+)/) : null;
  if (joinMatch) {
    return <JoinMeetingRedirect roomId={decodeURIComponent(joinMatch[1])} />;
  }

  const [currentUser, setCurrentUser] = useState(null);
  const [backendOnline, setBackendOnline] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const [backendError, setBackendError] = useState('');
  const [needsLogin, setNeedsLogin] = useState(false);
  const [googleClientId, setGoogleClientId] = useState('');
  const [adminUsers, setAdminUsers] = useState([]);

  const [tasks, setTasks] = useState([]);
  const [posts, setPosts] = useState([]);
  const [contentMaster, setContentMaster] = useState([]);
  const [postSheetColumns, setPostSheetColumns] = useState([]);
  const [members, setMembers] = useState([]);
  const [timeOffList, setTimeOffList] = useState([]);
  const [reels, setReels] = useState([]);
  const [clients, setClients] = useState([]);
  const [attendance, setAttendance] = useState([]);
  const [attendanceLogs, setAttendanceLogs] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [adCampaigns, setAdCampaigns] = useState([]);
  const [adDailyLogs, setAdDailyLogs] = useState([]);
  const [adFunnelRows, setAdFunnelRows] = useState([]);
  const [appAcquisitionLogs, setAppAcquisitionLogs] = useState([]);
  const [calendarEvents, setCalendarEvents] = useState([]);
  const [salaries, setSalaries] = useState([]);
  const [devProjects, setDevProjects] = useState([]);
  const [meetings, setMeetings] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [jaasTenant, setJaasTenant] = useState('');
  const [activeVideoMeeting, setActiveVideoMeeting] = useState(null);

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
      if (data.contentMaster) setContentMaster(data.contentMaster);
      if (data.postSheetColumns) setPostSheetColumns(data.postSheetColumns);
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
      if (data.salaries) setSalaries(data.salaries);
      if (data.devProjects) setDevProjects(data.devProjects);
      if (data.meetings) setMeetings(data.meetings);
      if (data.notifications) setNotifications(data.notifications);
      setBackendOnline(true);
      setBackendError('');

      setActiveChatTask((prev) => {
        if (!prev) return null;
        return data.tasks.find((t) => t.id === prev.id) || prev;
      });

      // Refresh admin user allowlist if current user is ADMIN (non-blocking if user is already known)
      api.me()
        .then(async (me) => {
          setCurrentUser(me.user);
          if (me.user?.role === 'ADMIN') {
            const users = await api.getAdminUsers();
            setAdminUsers(users);
          }
        })
        .catch(() => {
          // ignore if not logged in
        });
    } catch (err) {
      console.error('Failed to load from PostgreSQL backend:', err.message);
      setBackendError(err.message || 'Failed to sync with PostgreSQL database');
    }
  }, []);

  const connectSse = useCallback((token) => {
    if (!token) return null;
    const es = new EventSource(`/api/events?token=${encodeURIComponent(token)}`);
    es.addEventListener('data_changed', (ev) => {
      let detail = {};
      try { detail = ev?.data ? JSON.parse(ev.data) : {}; } catch { detail = {}; }
      window.dispatchEvent(new CustomEvent('syn_data_changed', { detail }));
      if (detail?.entity !== 'chat') {
        loadFromBackend();
      }
    });
    return es;
  }, [loadFromBackend]);

  // Authenticate & bootstrap on mount (strictly PostgreSQL backend, no local fallback DB)
  useEffect(() => {
    let eventSource = null;

    async function init() {
      try {
        let token = getToken();
        const cfgPromise = api.getAuthConfig().catch(() => null);

        if (token) {
          // Run auth config, session check, and dashboard bootstrap in parallel
          const [cfg, meResult] = await Promise.all([
            cfgPromise,
            api.me().then((res) => ({ ok: true, res })).catch((err) => ({ ok: false, err }))
          ]);

          if (!cfg) {
            setBackendOnline(false);
            setBackendError('Backend server is unreachable. Start the API server or check database connectivity.');
            setAuthChecked(true);
            return;
          }

          setBackendOnline(true);
          setBackendError('');
          setGoogleClientId(cfg.googleClientId || '');
          setJaasTenant(cfg.jaasTenant || '');

          if (meResult.ok) {
            setCurrentUser(meResult.res.user);
            setNeedsLogin(false);
            setAuthChecked(true);
            loadFromBackend();
            eventSource = connectSse(token);
            return;
          }

          const err = meResult.err;
          if (err?.status === 401 || err?.status === 403) {
            token = null;
            setToken(null);
          } else {
            setBackendError(err?.message || 'Temporary connection error');
            setAuthChecked(true);
            return;
          }
        } else {
          const cfg = await cfgPromise;
          if (!cfg) {
            setBackendOnline(false);
            setBackendError('Backend server is unreachable. Start the API server or check database connectivity.');
            setAuthChecked(true);
            return;
          }
          setBackendOnline(true);
          setBackendError('');
          setGoogleClientId(cfg.googleClientId || '');
          setJaasTenant(cfg.jaasTenant || '');

          if (cfg.allowDemoSwitch) {
            try {
              const auth = await api.quickSwitch('admin-1');
              setToken(auth.token);
              setCurrentUser(auth.user);
              setNeedsLogin(false);
              setAuthChecked(true);
              loadFromBackend();
              eventSource = connectSse(auth.token);
              return;
            } catch {
              // fall through to login modal
            }
          }
        }

        setNeedsLogin(true);
        setAuthChecked(true);
      } catch (err) {
        console.error('Init failed:', err.message);
        setBackendError(err.message || 'Backend connection failed');
        setAuthChecked(true);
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

  const handleCreateDevProject = async (payload) => {
    setDevProjects((prev) => [payload, ...prev]);
    if (backendOnline) {
      try {
        await api.createDevProject(payload);
        await loadFromBackend();
      } catch (err) {
        console.error(err);
      }
    }
  };

  const handleUpdateDevProject = async (id, updates) => {
    setDevProjects((prev) => prev.map((p) => (p.id === id ? { ...p, ...updates } : p)));
    if (backendOnline) {
      try {
        await api.updateDevProject(id, updates);
        await loadFromBackend();
      } catch (err) {
        console.error(err);
      }
    }
  };

  const handleDeleteDevProject = async (id) => {
    setDevProjects((prev) => prev.filter((p) => p.id !== id));
    if (backendOnline) {
      try {
        await api.deleteDevProject(id);
        await loadFromBackend();
      } catch (err) {
        console.error(err);
      }
    }
  };

  const handleAddDevProjectUpdate = async (id, payload) => {
    const now = new Date();
    const dd = String(now.getDate()).padStart(2, '0');
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const yyyy = now.getFullYear();
    const optimistic = {
      id: `du-${Date.now()}`,
      date: payload.date || `${dd}-${mm}-${yyyy}`,
      author: currentUser?.name || 'Developer',
      note: payload.note,
      createdAt: now.toISOString()
    };
    setDevProjects((prev) =>
      prev.map((p) =>
        p.id === id ? { ...p, dailyUpdates: [optimistic, ...(p.dailyUpdates || [])] } : p
      )
    );
    if (backendOnline) {
      try {
        await api.addDevProjectUpdate(id, payload);
        await loadFromBackend();
      } catch (err) {
        console.error(err);
      }
    }
  };

  const handleUpsertSalary = async (payload) => {
    setSalaries((prev) => {
      const exists = prev.some((s) => s.id === payload.id || (s.userId && s.userId === payload.userId && s.monthKey === payload.monthKey));
      if (exists) {
        return prev.map((s) =>
          s.id === payload.id || (s.userId && s.userId === payload.userId && s.monthKey === payload.monthKey)
            ? { ...s, ...payload }
            : s
        );
      }
      return [...prev, payload];
    });
    if (backendOnline) {
      try {
        await api.upsertSalary(payload);
        await loadFromBackend();
      } catch (err) {
        console.error(err);
      }
    }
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
        const created = await api.addPost(postData);
        if (created && created.id) {
          setPosts(prev => prev.map(p => (p.id === postData.id ? created : p)));
        }
      } catch (err) {
        console.error(err);
      }
    }
  };

  const handleUpdatePost = async (postId, updates) => {
    setPosts(prev => prev.map(p => (p.id === postId ? { ...p, ...updates } : p)));
    if (backendOnline) {
      try {
        const updated = await api.updatePost(postId, updates);
        if (updated && updated.id) {
          setPosts(prev => prev.map(p => (p.id === postId ? updated : p)));
        }
      } catch (err) {
        console.error(err);
      }
    }
  };

  const handleDeletePost = async (postId) => {
    setPosts(prev => prev.filter(p => p.id !== postId));
    if (backendOnline) {
      try {
        await api.deletePost(postId);
      } catch (err) {
        console.error(err);
      }
    }
  };

  const handleAddPostSheetColumn = async (label) => {
    if (backendOnline) {
      try {
        await api.addPostSheetColumn(label);
        await loadFromBackend();
      } catch (err) {
        console.error(err);
      }
    }
  };

  const handleDeletePostSheetColumn = async (colId) => {
    setPostSheetColumns(prev => prev.filter(c => c.id !== colId));
    if (backendOnline) {
      try {
        await api.deletePostSheetColumn(colId);
        await loadFromBackend();
      } catch (err) {
        console.error(err);
      }
    }
  };

  const handleAddContentMaster = async (itemData) => {
    setContentMaster(prev => [itemData, ...prev]);
    if (backendOnline) {
      try {
        const created = await api.addContentMaster(itemData);
        if (created && created.id) {
          setContentMaster(prev => prev.map(item => (item.id === itemData.id ? created : item)));
        }
      } catch (err) {
        console.error(err);
      }
    }
  };

  const handleUpdateContentMaster = async (id, updates) => {
    setContentMaster(prev => prev.map(item => (item.id === id ? { ...item, ...updates } : item)));
    if (backendOnline) {
      try {
        const updated = await api.updateContentMaster(id, updates);
        if (updated && updated.id) {
          setContentMaster(prev => prev.map(item => (item.id === id ? updated : item)));
        }
      } catch (err) {
        console.error(err);
      }
    }
  };

  const handleDeleteContentMaster = async (id) => {
    setContentMaster(prev => prev.filter(item => item.id !== id));
    if (backendOnline) {
      try {
        await api.deleteContentMaster(id);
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
    const wantsDevTracker = Array.isArray(projectData.services) && projectData.services.includes('Development');
    const maybeSyncDevTracker = async () => {
      if (!wantsDevTracker || !backendOnline) return;
      const alreadyExists = devProjects.some(
        (d) => String(d.brand || '').trim().toLowerCase() === String(projectData.name || '').trim().toLowerCase()
      );
      if (alreadyExists) return;
      try {
        await api.createDevProject({
          brand: projectData.name,
          projectName: `${projectData.name} Development`,
          stage: 'PLANNING',
          health: 'ON TRACK',
          progress: Number(projectData.executionLevel) || 0,
          techStack: '',
          leadDev: projectData.lead || '',
          assignees: projectData.lead ? [projectData.lead] : [],
          targetDate: projectData.estCompletion && projectData.estCompletion !== 'EST. TBD' ? projectData.estCompletion : '',
          milestones: [
            { id: `m-${Date.now()}-1`, label: 'Architecture & DB Schema', done: false },
            { id: `m-${Date.now()}-2`, label: 'Backend APIs', done: false },
            { id: `m-${Date.now()}-3`, label: 'Frontend UI', done: false },
            { id: `m-${Date.now()}-4`, label: 'QA & Testing', done: false },
            { id: `m-${Date.now()}-5`, label: 'Production Deploy', done: false }
          ]
        });
      } catch (e) {
        console.error('Auto-create Dev Tracker project failed:', e);
      }
    };

    if (isEdit) {
      setClients(prev => prev.map(c => c.id === editingProject.id ? { ...c, ...projectData } : c));
      setEditingProject(null);
      if (backendOnline) {
        try {
          await api.updateProject(editingProject.id, projectData);
          await maybeSyncDevTracker();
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
          await maybeSyncDevTracker();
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

  const handleMarkDailyAttendance = async ({ attendanceId, name, department, date, status, action }) => {
    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const resolvedStatus = action === 'PUNCH_IN' || action === 'PUNCH_OUT' ? 'PRESENT' : status;
    setAttendanceLogs((prev) => {
      const idx = prev.findIndex((l) => l.name.toLowerCase() === name.toLowerCase() && l.date === date);
      const existing = idx >= 0 ? prev[idx] : null;
      let checkIn = '-';
      let checkOut = '-';
      if (action === 'PUNCH_OUT') {
        checkIn = existing?.checkIn && existing.checkIn !== '-' ? existing.checkIn : nowTime;
        checkOut = nowTime;
      } else if (resolvedStatus === 'PRESENT') {
        checkIn = action !== 'PUNCH_IN' && existing?.checkIn && existing.checkIn !== '-' ? existing.checkIn : nowTime;
        checkOut = action === 'PUNCH_IN' ? '-' : (existing?.checkOut || '-');
      }
      const entry = { id: existing?.id || `al-${Date.now()}`, attendanceId, name, department, date, status: resolvedStatus, checkIn, checkOut };
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = { ...copy[idx], ...entry };
        return copy;
      }
      return [entry, ...prev];
    });
    const todayIso = new Date().toISOString().slice(0, 10);
    if (date === todayIso && attendanceId) {
      setAttendance(prev => prev.map(a => {
        if (a.id !== attendanceId) return a;
        if (action === 'PUNCH_OUT') {
          return { ...a, status: 'PRESENT', checkIn: a.checkIn && a.checkIn !== '-' ? a.checkIn : nowTime, checkOut: nowTime };
        }
        if (resolvedStatus === 'PRESENT') {
          return { ...a, status: 'PRESENT', checkIn: action !== 'PUNCH_IN' && a.checkIn && a.checkIn !== '-' ? a.checkIn : nowTime, checkOut: action === 'PUNCH_IN' ? '-' : (a.checkOut || '-') };
        }
        return { ...a, status: resolvedStatus, checkIn: '-', checkOut: '-' };
      }));
    }
    if (backendOnline) {
      try {
        await api.markDailyAttendance({ attendanceId, name, department, date, status: resolvedStatus, action });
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

  // Video Calls / Meetings & Notifications
  const handleCreateMeeting = async (payload) => {
    const created = await api.createMeeting(payload);
    await loadFromBackend();
    return created;
  };

  const handleJoinMeeting = (meeting) => {
    setActiveVideoMeeting(meeting);
  };

  const handleEndMeeting = async (id) => {
    await api.endMeeting(id);
    await loadFromBackend();
  };

  const handleDeleteMeeting = async (id) => {
    await api.deleteMeeting(id);
    await loadFromBackend();
  };

  const handleParticipantJoin = async (roomName) => {
    try {
      await api.joinMeetingParticipant(roomName, {
        participantName: currentUser?.name || 'Synchronous Member',
        participantEmail: currentUser?.email || '',
      });
    } catch (e) {
      console.error(e);
    }
  };

  const handleParticipantLeave = async (roomName) => {
    try {
      await api.leaveMeetingParticipant(roomName, {
        participantName: currentUser?.name || 'Synchronous Member',
        participantEmail: currentUser?.email || '',
      });
      await loadFromBackend();
    } catch (e) {
      console.error(e);
    }
  };

  const handleMarkNotificationsRead = async () => {
    try {
      await api.markNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch (e) {
      console.error(e);
    }
  };

  // Single live source of truth for Brands / Companies across the entire dashboard
  const availableBrands = useMemo(() => {
    const map = new Map();
    const add = (raw) => {
      const s = String(raw || '').trim();
      if (!s) return;
      const key = s.toLowerCase();
      if (!map.has(key)) map.set(key, s);
    };
    (clients || []).forEach((c) => add(c.name || c.brand));
    (posts || []).forEach((p) => add(p.company));
    (adCampaigns || []).forEach((c) => add(c.clientName));
    (devProjects || []).forEach((d) => add(d.brand));
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b));
  }, [clients, posts, adCampaigns, devProjects]);

  const performanceMarketingBrands = useMemo(() => {
    const map = new Map();
    const add = (raw) => {
      const s = String(raw || '').trim();
      if (!s) return;
      if (!map.has(s.toLowerCase())) map.set(s.toLowerCase(), s);
    };
    add('Bworth');
    add('SEEMEE');
    (clients || []).forEach((c) => {
      const hasFlag = Array.isArray(c.services) && c.services.includes('Performance Marketing');
      const hasType = /performance\s*marketing/i.test(String(c.type || ''));
      if (hasFlag || hasType) add(c.name || c.brand);
    });
    return Array.from(map.values());
  }, [clients]);

  const commonProps = {
    tasks,
    onUpdateTaskColumn: handleUpdateTaskColumn,
    onOpenTaskModal: handleOpenTaskModal,
    onDeleteTask: handleDeleteTask,
    posts,
    contentMaster,
    postSheetColumns,
    onAddPost: handleAddPost,
    onUpdatePost: handleUpdatePost,
    onDeletePost: handleDeletePost,
    onAddPostSheetColumn: handleAddPostSheetColumn,
    onDeletePostSheetColumn: handleDeletePostSheetColumn,
    onAddContentMaster: handleAddContentMaster,
    onUpdateContentMaster: handleUpdateContentMaster,
    onDeleteContentMaster: handleDeleteContentMaster,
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
    salaries,
    onUpsertSalary: handleUpsertSalary,
    devProjects,
    onCreateDevProject: handleCreateDevProject,
    onUpdateDevProject: handleUpdateDevProject,
    onAddDevProjectUpdate: handleAddDevProjectUpdate,
    onDeleteDevProject: handleDeleteDevProject,
    meetings,
    notifications,
    onCreateMeeting: handleCreateMeeting,
    onJoinMeeting: handleJoinMeeting,
    onEndMeeting: handleEndMeeting,
    onDeleteMeeting: handleDeleteMeeting,
    onMarkNotificationsRead: handleMarkNotificationsRead,
    onRefreshData: loadFromBackend,
    onLogout: handleLogout,
    onOpenLogin: () => setNeedsLogin(true)
  };

  if (!authChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#100e1b] text-white text-xs font-bold tracking-wider uppercase">
        Connecting to Synchronous Database...
      </div>
    );
  }

  return (
    <ShowcaseShell>
      <ClickRippleOverlay />
      {backendError && !needsLogin && (
        <div className="fixed top-4 right-4 z-[60] px-4 py-2.5 rounded-2xl bg-rose-600 text-white text-xs font-bold shadow-xl flex items-center gap-3">
          <span>{backendError}</span>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-2.5 py-1 rounded-full bg-white/20 hover:bg-white/30 text-[11px]"
          >
            Retry
          </button>
        </div>
      )}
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
        brands={availableBrands}
        editTask={editingTask}
      />

      <TrackPostModal
        isOpen={isPostModalOpen}
        onClose={() => setIsPostModalOpen(false)}
        onAddPost={handleAddPost}
        brands={availableBrands}
        contentMaster={contentMaster}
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
        brands={availableBrands}
      />

      <AddCampaignModal
        isOpen={isCampaignModalOpen}
        onClose={() => {
          setIsCampaignModalOpen(false);
          setEditingCampaign(null);
        }}
        onSaveCampaign={handleSaveCampaign}
        editCampaign={editingCampaign}
        brands={performanceMarketingBrands}
      />

      {activeVideoMeeting && (
        <Suspense fallback={null}>
          <VideoCallModal
            meeting={activeVideoMeeting}
            jaasTenant={jaasTenant}
            currentUser={currentUser}
            onClose={() => setActiveVideoMeeting(null)}
            onEndMeeting={handleEndMeeting}
            onParticipantJoin={handleParticipantJoin}
            onParticipantLeave={handleParticipantLeave}
          />
        </Suspense>
      )}
    </ShowcaseShell>
  );
}
