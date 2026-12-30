const TOKEN_KEY = 'syn_auth_token';

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

async function request(path, options = {}) {
  const token = getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {})
  };

  const res = await fetch(path, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export const api = {
  // Auth
  getAuthConfig: () => request('/api/auth/config'),
  login: (email, password, expectedRole) => request('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password, expectedRole }) }),
  googleLogin: (credential, expectedRole) => request('/api/auth/google', { method: 'POST', body: JSON.stringify({ credential, expectedRole }) }),
  quickSwitch: (userId) => request('/api/auth/quick-switch', { method: 'POST', body: JSON.stringify({ userId }) }),
  getAccounts: () => request('/api/auth/accounts'),
  me: () => request('/api/auth/me'),

  // Admin Access Control & Google Allowlist
  getAdminUsers: () => request('/api/admin/users'),
  createAdminUser: (payload) => request('/api/admin/users', { method: 'POST', body: JSON.stringify(payload) }),
  updateUserAccess: (id, payload) => request(`/api/admin/users/${id}/access`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteAdminUser: (id) => request(`/api/admin/users/${id}`, { method: 'DELETE' }),

  // Bootstrap
  bootstrap: () => request('/api/dashboard/bootstrap'),

  // Members
  addMember: (payload) => request('/api/members', { method: 'POST', body: JSON.stringify(payload) }),
  deleteMember: (id) => request(`/api/members/${id}`, { method: 'DELETE' }),

  // Tasks
  createTask: (payload) => request('/api/tasks', { method: 'POST', body: JSON.stringify(payload) }),
  updateTask: (id, payload) => request(`/api/tasks/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  updateTaskColumn: (id, column) => request(`/api/tasks/${id}/column`, { method: 'PATCH', body: JSON.stringify({ column }) }),
  deleteTask: (id) => request(`/api/tasks/${id}`, { method: 'DELETE' }),
  addTaskChat: (id, payload) => request(`/api/tasks/${id}/chats`, { method: 'POST', body: JSON.stringify(payload) }),

  // Posts
  getPostsPage: ({ page = 1, limit = 15, company = 'ALL', search = '' } = {}) => {
    const qs = new URLSearchParams({ page: String(page), limit: String(limit) });
    if (company && company !== 'ALL') qs.set('company', company);
    if (search) qs.set('search', search);
    return request(`/api/posts?${qs.toString()}`);
  },
  addPost: (payload) => request('/api/posts', { method: 'POST', body: JSON.stringify(payload) }),
  updatePost: (id, payload) => request(`/api/posts/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deletePost: (id) => request(`/api/posts/${id}`, { method: 'DELETE' }),
  addPostSheetColumn: (label) => request('/api/post-sheet/columns', { method: 'POST', body: JSON.stringify({ label }) }),
  deletePostSheetColumn: (id) => request(`/api/post-sheet/columns/${id}`, { method: 'DELETE' }),

  // Content Master (linked bidirectionally with Post Tracker via Content ID)
  getContentMasterPage: ({ page = 1, limit = 15, brand = 'ALL', search = '' } = {}) => {
    const qs = new URLSearchParams({ page: String(page), limit: String(limit) });
    if (brand && brand !== 'ALL' && brand !== 'All') qs.set('brand', brand);
    if (search) qs.set('search', search);
    return request(`/api/content-master?${qs.toString()}`);
  },
  addContentMaster: (payload) => request('/api/content-master', { method: 'POST', body: JSON.stringify(payload) }),
  updateContentMaster: (id, payload) => request(`/api/content-master/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteContentMaster: (id) => request(`/api/content-master/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  // Time Off
  getTimeOffPage: ({ page = 1, limit = 15 } = {}) =>
    request(`/api/timeoff?page=${page}&limit=${limit}`),
  addLeaveRequest: (payload) => request('/api/timeoff', { method: 'POST', body: JSON.stringify(payload) }),
  updateTimeOffStatus: (id, status) => request(`/api/timeoff/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),

  // Reels
  addReel: (payload) => request('/api/reels', { method: 'POST', body: JSON.stringify(payload) }),
  deleteReel: (id) => request(`/api/reels/${id}`, { method: 'DELETE' }),

  // Clients / Brand Sync
  addProject: (payload) => request('/api/clients', { method: 'POST', body: JSON.stringify(payload) }),
  updateProject: (id, payload) => request(`/api/clients/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteProject: (id) => request(`/api/clients/${id}`, { method: 'DELETE' }),
  increaseProjectProgress: (id, delta = 10) => request(`/api/clients/${id}/progress`, { method: 'POST', body: JSON.stringify({ delta }) }),
  deliverProject: (id) => request(`/api/clients/${id}/deliver`, { method: 'POST' }),

  // Attendance
  toggleAttendance: (id, status) => request(`/api/attendance/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
  markDailyAttendance: (payload) => request('/api/attendance/mark', { method: 'POST', body: JSON.stringify(payload) }),

  // Calendar Events
  addCalendarEvent: (payload) => request('/api/calendar-events', { method: 'POST', body: JSON.stringify(payload) }),
  updateCalendarEvent: (id, payload) => request(`/api/calendar-events/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteCalendarEvent: (id) => request(`/api/calendar-events/${id}`, { method: 'DELETE' }),

  // Ad Campaigns
  addAdCampaign: (payload) => request('/api/ad-campaigns', { method: 'POST', body: JSON.stringify(payload) }),
  updateAdCampaign: (id, payload) => request(`/api/ad-campaigns/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteAdCampaign: (id) => request(`/api/ad-campaigns/${id}`, { method: 'DELETE' }),

  // Ad Workbook Sheets (Daily Trackers, Funnel, App Acquisition)
  addDailyLog: (payload) => request('/api/ad-daily-logs', { method: 'POST', body: JSON.stringify(payload) }),
  updateDailyLog: (id, payload) => request(`/api/ad-daily-logs/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteDailyLog: (id) => request(`/api/ad-daily-logs/${id}`, { method: 'DELETE' }),
  updateFunnelRow: (id, payload) => request(`/api/ad-funnel/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  addAcquisitionRow: (payload) => request('/api/app-acquisition', { method: 'POST', body: JSON.stringify(payload) }),
  updateAcquisitionRow: (id, payload) => request(`/api/app-acquisition/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteAcquisitionRow: (id) => request(`/api/app-acquisition/${id}`, { method: 'DELETE' }),

  // Tech Development Tracker
  createDevProject: (payload) => request('/api/dev-projects', { method: 'POST', body: JSON.stringify(payload) }),
  updateDevProject: (id, payload) => request(`/api/dev-projects/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  addDevProjectUpdate: (id, payload) => request(`/api/dev-projects/${id}/updates`, { method: 'POST', body: JSON.stringify(payload) }),
  deleteDevProject: (id) => request(`/api/dev-projects/${id}`, { method: 'DELETE' }),

  // Salaries / Payroll (Admin only)
  getSalaries: (month) => request(`/api/salaries${month ? `?month=${encodeURIComponent(month)}` : ''}`),
  upsertSalary: (payload) => request('/api/salaries/upsert', { method: 'PUT', body: JSON.stringify(payload) }),

  // Video Calls / Meetings & Notifications
  getPublicMeeting: (roomId) => request(`/api/meetings/public/${encodeURIComponent(roomId)}`),
  getMeetings: () => request('/api/meetings'),
  getMeetingToken: (roomName) => request(`/api/meetings/${encodeURIComponent(roomName)}/token`),
  createMeeting: (payload) => request('/api/meetings', { method: 'POST', body: JSON.stringify(payload) }),
  endMeeting: (id) => request(`/api/meetings/${id}/end`, { method: 'PATCH' }),
  deleteMeeting: (id) => request(`/api/meetings/${id}`, { method: 'DELETE' }),
  joinMeetingParticipant: (roomName, payload) =>
    request(`/api/meetings/${encodeURIComponent(roomName)}/join`, { method: 'POST', body: JSON.stringify(payload) }),
  leaveMeetingParticipant: (roomName, payload) =>
    request(`/api/meetings/${encodeURIComponent(roomName)}/leave`, { method: 'POST', body: JSON.stringify(payload) }),
  markNotificationsRead: () => request('/api/notifications/read-all', { method: 'POST' }),

  // Shared Excel Formatting (live PostgreSQL sync)
  getSheetFormats: (sheetKey) => request(`/api/sheet-formats/${encodeURIComponent(sheetKey)}`),
  saveSheetFormats: (sheetKey, formats) =>
    request(`/api/sheet-formats/${encodeURIComponent(sheetKey)}`, { method: 'PUT', body: JSON.stringify(formats) }),

  // Google Sheets API 2-Way Live Sync
  getGoogleSheetsStatus: () => request('/api/google-sheets/status'),
  linkGoogleSheet: (sheetKey, payload) =>
    request(`/api/google-sheets/link/${encodeURIComponent(sheetKey)}`, { method: 'PUT', body: JSON.stringify(payload) }),
  syncGoogleSheet: (sheetKey, payload) =>
    request(`/api/google-sheets/sync/${encodeURIComponent(sheetKey)}`, { method: 'POST', body: JSON.stringify(payload) }),

  // Personal & Shared Notepad (private by default, shareable per note with selected teammates)
  getNotes: () => request('/api/notes'),
  getNoteTeam: () => request('/api/notes/team'),
  createNote: (payload) => request('/api/notes', { method: 'POST', body: JSON.stringify(payload) }),
  updateNote: (id, payload) => request(`/api/notes/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteNote: (id) => request(`/api/notes/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  // Team Chat (Outlook / Teams-style 1:1 DMs & Group Chats)
  getChatUsers: () => request('/api/chat/users'),
  getChatConversations: () => request('/api/chat/conversations'),
  createChatConversation: (payload) => request('/api/chat/conversations', { method: 'POST', body: JSON.stringify(payload) }),
  getChatMessages: (conversationId) => request(`/api/chat/conversations/${encodeURIComponent(conversationId)}/messages`),
  sendChatMessage: (conversationId, body, imageUrl = '') =>
    request(`/api/chat/conversations/${encodeURIComponent(conversationId)}/messages`, { method: 'POST', body: JSON.stringify({ body, imageUrl }) }),
  deleteChatConversation: (conversationId) => request(`/api/chat/conversations/${encodeURIComponent(conversationId)}`, { method: 'DELETE' }),

  // Dev Tracker AI Roadmap Generator
  generateDevRoadmap: (payload) =>
    request('/api/dev-projects/generate-roadmap', { method: 'POST', body: JSON.stringify(payload) }),

  // Audit & Analytics
  getAuditLogs: (limit = 50) => request(`/api/audit-logs?limit=${limit}`),
  getAuditLogsPage: ({ page = 1, limit = 20, entityType = 'ALL' } = {}) => {
    const qs = new URLSearchParams({ page: String(page), limit: String(limit) });
    if (entityType && entityType !== 'ALL') qs.set('entityType', entityType);
    return request(`/api/audit-logs?${qs.toString()}`);
  },
  getAnalytics: () => request('/api/analytics/overview')
};
