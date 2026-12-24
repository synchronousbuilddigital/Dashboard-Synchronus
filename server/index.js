import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { dbType, initDatabase, queryAll, queryOne, execute, logAudit } from './db.js';
import { signToken, sanitizeUser, requireAuth, requireRole, requirePermission } from './auth.js';
import { addSseClient, broadcastEvent } from './events.js';
import { isEmailConfigured, sendMail, sendTaskDueReminderEmail } from './mailer.js';
import { ALL_PERMISSIONS, ROLE_PRESETS, parseWorkRoles, getCombinedPermissionsForRoles } from '../src/constants/permissions.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let dbReadyPromise = null;
function ensureDbReady() {
  if (!dbReadyPromise) {
    dbReadyPromise = initDatabase().catch((err) => {
      dbReadyPromise = null;
      throw err;
    });
  }
  return dbReadyPromise;
}

if (!process.env.VERCEL) {
  await ensureDbReady();
}

const app = express();
const PORT = Number(process.env.PORT || 4000);
const allowDemoSwitch = process.env.NODE_ENV !== 'production' || process.env.ALLOW_DEMO_SWITCH === 'true';

function parsePagination(query, defaultLimit = 25, maxLimit = 100) {
  const hasPage = query?.page !== undefined || query?.paginated === 'true';
  const page = Math.max(1, Number.parseInt(query?.page, 10) || 1);
  const limit = Math.min(maxLimit, Math.max(1, Number.parseInt(query?.limit, 10) || defaultLimit));
  const offset = (page - 1) * limit;
  return { hasPage, page, limit, offset };
}

function buildPaginatedResponse(items, total, page, limit) {
  const totalNum = Number(total || 0);
  const totalPages = Math.max(1, Math.ceil(totalNum / limit));
  return {
    items,
    total: totalNum,
    page,
    limit,
    totalPages,
    hasMore: page < totalPages
  };
}

app.use(cors({
  origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',') : true,
  credentials: true
}));
app.use(express.json({ limit: '2mb' }));

// Ensure DB is initialized on Vercel serverless cold starts
app.use('/api', async (_req, _res, next) => {
  try {
    await ensureDbReady();
    next();
  } catch (err) {
    next(err);
  }
});

// ===================================================
// MAPPERS (DB snake_case -> Frontend camelCase)
// ===================================================
async function getAllMembersWithTasks() {
  const users = await queryAll(
    `SELECT * FROM users WHERE role != 'ADMIN' AND active_status = 1 ORDER BY created_at ASC`
  );
  const allTasks = await queryAll(`SELECT * FROM tasks ORDER BY created_at DESC`);

  return users.map((u) => {
    const userTasks = allTasks.filter(
      (t) => t.assignee_id === u.id || t.assignee.toLowerCase() === u.name.toLowerCase()
    );
    const activeCount = userTasks.filter((t) => t.column_name !== 'COMPLETED').length;
    return {
      ...sanitizeUser(u),
      activeTasks: activeCount || 0,
      tasks: userTasks.map((t) => ({
        id: t.code,
        title: t.title,
        category: t.category,
        status: t.status_badge || t.column_name,
        date: t.scheduled_date
      }))
    };
  });
}

function parseTaskAssignees(t) {
  let list = [];
  try {
    list = t.assignees_json ? JSON.parse(t.assignees_json) : [];
    if (!Array.isArray(list)) list = [];
  } catch {
    list = [];
  }
  if (list.length === 0 && t.assignee) {
    list = String(t.assignee).split(',').map((s) => s.trim()).filter(Boolean);
  }
  return list;
}

async function formatTask(t) {
  const chats = await queryAll(
    `SELECT sender, text, time FROM task_chats WHERE task_id = ? ORDER BY id ASC`,
    [t.id]
  );
  const assignees = parseTaskAssignees(t);

  return {
    id: t.id,
    code: t.code,
    title: t.title,
    assignee: assignees.join(', ') || t.assignee,
    assignees,
    assigneeId: t.assignee_id,
    column: t.column_name,
    priority: t.priority,
    category: t.category,
    platform: t.platform,
    type: t.type,
    scheduledDate: t.scheduled_date,
    scheduledTime: t.scheduled_time,
    startDate: t.start_date || '',
    endDate: t.end_date || t.scheduled_date || '',
    editStatus: t.edit_status,
    reviewStatus: t.review_status,
    statusBadge: t.status_badge,
    rawAssetUrl: t.raw_asset_url,
    finalOutputUrl: t.final_output_url,
    adminNotes: t.admin_notes,
    dueReminderSentAt: t.due_reminder_sent_at || '',
    chats
  };
}

async function getAllTasksFormatted() {
  const rows = await queryAll(`SELECT * FROM tasks ORDER BY created_at DESC`);
  const allChats = await queryAll(`SELECT task_id, sender, text, time FROM task_chats ORDER BY id ASC`);
  const chatMap = new Map();
  for (const c of allChats) {
    if (!chatMap.has(c.task_id)) chatMap.set(c.task_id, []);
    chatMap.get(c.task_id).push({ sender: c.sender, text: c.text, time: c.time });
  }
  return rows.map((t) => {
    const assignees = parseTaskAssignees(t);
    return {
      id: t.id,
      code: t.code,
      title: t.title,
      assignee: assignees.join(', ') || t.assignee,
      assignees,
      assigneeId: t.assignee_id,
      column: t.column_name,
      priority: t.priority,
      category: t.category,
      platform: t.platform,
      type: t.type,
      scheduledDate: t.scheduled_date,
      scheduledTime: t.scheduled_time,
      startDate: t.start_date || '',
      endDate: t.end_date || t.scheduled_date || '',
      editStatus: t.edit_status,
      reviewStatus: t.review_status,
      statusBadge: t.status_badge,
      rawAssetUrl: t.raw_asset_url,
      finalOutputUrl: t.final_output_url,
      adminNotes: t.admin_notes,
      dueReminderSentAt: t.due_reminder_sent_at || '',
      chats: chatMap.get(t.id) || []
    };
  });
}

function formatCalendarEvent(e) {
  return {
    id: e.id,
    title: e.title,
    note: e.note || '',
    eventDate: e.event_date,
    eventTime: e.event_time || '10:00 AM',
    category: e.category || 'MEETING',
    status: e.status || 'PENDING',
    declineReason: e.decline_reason || '',
    createdBy: e.created_by || 'Admin',
    createdAt: e.created_at
  };
}

function formatAdCampaign(c) {
  return {
    id: c.id,
    clientName: c.client_name,
    platform: c.platform,
    campaignName: c.campaign_name,
    objective: c.objective,
    startDate: c.start_date,
    endDate: c.end_date || '',
    status: c.status,
    spend: Number(c.spend || 0),
    dailyBudget: Number(c.daily_budget || 0),
    impressions: Number(c.impressions || 0),
    reach: Number(c.reach || 0),
    clicks: Number(c.clicks || 0),
    conversions: Number(c.conversions || 0),
    ctr: Number(c.ctr || 0),
    cpc: Number(c.cpc || 0),
    costPerConv: Number(c.cost_per_conv || 0),
    notes: c.notes || ''
  };
}

function formatDailyLog(d) {
  return {
    id: d.id,
    campaignName: d.campaign_name,
    date: d.date,
    day: d.day || '',
    spend: Number(d.spend || 0),
    impressions: Number(d.impressions || 0),
    reach: Number(d.reach || 0),
    clicks: Number(d.clicks || 0),
    ctr: Number(d.ctr || 0),
    conversions: Number(d.conversions || 0),
    convRate: Number(d.conv_rate || 0),
    costPerConv: Number(d.cost_per_conv || 0),
    avgCpc: Number(d.avg_cpc || 0),
    peakHours: d.peak_hours || '',
    logins: Number(d.logins || 0),
    downloads: Number(d.downloads || 0)
  };
}

function formatFunnelRow(f) {
  return {
    id: f.id,
    stage: f.stage,
    eventName: f.event_name,
    eventCount: Number(f.event_count || 0),
    convRateViews: Number(f.conv_rate_views || 0),
    stepRate: Number(f.step_rate || 0)
  };
}

function formatAcquisitionRow(a) {
  return {
    id: a.id,
    date: a.date,
    allDevices: Number(a.all_devices || 0),
    india: Number(a.india || 0),
    nepal: Number(a.nepal || 0),
    notes: a.notes || '',
    loginCount: Number(a.login_count || 0)
  };
}

function formatPost(p) {
  let extraCols = {};
  try {
    extraCols = p.extra_cols_json ? JSON.parse(p.extra_cols_json) : {};
    if (!extraCols || typeof extraCols !== 'object' || Array.isArray(extraCols)) extraCols = {};
  } catch {
    extraCols = {};
  }
  return {
    id: p.id,
    date: p.date,
    dayLabel: p.day_label,
    badge: p.badge,
    company: p.company,
    contentId: p.content_id,
    title: p.title,
    time: p.time,
    type: p.type,
    assignedTo: p.assigned_to,
    status: p.status,
    liveLink: p.live_link,
    postedLink: p.posted_link || '',
    clientRemarks: p.client_remarks || '',
    extraCols
  };
}

function getIstNowParts() {
  const now = new Date();
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hour12: false
  });
  const parts = Object.fromEntries(fmt.formatToParts(now).map((p) => [p.type, p.value]));
  const todayIst = `${parts.year}-${parts.month}-${parts.day}`;
  const hour = Number(parts.hour === '24' ? 0 : parts.hour);
  const yObj = new Date(`${todayIst}T12:00:00Z`);
  yObj.setUTCDate(yObj.getUTCDate() - 1);
  const yesterdayIst = yObj.toISOString().slice(0, 10);
  return { todayIst, yesterdayIst, hour };
}

let lastRolloverCheckMs = 0;
async function syncDailyAttendanceRollover(force = false) {
  const nowMs = Date.now();
  if (!force && nowMs - lastRolloverCheckMs < 60_000) return;
  lastRolloverCheckMs = nowMs;

  const { todayIst, yesterdayIst, hour } = getIstNowParts();
  // At 3:00 AM IST or later, auto-punch-out any open shifts from yesterday or earlier.
  // Before 3:00 AM IST, only auto-punch-out shifts strictly older than yesterday.
  const cutoffDate = hour >= 3 ? todayIst : yesterdayIst;
  const nowIso = new Date().toISOString();

  await execute(
    `UPDATE attendance_logs
     SET check_out = '03:00 AM (Auto)', updated_by = 'System (3 AM Auto)', updated_at = ?
     WHERE status = 'PRESENT'
       AND date < ?
       AND (check_out IS NULL OR check_out = '' OR check_out = '-')`,
    [nowIso, cutoffDate]
  );

  // Reset live attendance summary rows for the new day once past 3:00 AM IST (or older than yesterday)
  await execute(
    `UPDATE attendance
     SET status = 'ABSENT', check_in = '-', check_out = '-', date = ?, updated_at = ?
     WHERE date IS NOT NULL AND date != '' AND date < ?`,
    [todayIst, nowIso, cutoffDate]
  );
}

function normalizeToIsoDate(str) {
  if (!str) return '';
  const clean = String(str).trim();
  const ymd = clean.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (ymd) return `${ymd[1]}-${ymd[2].padStart(2, '0')}-${ymd[3].padStart(2, '0')}`;
  const dmy = clean.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (dmy) return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
  return '';
}

let lastReminderCheckMs = 0;
async function checkAndSendDueTaskReminders(force = false) {
  const nowMs = Date.now();
  if (!force && nowMs - lastReminderCheckMs < 5 * 60_000) return { checked: false };
  lastReminderCheckMs = nowMs;

  if (!isEmailConfigured()) return { checked: true, skipped: 'Email provider not configured' };

  const { todayIst } = getIstNowParts();
  const tObj = new Date(`${todayIst}T12:00:00Z`);
  tObj.setUTCDate(tObj.getUTCDate() + 1);
  const tomorrowIst = tObj.toISOString().slice(0, 10);

  const [pendingTasks, allUsers] = await Promise.all([
    queryAll("SELECT * FROM tasks WHERE column_name != 'COMPLETED' AND (due_reminder_sent_at IS NULL OR due_reminder_sent_at = '')"),
    queryAll('SELECT name, email, allowed_google_email FROM users')
  ]);

  const userEmailMap = new Map();
  for (const u of allUsers) {
    const email = u.allowed_google_email || u.email;
    if (u.name && email) userEmailMap.set(u.name.trim().toLowerCase(), email);
  }

  let sentCount = 0;
  for (const t of pendingTasks) {
    const rawDue = t.end_date || t.scheduled_date;
    const dueIso = normalizeToIsoDate(rawDue);
    if (dueIso !== tomorrowIst) continue;

    const assignees = parseTaskAssignees(t);
    const toEmails = Array.from(
      new Set(
        assignees
          .map((name) => userEmailMap.get(name.toLowerCase()))
          .filter(Boolean)
      )
    );
    if (process.env.REMINDER_CC_EMAIL) {
      toEmails.push(process.env.REMINDER_CC_EMAIL);
    }
    if (toEmails.length === 0) continue;

    const doneParts = [
      `Stage: ${t.column_name}`,
      t.edit_status ? `Edit: ${t.edit_status}` : '',
      t.review_status ? `Review: ${t.review_status}` : '',
      t.final_output_url ? `Final Output uploaded (${t.final_output_url})` : 'Final output not uploaded yet'
    ].filter(Boolean);

    try {
      const result = await sendTaskDueReminderEmail({
        toEmails,
        task: {
          title: t.title,
          code: t.code,
          assignee: assignees.join(', ') || t.assignee,
          assignees,
          adminNotes: t.admin_notes
        },
        doneSummary: doneParts.join(' • '),
        dueDate: rawDue
      });
      if (result.sent) {
        const nowIso = new Date().toISOString();
        await execute('UPDATE tasks SET due_reminder_sent_at = ? WHERE id = ?', [nowIso, t.id]);
        await logAudit({
          actor: { id: 'system', name: 'System Mailer', role: 'SYSTEM' },
          action: 'TASK_DUE_REMINDER_SENT',
          entityType: 'TASK',
          entityId: t.id,
          details: `1-day reminder emailed to ${toEmails.join(', ')} for ${t.code} (${t.title})`
        });
        sentCount += 1;
      }
    } catch (err) {
      console.error(`Failed to send due reminder for task ${t.id}:`, err.message);
    }
  }
  return { checked: true, tomorrowIst, sentCount };
}

if (!process.env.VERCEL) {
  setInterval(() => {
    syncDailyAttendanceRollover().catch(() => { });
    checkAndSendDueTaskReminders().catch(() => { });
  }, 15 * 60 * 1000);
}

function formatVideoCall(v, participants = []) {
  let invitedMembers = [];
  let externalEmails = [];
  try { invitedMembers = v.invited_members_json ? JSON.parse(v.invited_members_json) : []; } catch { invitedMembers = []; }
  try { externalEmails = v.external_emails_json ? JSON.parse(v.external_emails_json) : []; } catch { externalEmails = []; }
  return {
    id: v.id,
    roomName: v.room_name,
    title: v.title,
    hostId: v.host_id || '',
    hostName: v.host_name,
    status: v.status || 'active',
    scheduledDate: v.scheduled_date || '',
    scheduledTime: v.scheduled_time || '',
    invitedMembers: Array.isArray(invitedMembers) ? invitedMembers : [],
    externalEmails: Array.isArray(externalEmails) ? externalEmails : [],
    participants,
    createdAt: v.created_at || '',
    endedAt: v.ended_at || ''
  };
}

function getCurrentMonthKey() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

async function getSalariesForMonth(monthKey = getCurrentMonthKey()) {
  const [teamUsers, salaryRows] = await Promise.all([
    queryAll("SELECT id, name, email, role, department, avatar, avatar_bg FROM users WHERE role != 'ADMIN' ORDER BY name ASC"),
    queryAll('SELECT * FROM salaries WHERE month_key = ?', [monthKey])
  ]);

  const byUserId = new Map();
  const byName = new Map();
  salaryRows.forEach((s) => {
    if (s.user_id) byUserId.set(s.user_id, s);
    if (s.member_name) byName.set(String(s.member_name).trim().toLowerCase(), s);
  });

  const merged = teamUsers.map((u) => {
    const rec = byUserId.get(u.id) || byName.get(String(u.name || '').trim().toLowerCase());
    return {
      id: rec?.id || `sal_${u.id}_${monthKey}`,
      userId: u.id,
      memberName: u.name,
      email: u.email || '',
      avatar: u.avatar || (u.name ? u.name.charAt(0).toUpperCase() : '?'),
      avatarBg: u.avatar_bg || 'bg-indigo-600',
      role: u.role || 'EMPLOYEE',
      department: u.department || 'TECH',
      monthKey,
      amount: Number(rec?.amount || 0),
      status: rec?.status === 'PAID' ? 'PAID' : 'UNPAID',
      paidAt: rec?.paid_at || '',
      notes: rec?.notes || '',
      updatedBy: rec?.updated_by || '',
      updatedAt: rec?.updated_at || ''
    };
  });

  const seenIds = new Set(merged.map((m) => m.id));
  salaryRows.forEach((s) => {
    const sid = s.id;
    if (!seenIds.has(sid) && !teamUsers.some((u) => u.id === s.user_id || String(u.name).toLowerCase() === String(s.member_name).toLowerCase())) {
      merged.push({
        id: sid,
        userId: s.user_id || '',
        memberName: s.member_name,
        email: '',
        avatar: s.member_name ? s.member_name.charAt(0).toUpperCase() : '?',
        avatarBg: 'bg-indigo-600',
        role: s.role || 'EMPLOYEE',
        department: s.department || 'TECH',
        monthKey,
        amount: Number(s.amount || 0),
        status: s.status === 'PAID' ? 'PAID' : 'UNPAID',
        paidAt: s.paid_at || '',
        notes: s.notes || '',
        updatedBy: s.updated_by || '',
        updatedAt: s.updated_at || ''
      });
    }
  });

  return merged;
}

function formatDevProject(d) {
  let milestones = [];
  try {
    milestones = d.milestones_json ? JSON.parse(d.milestones_json) : [];
    if (!Array.isArray(milestones)) milestones = [];
  } catch {
    milestones = [];
  }
  let assignees = [];
  try {
    assignees = d.assignees_json ? JSON.parse(d.assignees_json) : [];
    if (!Array.isArray(assignees)) assignees = [];
  } catch {
    assignees = [];
  }
  if (assignees.length === 0 && d.lead_dev) {
    assignees = String(d.lead_dev).split(',').map((s) => s.trim()).filter(Boolean);
  }
  let dailyUpdates = [];
  try {
    dailyUpdates = d.daily_updates_json ? JSON.parse(d.daily_updates_json) : [];
    if (!Array.isArray(dailyUpdates)) dailyUpdates = [];
  } catch {
    dailyUpdates = [];
  }
  return {
    id: d.id,
    brand: d.brand,
    projectName: d.project_name,
    stage: d.stage || 'IN DEV',
    health: d.health || 'ON TRACK',
    progress: Number(d.progress || 0),
    techStack: d.tech_stack || '',
    leadDev: d.lead_dev || '',
    assignees,
    targetDate: d.target_date || '',
    repoUrl: d.repo_url || '',
    liveUrl: d.live_url || '',
    blockers: d.blockers || '',
    milestones,
    dailyUpdates,
    updatedAt: d.updated_at || ''
  };
}

function formatTimeOff(to) {
  return {
    id: to.id,
    user: to.user_name,
    userId: to.user_id,
    from: to.from_date,
    to: to.to_date,
    days: to.days,
    reason: to.reason,
    status: to.status,
    reviewedBy: to.reviewed_by,
    reviewedAt: to.reviewed_at
  };
}

function formatReel(r) {
  return {
    id: r.id,
    index: r.idx,
    title: r.title,
    category: r.category,
    featured: Boolean(r.featured),
    videoLink: r.video_link,
    description: r.description
  };
}

function formatClient(c) {
  return {
    id: c.id,
    name: c.name,
    type: c.type,
    status: c.status,
    executionLevel: c.execution_level,
    estCompletion: c.est_completion,
    budget: c.budget,
    lead: c.lead,
    due: c.due
  };
}

function formatAttendance(a) {
  return {
    id: a.id,
    name: a.name,
    userId: a.user_id,
    department: a.department,
    status: a.status,
    checkIn: a.check_in,
    checkOut: a.check_out,
    notes: a.notes,
    date: a.date
  };
}

// ===================================================
// HEALTH & SSE REAL-TIME STREAM
// ===================================================
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'synchronous-ops-backend',
    database: dbType,
    timestamp: new Date().toISOString()
  });
});

app.get('/api/events', requireAuth, (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();
  res.write(`event: connected\ndata: ${JSON.stringify({ user: req.user.name })}\n\n`);
  addSseClient(res);
});

// ===================================================
// AUTHENTICATION & RBAC
// ===================================================
app.get('/api/auth/config', (_req, res) => {
  res.json({
    googleClientId: process.env.GOOGLE_CLIENT_ID || '',
    jaasTenant: process.env.JAAS_TENANT || process.env.VITE_JAAS_TENANT || '',
    allowDemoSwitch: allowDemoSwitch && process.env.STRICT_AUTH !== 'true'
  });
});

app.post('/api/auth/login', async (req, res) => {
  const { email, password, expectedRole } = req.body || {};
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }
  const user = await queryOne(
    'SELECT * FROM users WHERE (lower(email) = lower(?) OR lower(allowed_google_email) = lower(?)) AND active_status = 1',
    [email.trim(), email.trim()]
  );
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    await logAudit({
      actor: { id: 'unknown', name: email.trim(), role: 'INTRUDER' },
      action: 'INTRUDER_BLOCKED',
      entityType: 'AUTH',
      entityId: email.trim(),
      details: `Failed password login attempt for ${email.trim()}`
    });
    return res.status(401).json({ error: 'Invalid email or password' });
  }
  if (user.login_enabled === 0) {
    await logAudit({
      actor: user,
      action: 'INTRUDER_BLOCKED',
      entityType: 'AUTH',
      entityId: user.id,
      details: `Blocked login for disabled account: ${user.email}`
    });
    return res.status(403).json({ error: 'Login access is disabled for this account. Contact Admin.' });
  }
  if (expectedRole && user.role !== expectedRole && !(expectedRole === 'EMPLOYEE' && user.role === 'ADMIN')) {
    return res.status(403).json({ error: `This account has role ${user.role}, not ${expectedRole}. Switch to the ${user.role} tab.` });
  }

  const token = signToken(user);
  await logAudit({
    actor: user,
    action: 'LOGIN',
    entityType: 'AUTH',
    entityId: user.id,
    details: `${user.name} (${user.role}) logged in`
  });
  res.json({ token, user: sanitizeUser(user) });
});

// Strict Google OAuth Allowlist Verification (100% Intruder Protection)
app.post('/api/auth/google', async (req, res) => {
  const { credential, expectedRole } = req.body || {};
  if (!credential) {
    return res.status(400).json({ error: 'Google ID token (credential) is required' });
  }

  let tokenInfo;
  try {
    const resp = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`);
    if (!resp.ok) {
      return res.status(401).json({ error: 'Invalid Google token' });
    }
    tokenInfo = await resp.json();
  } catch {
    return res.status(502).json({ error: 'Failed to verify token with Google' });
  }

  const configuredClientId = process.env.GOOGLE_CLIENT_ID;
  if (configuredClientId && tokenInfo.aud !== configuredClientId) {
    return res.status(401).json({ error: 'Google token audience mismatch' });
  }
  if (tokenInfo.email_verified !== 'true' && tokenInfo.email_verified !== true) {
    return res.status(401).json({ error: 'Google email is not verified' });
  }

  const verifiedEmail = String(tokenInfo.email || '').trim().toLowerCase();
  const googleSub = String(tokenInfo.sub || '').trim();

  // STRICT ALLOWLIST: Only pre-authorized Google IDs added by Admin can enter
  const user = await queryOne(
    `SELECT * FROM users
     WHERE (lower(allowed_google_email) = ? OR lower(email) = ?)
     AND active_status = 1`,
    [verifiedEmail, verifiedEmail]
  );

  if (!user || user.login_enabled === 0) {
    await logAudit({
      actor: { id: 'intruder', name: verifiedEmail, role: 'INTRUDER' },
      action: 'INTRUDER_BLOCKED',
      entityType: 'AUTH',
      entityId: verifiedEmail,
      details: `Unauthorized Google Sign-In blocked: ${verifiedEmail}`
    });
    return res.status(403).json({
      error: `Access Denied: ${verifiedEmail} is not on the Admin's authorized Google ID allowlist.`
    });
  }

  if (user.google_sub && user.google_sub !== googleSub) {
    await logAudit({
      actor: user,
      action: 'INTRUDER_BLOCKED',
      entityType: 'AUTH',
      entityId: user.id,
      details: `Google subject mismatch for ${verifiedEmail}`
    });
    return res.status(403).json({ error: 'Google account identity mismatch. Contact Admin.' });
  }

  if (expectedRole && user.role !== expectedRole && !(expectedRole === 'EMPLOYEE' && user.role === 'ADMIN')) {
    return res.status(403).json({ error: `Your account is ${user.role}, not ${expectedRole}. Please use the ${user.role} login tab.` });
  }

  if (!user.google_sub && googleSub) {
    await execute('UPDATE users SET google_sub = ? WHERE id = ?', [googleSub, user.id]);
  }

  const token = signToken(user);
  await logAudit({
    actor: user,
    action: 'GOOGLE_LOGIN',
    entityType: 'AUTH',
    entityId: user.id,
    details: `${user.name} (${user.role}) signed in via Google (${verifiedEmail})`
  });
  res.json({ token, user: sanitizeUser(user) });
});

app.post('/api/auth/change-password', requireAuth, async (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  if (!currentPassword || !newPassword || newPassword.length < 6) {
    return res.status(400).json({ error: 'Current password and new password (min 6 chars) are required' });
  }
  const user = await queryOne('SELECT * FROM users WHERE id = ?', [req.user.id]);
  if (!user || !bcrypt.compareSync(currentPassword, user.password_hash)) {
    return res.status(401).json({ error: 'Current password is incorrect' });
  }
  const newHash = bcrypt.hashSync(newPassword, 10);
  await execute('UPDATE users SET password_hash = ? WHERE id = ?', [newHash, req.user.id]);
  await logAudit({ actor: user, action: 'PASSWORD_CHANGED', entityType: 'AUTH', entityId: user.id, details: `${user.name} updated password` });
  res.json({ ok: true });
});

app.post('/api/auth/quick-switch', async (req, res) => {
  if (!allowDemoSwitch) {
    return res.status(403).json({ error: 'Demo quick-switch is disabled in production. Use /api/auth/login.' });
  }
  const { userId } = req.body || {};
  const user = await queryOne('SELECT * FROM users WHERE id = ? AND active_status = 1', [userId || 'admin-1']);
  if (!user) {
    return res.status(404).json({ error: 'User not found' });
  }
  const token = signToken(user);
  await logAudit({
    actor: user,
    action: 'ROLE_SWITCH',
    entityType: 'AUTH',
    entityId: user.id,
    details: `Switched active session to ${user.name} (${user.role})`
  });
  res.json({ token, user: sanitizeUser(user) });
});

app.get('/api/auth/accounts', requireAuth, requireRole('ADMIN', 'MANAGER'), async (_req, res) => {
  const users = await queryAll(
    'SELECT id, name, email, role, department, avatar, avatar_bg FROM users WHERE active_status = 1'
  );
  res.json(users.map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    department: u.department,
    avatar: u.avatar,
    avatarBg: u.avatar_bg
  })));
});

app.get('/api/auth/me', requireAuth, async (req, res) => {
  const user = await queryOne('SELECT * FROM users WHERE id = ?', [req.user.id]);
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json({ user: sanitizeUser(user) });
});

// ===================================================
// ADMIN ACCESS CONTROL & GOOGLE ALLOWLIST (ADMIN ONLY)
// ===================================================
app.get('/api/admin/users', requireAuth, requireRole('ADMIN'), async (_req, res) => {
  const rows = await queryAll('SELECT * FROM users ORDER BY created_at ASC');
  res.json(rows.map(sanitizeUser));
});

app.post('/api/admin/users', requireAuth, requireRole('ADMIN'), async (req, res) => {
  const { name, email, allowedGoogleEmail, role = 'INTERN', department = 'TECH', password, permissions } = req.body || {};
  if (!name || (!email && !allowedGoogleEmail)) {
    return res.status(400).json({ error: 'Name and Google Email ID are required' });
  }
  const cleanEmail = (email || allowedGoogleEmail).trim().toLowerCase();
  const cleanGoogle = (allowedGoogleEmail || email).trim().toLowerCase();

  const existing = await queryOne(
    'SELECT id FROM users WHERE lower(email) = ? OR lower(allowed_google_email) = ?',
    [cleanEmail, cleanGoogle]
  );
  if (existing) {
    return res.status(409).json({ error: 'A user with this email/Google ID already exists' });
  }

  const targetRole = ['ADMIN', 'EMPLOYEE', 'INTERN'].includes(role) ? role : 'INTERN';
  const targetPerms = Array.isArray(permissions) && permissions.length > 0
    ? permissions
    : (ROLE_PRESETS[targetRole] || ROLE_PRESETS.INTERN);

  const id = `u-${Date.now()}`;
  const avatar = name.trim().charAt(0).toUpperCase();
  const passwordHash = bcrypt.hashSync(password || process.env.DEFAULT_MEMBER_PASSWORD || 'member123', 10);

  await execute(
    `INSERT INTO users (id, name, email, password_hash, role, department, performance_rate, score, avatar, avatar_bg, allowed_google_email, login_enabled, permissions_json)
     VALUES (?, ?, ?, ?, ?, ?, 0, 0, ?, 'bg-indigo-600', ?, 1, ?)`,
    [id, name.trim(), cleanEmail, passwordHash, targetRole, department.toUpperCase(), avatar, cleanGoogle, JSON.stringify(targetPerms)]
  );

  if (targetRole !== 'ADMIN') {
    await execute(
      `INSERT INTO attendance (id, name, user_id, department, status, check_in, notes)
       VALUES (?, ?, ?, ?, 'ABSENT', '-', 'Authorized user')`,
      [`att-${Date.now()}`, name.trim(), id, department.toUpperCase()]
    );
  }

  await logAudit({
    actor: req.user,
    action: 'ACCESS_USER_CREATED',
    entityType: 'AUTH',
    entityId: id,
    details: `Authorized ${name} (${targetRole}) with Google ID ${cleanGoogle}`
  });
  broadcastEvent('data_changed', { entity: 'users' });

  const created = await queryOne('SELECT * FROM users WHERE id = ?', [id]);
  res.status(201).json(sanitizeUser(created));
});

app.patch('/api/admin/users/:id/access', requireAuth, requireRole('ADMIN'), async (req, res) => {
  const { id } = req.params;
  const existing = await queryOne('SELECT * FROM users WHERE id = ?', [id]);
  if (!existing) return res.status(404).json({ error: 'User not found' });

  const { role, department, allowedGoogleEmail, loginEnabled, permissions } = req.body || {};
  const nextRole = role && ['ADMIN', 'EMPLOYEE', 'INTERN'].includes(role) ? role : existing.role;
  const nextDept = department !== undefined && String(department).trim()
    ? String(department).trim().toUpperCase()
    : existing.department;
  const nextGoogle = allowedGoogleEmail !== undefined ? allowedGoogleEmail.trim().toLowerCase() : existing.allowed_google_email;
  const nextEnabled = loginEnabled !== undefined ? (loginEnabled ? 1 : 0) : existing.login_enabled;
  const nextPerms = Array.isArray(permissions)
    ? JSON.stringify(nextRole === 'ADMIN' ? ALL_PERMISSIONS : permissions)
    : existing.permissions_json;

  // If Google email changed, clear bound google_sub so the new authorized Google ID can bind
  const clearSub = nextGoogle !== existing.allowed_google_email ? '' : existing.google_sub;

  await execute(
    `UPDATE users SET role = ?, department = ?, allowed_google_email = ?, google_sub = ?, login_enabled = ?, permissions_json = ? WHERE id = ?`,
    [nextRole, nextDept, nextGoogle, clearSub, nextEnabled, nextPerms, id]
  );

  if (nextDept !== existing.department) {
    await execute(`UPDATE attendance SET department = ? WHERE user_id = ?`, [nextDept, id]);
  }

  await logAudit({
    actor: req.user,
    action: 'ACCESS_UPDATED',
    entityType: 'AUTH',
    entityId: id,
    details: `Updated ${existing.name}: role=${nextRole}, google=${nextGoogle}, login=${nextEnabled ? 'ON' : 'OFF'}`
  });
  broadcastEvent('data_changed', { entity: 'users' });

  const updated = await queryOne('SELECT * FROM users WHERE id = ?', [id]);
  res.json(sanitizeUser(updated));
});

app.delete('/api/admin/users/:id', requireAuth, requireRole('ADMIN'), async (req, res) => {
  const { id } = req.params;
  if (id === req.user.id) {
    return res.status(400).json({ error: 'You cannot delete your own Admin account' });
  }
  const existing = await queryOne('SELECT * FROM users WHERE id = ?', [id]);
  if (!existing) return res.status(404).json({ error: 'User not found' });

  await execute('DELETE FROM users WHERE id = ?', [id]);
  await execute('DELETE FROM attendance WHERE user_id = ? OR lower(name) = lower(?)', [id, existing.name]);
  await logAudit({
    actor: req.user,
    action: 'ACCESS_USER_REVOKED',
    entityType: 'AUTH',
    entityId: id,
    details: `Revoked & deleted ${existing.name} (${existing.allowed_google_email || existing.email})`
  });
  broadcastEvent('data_changed', { entity: 'users' });
  res.json({ ok: true });
});

// ===================================================
// INITIAL BOOTSTRAP (All Dashboard Data)
// ===================================================
app.get('/api/dashboard/bootstrap', requireAuth, async (req, res) => {
  const canViewAudit = req.user.role === 'ADMIN' || req.user.permissions?.includes('view_audit');
  const canReviewTimeOff = req.user.role === 'ADMIN' || req.user.permissions?.includes('approve_timeoff');
  const canManageAttendance = req.user.role === 'ADMIN' || req.user.permissions?.includes('manage_attendance');
  const isAdmin = req.user.role === 'ADMIN';
  await syncDailyAttendanceRollover();
  checkAndSendDueTaskReminders().catch(() => { });
  const [members, tasks, postRows, postSheetColumns, timeOffRows, reelRows, clientRows, attendanceRows, attendanceLogsRows, auditLogs, eventRows, adRows, dailyRows, funnelRows, acqRows, salaries, devProjectRows, videoCallRows, participantRows, notificationRows] = await Promise.all([
    getAllMembersWithTasks(),
    getAllTasksFormatted(),
    queryAll('SELECT * FROM posts ORDER BY created_at DESC'),
    queryAll('SELECT id, label, sort_order AS "sortOrder" FROM post_sheet_columns ORDER BY sort_order ASC, created_at ASC'),
    canReviewTimeOff
      ? queryAll('SELECT * FROM time_off ORDER BY created_at DESC')
      : queryAll('SELECT * FROM time_off WHERE user_id = ? OR lower(user_name) = lower(?) ORDER BY created_at DESC', [req.user.id, req.user.name]),
    queryAll('SELECT * FROM reels ORDER BY created_at DESC'),
    queryAll('SELECT * FROM clients ORDER BY created_at DESC'),
    canManageAttendance
      ? queryAll('SELECT * FROM attendance ORDER BY id ASC')
      : queryAll('SELECT * FROM attendance WHERE user_id = ? OR lower(name) = lower(?) ORDER BY id ASC', [req.user.id, req.user.name]),
    canManageAttendance
      ? queryAll('SELECT * FROM attendance_logs ORDER BY date DESC, member_name ASC LIMIT 250')
      : queryAll('SELECT * FROM attendance_logs WHERE lower(member_name) = lower(?) ORDER BY date DESC, member_name ASC LIMIT 120', [req.user.name]),
    canViewAudit ? queryAll('SELECT * FROM audit_logs ORDER BY id DESC LIMIT 25') : Promise.resolve([]),
    queryAll('SELECT * FROM calendar_events ORDER BY event_date ASC, id DESC'),
    queryAll('SELECT * FROM ad_campaigns ORDER BY start_date DESC, id DESC'),
    queryAll('SELECT * FROM ad_daily_logs ORDER BY date ASC, id ASC'),
    queryAll('SELECT * FROM ad_funnel_rows ORDER BY id ASC'),
    queryAll('SELECT * FROM app_acquisition_logs ORDER BY date ASC, id ASC'),
    isAdmin ? getSalariesForMonth(getCurrentMonthKey()) : Promise.resolve([]),
    queryAll('SELECT * FROM dev_projects ORDER BY updated_at DESC, id ASC'),
    queryAll('SELECT * FROM video_calls ORDER BY created_at DESC LIMIT 50'),
    queryAll('SELECT * FROM meeting_participants ORDER BY joined_at DESC LIMIT 200'),
    queryAll('SELECT * FROM notifications WHERE user_id = ? OR lower(user_name) = lower(?) ORDER BY created_at DESC LIMIT 30', [req.user.id, req.user.name])
  ]);

  const participantsByRoom = new Map();
  participantRows.forEach((p) => {
    if (!participantsByRoom.has(p.room_name)) participantsByRoom.set(p.room_name, []);
    participantsByRoom.get(p.room_name).push({
      id: p.id,
      roomName: p.room_name,
      participantName: p.participant_name,
      participantEmail: p.participant_email || '',
      joinedAt: p.joined_at || '',
      leftAt: p.left_at || ''
    });
  });

  res.json({
    members,
    tasks,
    posts: postRows.map(formatPost),
    postSheetColumns,
    timeOff: timeOffRows.map(formatTimeOff),
    reels: reelRows.map(formatReel),
    clients: clientRows.map(formatClient),
    attendance: attendanceRows.map(formatAttendance),
    attendanceLogs: attendanceLogsRows.map((l) => ({
      id: l.id,
      attendanceId: l.attendance_id,
      name: l.member_name,
      department: l.department,
      date: l.date,
      status: l.status,
      checkIn: l.check_in || '-',
      checkOut: l.check_out || '-'
    })),
    auditLogs,
    calendarEvents: eventRows.map(formatCalendarEvent),
    adCampaigns: adRows.map(formatAdCampaign),
    adDailyLogs: dailyRows.map(formatDailyLog),
    adFunnelRows: funnelRows.map(formatFunnelRow),
    appAcquisitionLogs: acqRows.map(formatAcquisitionRow),
    salaries,
    devProjects: devProjectRows.map(formatDevProject),
    meetings: videoCallRows.map((v) => formatVideoCall(v, participantsByRoom.get(v.room_name) || [])),
    notifications: notificationRows.map((n) => ({
      id: n.id,
      userId: n.user_id,
      userName: n.user_name,
      title: n.title,
      message: n.message,
      link: n.link || '',
      isRead: Boolean(n.is_read),
      createdAt: n.created_at
    }))
  });
});

// ===================================================
// TEAM MEMBERS
// ===================================================
app.get('/api/members', requireAuth, async (_req, res) => {
  res.json(await getAllMembersWithTasks());
});

app.post('/api/members', requireAuth, requireRole('ADMIN'), async (req, res) => {
  const { name, email, allowedGoogleEmail, department = 'TECH', role = 'INTERN', avatarBg = 'bg-indigo-600', password, permissions } = req.body || {};
  if (!name || !email) {
    return res.status(400).json({ error: 'Name and email are required' });
  }
  const cleanEmail = email.trim().toLowerCase();
  const cleanGoogle = (allowedGoogleEmail || cleanEmail).trim().toLowerCase();
  const existing = await queryOne(
    'SELECT id FROM users WHERE lower(email) = lower(?) OR lower(allowed_google_email) = lower(?)',
    [cleanEmail, cleanGoogle]
  );
  if (existing) {
    return res.status(409).json({ error: 'A member with this email already exists' });
  }

  const id = `m-${Date.now()}`;
  const avatar = name.trim().charAt(0).toUpperCase();
  const passwordHash = bcrypt.hashSync(password || process.env.DEFAULT_MEMBER_PASSWORD || 'member123', 10);
  const deptUpper = String(department || 'TECH').toUpperCase();
  const targetRole = ['EMPLOYEE', 'INTERN'].includes(role) ? role : 'INTERN';
  const parsedRoles = parseWorkRoles(deptUpper);
  const targetPerms = Array.isArray(permissions) && permissions.length > 0
    ? permissions
    : (getCombinedPermissionsForRoles(parsedRoles).length > 0
      ? getCombinedPermissionsForRoles(parsedRoles)
      : (ROLE_PRESETS[targetRole] || ROLE_PRESETS.INTERN));

  await execute(
    `INSERT INTO users (id, name, email, password_hash, role, department, performance_rate, score, avatar, avatar_bg, allowed_google_email, login_enabled, permissions_json)
     VALUES (?, ?, ?, ?, ?, ?, 0, 0, ?, ?, ?, 1, ?)`,
    [id, name.trim(), cleanEmail, passwordHash, targetRole, deptUpper, avatar, avatarBg, cleanGoogle, JSON.stringify(targetPerms)]
  );

  await execute(
    `INSERT INTO attendance (id, name, user_id, department, status, check_in, notes)
     VALUES (?, ?, ?, ?, 'ABSENT', '-', 'New member')`,
    [`att-${Date.now()}`, name.trim(), id, deptUpper]
  );

  await logAudit({ actor: req.user, action: 'MEMBER_CREATED', entityType: 'MEMBER', entityId: id, details: `Added ${name} (${department})` });
  broadcastEvent('data_changed', { entity: 'members' });

  const all = await getAllMembersWithTasks();
  res.status(201).json(all.find((m) => m.id === id));
});

app.delete('/api/members/:id', requireAuth, requireRole('ADMIN'), async (req, res) => {
  const { id } = req.params;
  const user = await queryOne('SELECT * FROM users WHERE id = ?', [id]);
  if (!user) return res.status(404).json({ error: 'Member not found' });

  await execute('DELETE FROM users WHERE id = ?', [id]);
  await execute('DELETE FROM attendance WHERE user_id = ? OR lower(name) = lower(?)', [id, user.name]);

  await logAudit({ actor: req.user, action: 'MEMBER_DELETED', entityType: 'MEMBER', entityId: id, details: `Removed ${user.name}` });
  broadcastEvent('data_changed', { entity: 'members' });
  res.json({ ok: true });
});

// ===================================================
// TASKS KANBAN & CHATS
// ===================================================
app.get('/api/tasks', requireAuth, async (_req, res) => {
  res.json(await getAllTasksFormatted());
});

app.post('/api/tasks', requireAuth, requirePermission('manage_tasks'), async (req, res) => {
  const b = req.body || {};
  const assigneesList = Array.isArray(b.assignees)
    ? b.assignees.map((s) => String(s).trim()).filter(Boolean)
    : b.assignee
      ? String(b.assignee).split(',').map((s) => s.trim()).filter(Boolean)
      : [];
  const primaryAssignee = assigneesList.join(', ') || b.assignee || '';
  if (!b.title || !primaryAssignee) {
    return res.status(400).json({ error: 'Title and at least one assignee are required' });
  }
  const id = b.id || `SYN-T${Date.now()}`;
  const code = b.code || `SYN${Math.floor(100 + Math.random() * 900)}`;
  const column = b.column || 'PENDING';
  const statusBadge = b.statusBadge || (column === 'COMPLETED' ? 'COMPLETE' : column === 'WORKING' ? 'IN PROGRESS' : 'PENDING');

  const firstAssignee = assigneesList[0] || primaryAssignee;
  const assigneeUser = await queryOne('SELECT id FROM users WHERE lower(name) = lower(?)', [firstAssignee]);

  await execute(
    `INSERT INTO tasks (
      id, code, title, assignee, assignee_id, assignees_json, column_name, priority, category, platform, type,
      scheduled_date, scheduled_time, start_date, end_date, edit_status, review_status, status_badge,
      raw_asset_url, final_output_url, admin_notes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id, code, b.title, primaryAssignee, assigneeUser?.id || null, JSON.stringify(assigneesList),
      column, b.priority || 'MEDIUM', b.category || 'GENERAL', b.platform || 'INSTAGRAM', b.type || 'REEL',
      b.scheduledDate || b.endDate || '', b.scheduledTime || 'TBA',
      b.startDate || '', b.endDate || b.scheduledDate || '',
      b.editStatus || 'IN QUEUE', b.reviewStatus || 'PENDING', statusBadge,
      b.rawAssetUrl || '', b.finalOutputUrl || '', b.adminNotes || ''
    ]
  );

  await logAudit({ actor: req.user, action: 'TASK_CREATED', entityType: 'TASK', entityId: id, details: `${code}: ${b.title} -> ${primaryAssignee}` });
  broadcastEvent('data_changed', { entity: 'tasks' });
  checkAndSendDueTaskReminders(true).catch(() => {});

  const row = await queryOne('SELECT * FROM tasks WHERE id = ?', [id]);
  res.status(201).json(await formatTask(row));
});

app.patch('/api/tasks/:id', requireAuth, async (req, res) => {
  const { id } = req.params;
  const existing = await queryOne('SELECT * FROM tasks WHERE id = ?', [id]);
  if (!existing) return res.status(404).json({ error: 'Task not found' });

  const b = req.body || {};
  const column = b.column ?? existing.column_name;
  const statusBadge = b.statusBadge ?? (column === 'COMPLETED' ? 'COMPLETE' : column === 'WORKING' ? 'IN PROGRESS' : 'PENDING');

  const existingAssignees = parseTaskAssignees(existing);
  const nextAssignees = Array.isArray(b.assignees)
    ? b.assignees.map((s) => String(s).trim()).filter(Boolean)
    : b.assignee !== undefined
      ? String(b.assignee).split(',').map((s) => s.trim()).filter(Boolean)
      : existingAssignees;
  const nextAssigneeStr = nextAssignees.join(', ') || b.assignee || existing.assignee;
  const nextEndDate = b.endDate ?? b.scheduledDate ?? existing.end_date;
  const resetReminder = nextEndDate !== existing.end_date ? '' : (existing.due_reminder_sent_at || '');

  await execute(
    `UPDATE tasks SET
      title = ?, assignee = ?, assignees_json = ?, column_name = ?, priority = ?, category = ?, platform = ?, type = ?,
      scheduled_date = ?, scheduled_time = ?, start_date = ?, end_date = ?, edit_status = ?, review_status = ?, status_badge = ?,
      raw_asset_url = ?, final_output_url = ?, admin_notes = ?, due_reminder_sent_at = ?, updated_at = ?
    WHERE id = ?`,
    [
      b.title ?? existing.title,
      nextAssigneeStr,
      JSON.stringify(nextAssignees),
      column,
      b.priority ?? existing.priority,
      b.category ?? existing.category,
      b.platform ?? existing.platform,
      b.type ?? existing.type,
      b.scheduledDate ?? b.endDate ?? existing.scheduled_date,
      b.scheduledTime ?? existing.scheduled_time,
      b.startDate ?? existing.start_date,
      nextEndDate,
      b.editStatus ?? existing.edit_status,
      b.reviewStatus ?? existing.review_status,
      statusBadge,
      b.rawAssetUrl ?? existing.raw_asset_url,
      b.finalOutputUrl ?? existing.final_output_url,
      b.adminNotes ?? existing.admin_notes,
      resetReminder,
      new Date().toISOString(),
      id
    ]
  );

  await logAudit({ actor: req.user, action: 'TASK_UPDATED', entityType: 'TASK', entityId: id, details: `Updated ${existing.code} (${column})` });
  broadcastEvent('data_changed', { entity: 'tasks' });
  checkAndSendDueTaskReminders(true).catch(() => {});

  const updated = await queryOne('SELECT * FROM tasks WHERE id = ?', [id]);
  res.json(await formatTask(updated));
});

app.get('/api/cron/task-reminders', requireAuth, requireRole('ADMIN'), async (_req, res) => {
  const result = await checkAndSendDueTaskReminders(true);
  res.json(result);
});

app.patch('/api/tasks/:id/column', requireAuth, async (req, res) => {
  const { id } = req.params;
  const { column } = req.body || {};
  if (!['PENDING', 'WORKING', 'COMPLETED'].includes(column)) {
    return res.status(400).json({ error: 'Invalid column' });
  }
  const existing = await queryOne('SELECT * FROM tasks WHERE id = ?', [id]);
  if (!existing) return res.status(404).json({ error: 'Task not found' });

  const statusBadge = column === 'COMPLETED' ? 'COMPLETE' : column === 'WORKING' ? 'IN PROGRESS' : 'PENDING';
  await execute(
    `UPDATE tasks SET column_name = ?, status_badge = ?, updated_at = ? WHERE id = ?`,
    [column, statusBadge, new Date().toISOString(), id]
  );

  await logAudit({ actor: req.user, action: 'TASK_MOVED', entityType: 'TASK', entityId: id, details: `${existing.code} moved to ${column}` });
  broadcastEvent('data_changed', { entity: 'tasks' });

  const updated = await queryOne('SELECT * FROM tasks WHERE id = ?', [id]);
  res.json(await formatTask(updated));
});

app.delete('/api/tasks/:id', requireAuth, requirePermission('manage_tasks'), async (req, res) => {
  const { id } = req.params;
  const existing = await queryOne('SELECT * FROM tasks WHERE id = ?', [id]);
  if (!existing) return res.status(404).json({ error: 'Task not found' });

  await execute('DELETE FROM tasks WHERE id = ?', [id]);
  await logAudit({ actor: req.user, action: 'TASK_DELETED', entityType: 'TASK', entityId: id, details: `Deleted ${existing.code}: ${existing.title}` });
  broadcastEvent('data_changed', { entity: 'tasks' });
  res.json({ ok: true });
});

app.post('/api/tasks/:id/chats', requireAuth, async (req, res) => {
  const { id } = req.params;
  const { text, sender, time } = req.body || {};
  if (!text || !text.trim()) return res.status(400).json({ error: 'Message text is required' });

  const existing = await queryOne('SELECT * FROM tasks WHERE id = ?', [id]);
  if (!existing) return res.status(404).json({ error: 'Task not found' });

  const msgSender = sender || req.user.name;
  const msgTime = time || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  await execute(
    `INSERT INTO task_chats (task_id, sender, sender_id, text, time) VALUES (?, ?, ?, ?, ?)`,
    [id, msgSender, req.user.id, text.trim(), msgTime]
  );

  await logAudit({ actor: req.user, action: 'TASK_CHAT', entityType: 'TASK', entityId: id, details: `${msgSender} commented on ${existing.code}` });
  broadcastEvent('data_changed', { entity: 'tasks' });

  res.status(201).json({ sender: msgSender, text: text.trim(), time: msgTime });
});

// ===================================================
// POST TRACKER
// ===================================================
app.get('/api/posts', requireAuth, async (req, res) => {
  const { hasPage, page, limit, offset } = parsePagination(req.query, 25, 100);
  const company = req.query.company && req.query.company !== 'ALL' && req.query.company !== 'All' ? String(req.query.company).trim() : '';
  const search = req.query.search ? String(req.query.search).trim().toLowerCase() : '';

  const where = [];
  const params = [];
  if (company) {
    where.push('lower(company) = lower(?)');
    params.push(company);
  }
  if (search) {
    where.push('(lower(company) LIKE ? OR lower(content_id) LIKE ? OR lower(title) LIKE ? OR lower(assigned_to) LIKE ? OR lower(client_remarks) LIKE ?)');
    const like = `%${search}%`;
    params.push(like, like, like, like, like);
  }
  const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';

  if (!hasPage) {
    const rows = await queryAll(`SELECT * FROM posts ${whereSql} ORDER BY created_at DESC`, params);
    return res.json(rows.map(formatPost));
  }

  const [countRow, rows] = await Promise.all([
    queryOne(`SELECT COUNT(*) AS cnt FROM posts ${whereSql}`, params),
    queryAll(`SELECT * FROM posts ${whereSql} ORDER BY created_at DESC LIMIT ? OFFSET ?`, [...params, limit, offset])
  ]);
  return res.json(buildPaginatedResponse(rows.map(formatPost), countRow?.cnt, page, limit));
});

app.post('/api/posts', requireAuth, requirePermission('manage_posts'), async (req, res) => {
  const b = req.body || {};
  if (!b.blank && !b.company && !b.title) return res.status(400).json({ error: 'Company or title is required' });

  const id = b.id || `p-${Date.now()}`;
  const extraColsJson = JSON.stringify(b.extraCols && typeof b.extraCols === 'object' ? b.extraCols : {});
  await execute(
    `INSERT INTO posts (id, date, day_label, badge, company, content_id, title, time, type, assigned_to, status, live_link, posted_link, client_remarks, extra_cols_json)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      b.date ?? '',
      b.dayLabel ?? (b.blank ? '' : 'MONDAY, 15-06-2026'),
      b.badge ?? (b.blank ? '' : 'JUNE-26'),
      b.company ?? (b.blank ? '' : 'Brand'),
      b.contentId ?? (b.blank ? '' : `SYN${Math.floor(10 + Math.random() * 90)}`),
      b.title ?? (b.blank ? '' : `${b.type || 'POST'} for ${b.company || 'Brand'}`),
      b.time ?? (b.blank ? '' : '11:00 AM'),
      b.type ?? (b.blank ? '' : 'STATIC POST'),
      b.assignedTo ?? (b.blank ? '' : 'Kanan'),
      b.status ?? (b.blank ? '' : 'SCHEDULED'),
      b.liveLink ?? '',
      b.postedLink ?? '',
      b.clientRemarks ?? '',
      extraColsJson
    ]
  );

  await logAudit({ actor: req.user, action: 'POST_SCHEDULED', entityType: 'POST', entityId: id, details: `${b.company || 'Blank row'}: ${b.title || b.contentId || id}` });
  broadcastEvent('data_changed', { entity: 'posts' });

  const created = await queryOne('SELECT * FROM posts WHERE id = ?', [id]);
  res.status(201).json(formatPost(created));
});

app.patch('/api/posts/:id', requireAuth, requirePermission('manage_posts'), async (req, res) => {
  const { id } = req.params;
  const existing = await queryOne('SELECT * FROM posts WHERE id = ?', [id]);
  if (!existing) return res.status(404).json({ error: 'Post not found' });

  const b = req.body || {};
  let currentExtra = {};
  try {
    currentExtra = existing.extra_cols_json ? JSON.parse(existing.extra_cols_json) : {};
  } catch {
    currentExtra = {};
  }
  const nextExtra = b.extraCols && typeof b.extraCols === 'object'
    ? { ...currentExtra, ...b.extraCols }
    : currentExtra;

  await execute(
    `UPDATE posts SET
      date = ?,
      day_label = ?,
      badge = ?,
      company = ?,
      content_id = ?,
      title = ?,
      time = ?,
      type = ?,
      assigned_to = ?,
      status = ?,
      live_link = ?,
      posted_link = ?,
      client_remarks = ?,
      extra_cols_json = ?
     WHERE id = ?`,
    [
      b.date !== undefined ? b.date : existing.date,
      b.dayLabel !== undefined ? b.dayLabel : existing.day_label,
      b.badge !== undefined ? b.badge : existing.badge,
      b.company !== undefined ? b.company : existing.company,
      b.contentId !== undefined ? b.contentId : existing.content_id,
      b.title !== undefined ? b.title : existing.title,
      b.time !== undefined ? b.time : existing.time,
      b.type !== undefined ? b.type : existing.type,
      b.assignedTo !== undefined ? b.assignedTo : existing.assigned_to,
      b.status !== undefined ? b.status : existing.status,
      b.liveLink !== undefined ? b.liveLink : existing.live_link,
      b.postedLink !== undefined ? b.postedLink : (existing.posted_link || ''),
      b.clientRemarks !== undefined ? b.clientRemarks : (existing.client_remarks || ''),
      JSON.stringify(nextExtra),
      id
    ]
  );

  await logAudit({ actor: req.user, action: 'POST_UPDATED', entityType: 'POST', entityId: id, details: `Updated post ${b.contentId || existing.content_id}` });
  broadcastEvent('data_changed', { entity: 'posts' });

  const updated = await queryOne('SELECT * FROM posts WHERE id = ?', [id]);
  res.json(formatPost(updated));
});

app.post('/api/post-sheet/columns', requireAuth, requirePermission('manage_posts'), async (req, res) => {
  const { label } = req.body || {};
  const cleanLabel = String(label || '').trim();
  if (!cleanLabel) return res.status(400).json({ error: 'Column name is required' });

  const id = `col_${Date.now()}`;
  const countRow = await queryOne('SELECT COUNT(*) AS cnt FROM post_sheet_columns');
  const sortOrder = Number(countRow?.cnt || 0) + 1;

  await execute(
    `INSERT INTO post_sheet_columns (id, label, sort_order) VALUES (?, ?, ?)`,
    [id, cleanLabel, sortOrder]
  );

  await logAudit({ actor: req.user, action: 'POST_SHEET_COL_ADDED', entityType: 'POST', entityId: id, details: `Added column "${cleanLabel}"` });
  broadcastEvent('data_changed', { entity: 'posts' });

  res.status(201).json({ id, label: cleanLabel, sortOrder });
});

app.delete('/api/post-sheet/columns/:id', requireAuth, requirePermission('manage_posts'), async (req, res) => {
  const { id } = req.params;
  await execute('DELETE FROM post_sheet_columns WHERE id = ?', [id]);
  await logAudit({ actor: req.user, action: 'POST_SHEET_COL_DELETED', entityType: 'POST', entityId: id, details: `Deleted column ${id}` });
  broadcastEvent('data_changed', { entity: 'posts' });
  res.json({ ok: true });
});

app.delete('/api/posts/:id', requireAuth, requirePermission('manage_posts'), async (req, res) => {
  const { id } = req.params;
  await execute('DELETE FROM posts WHERE id = ?', [id]);
  await logAudit({ actor: req.user, action: 'POST_DELETED', entityType: 'POST', entityId: id, details: `Deleted post ${id}` });
  broadcastEvent('data_changed', { entity: 'posts' });
  res.json({ ok: true });
});

// ===================================================
// TIME OFF REQUESTS
// ===================================================
app.get('/api/timeoff', requireAuth, async (req, res) => {
  const canReviewTimeOff = req.user.role === 'ADMIN' || req.user.permissions?.includes('approve_timeoff');
  const { hasPage, page, limit, offset } = parsePagination(req.query, 20, 100);
  const whereSql = canReviewTimeOff ? '' : 'WHERE user_id = ? OR lower(user_name) = lower(?)';
  const params = canReviewTimeOff ? [] : [req.user.id, req.user.name];

  if (!hasPage) {
    const rows = await queryAll(`SELECT * FROM time_off ${whereSql} ORDER BY created_at DESC`, params);
    return res.json(rows.map(formatTimeOff));
  }

  const [countRow, rows] = await Promise.all([
    queryOne(`SELECT COUNT(*) AS cnt FROM time_off ${whereSql}`, params),
    queryAll(`SELECT * FROM time_off ${whereSql} ORDER BY created_at DESC LIMIT ? OFFSET ?`, [...params, limit, offset])
  ]);
  return res.json(buildPaginatedResponse(rows.map(formatTimeOff), countRow?.cnt, page, limit));
});

app.post('/api/timeoff', requireAuth, async (req, res) => {
  const b = req.body || {};
  if (!b.from || !b.to || !b.reason) {
    return res.status(400).json({ error: 'From date, to date, and reason are required' });
  }
  const id = `to-${Date.now()}`;
  const canReviewTimeOff = req.user.role === 'ADMIN' || req.user.permissions?.includes('approve_timeoff');
  const userName = (canReviewTimeOff && b.user ? b.user : req.user.name).toUpperCase();
  const initialStatus = canReviewTimeOff ? 'APPROVED' : 'PENDING';
  const reviewedBy = canReviewTimeOff ? req.user.name : null;
  const reviewedAt = canReviewTimeOff ? new Date().toISOString() : null;

  await execute(
    `INSERT INTO time_off (id, user_name, user_id, from_date, to_date, days, reason, status, reviewed_by, reviewed_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, userName, req.user.id, b.from, b.to, Number(b.days) || 1, b.reason, initialStatus, reviewedBy, reviewedAt]
  );

  await logAudit({ actor: req.user, action: 'TIMEOFF_REQUESTED', entityType: 'TIMEOFF', entityId: id, details: `${userName} requested ${b.days} day(s)` });
  broadcastEvent('data_changed', { entity: 'timeOff' });

  const created = await queryOne('SELECT * FROM time_off WHERE id = ?', [id]);
  res.status(201).json(formatTimeOff(created));
});

app.patch('/api/timeoff/:id/status', requireAuth, requirePermission('approve_timeoff'), async (req, res) => {
  const { id } = req.params;
  const { status } = req.body || {};
  if (!['PENDING', 'APPROVED', 'REJECTED'].includes(status)) {
    return res.status(400).json({ error: 'Invalid status' });
  }
  const existing = await queryOne('SELECT * FROM time_off WHERE id = ?', [id]);
  if (!existing) return res.status(404).json({ error: 'Leave request not found' });

  await execute(
    `UPDATE time_off SET status = ?, reviewed_by = ?, reviewed_at = ? WHERE id = ?`,
    [status, req.user.name, new Date().toISOString(), id]
  );

  await logAudit({ actor: req.user, action: 'TIMEOFF_REVIEWED', entityType: 'TIMEOFF', entityId: id, details: `${existing.user_name} leave -> ${status}` });
  broadcastEvent('data_changed', { entity: 'timeOff' });

  const updated = await queryOne('SELECT * FROM time_off WHERE id = ?', [id]);
  res.json(formatTimeOff(updated));
});

// ===================================================
// PRODUCTION HQ (REELS)
// ===================================================
app.get('/api/reels', requireAuth, async (_req, res) => {
  const rows = await queryAll('SELECT * FROM reels ORDER BY created_at DESC');
  res.json(rows.map(formatReel));
});

app.post('/api/reels', requireAuth, requirePermission('manage_production'), async (req, res) => {
  const b = req.body || {};
  if (!b.title || !b.category) return res.status(400).json({ error: 'Title and category are required' });

  const id = b.id || `r-${Date.now()}`;
  const countRow = await queryOne('SELECT COUNT(*) as count FROM reels');
  const count = Number(countRow?.count || 0);

  await execute(
    `INSERT INTO reels (id, idx, title, category, featured, video_link, description)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [id, b.index || count + 1, b.title, b.category, b.featured ? 1 : 0, b.videoLink || '', b.description || '']
  );

  await logAudit({ actor: req.user, action: 'REEL_ADDED', entityType: 'REEL', entityId: id, details: `${b.title} (${b.category})` });
  broadcastEvent('data_changed', { entity: 'reels' });

  const created = await queryOne('SELECT * FROM reels WHERE id = ?', [id]);
  res.status(201).json(formatReel(created));
});

app.delete('/api/reels/:id', requireAuth, requirePermission('manage_production'), async (req, res) => {
  const { id } = req.params;
  const existing = await queryOne('SELECT * FROM reels WHERE id = ?', [id]);
  if (!existing) return res.status(404).json({ error: 'Reel not found' });

  await execute('DELETE FROM reels WHERE id = ?', [id]);
  await logAudit({ actor: req.user, action: 'REEL_DELETED', entityType: 'REEL', entityId: id, details: `Deleted reel ${existing.title}` });
  broadcastEvent('data_changed', { entity: 'reels' });
  res.json({ ok: true });
});

// ===================================================
// BRAND SYNC MATRIX (CLIENTS / PROJECTS)
// ===================================================
app.get('/api/clients', requireAuth, async (_req, res) => {
  const rows = await queryAll('SELECT * FROM clients ORDER BY created_at DESC');
  res.json(rows.map(formatClient));
});

app.post('/api/clients', requireAuth, requirePermission('manage_brandsync'), async (req, res) => {
  const b = req.body || {};
  if (!b.name || !b.type) return res.status(400).json({ error: 'Project name and type are required' });

  const id = b.id || `c-${Date.now()}`;
  await execute(
    `INSERT INTO clients (id, name, type, status, execution_level, est_completion, budget, lead, due)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id, b.name, b.type, b.status || 'IN PREP',
      Number(b.executionLevel) || 10, b.estCompletion || 'EST. TBD',
      b.budget || '$0', b.lead || 'Shash', b.due || ''
    ]
  );

  await logAudit({ actor: req.user, action: 'PROJECT_CREATED', entityType: 'CLIENT', entityId: id, details: `${b.name} (${b.budget})` });
  broadcastEvent('data_changed', { entity: 'clients' });

  const created = await queryOne('SELECT * FROM clients WHERE id = ?', [id]);
  res.status(201).json(formatClient(created));
});

app.post('/api/clients/:id/progress', requireAuth, async (req, res) => {
  const { id } = req.params;
  const existing = await queryOne('SELECT * FROM clients WHERE id = ?', [id]);
  if (!existing) return res.status(404).json({ error: 'Client project not found' });

  const delta = Number(req.body?.delta ?? 10);
  const nextLevel = Math.min(100, Math.max(0, existing.execution_level + delta));
  const nextStatus = nextLevel === 100 ? 'COMPLETED' : 'ACTIVE';

  await execute(
    `UPDATE clients SET execution_level = ?, status = ?, updated_at = ? WHERE id = ?`,
    [nextLevel, nextStatus, new Date().toISOString(), id]
  );

  await logAudit({ actor: req.user, action: 'PROJECT_PROGRESS', entityType: 'CLIENT', entityId: id, details: `${existing.name} -> ${nextLevel}%` });
  broadcastEvent('data_changed', { entity: 'clients' });

  const updated = await queryOne('SELECT * FROM clients WHERE id = ?', [id]);
  res.json(formatClient(updated));
});

app.post('/api/clients/:id/deliver', requireAuth, requirePermission('manage_brandsync'), async (req, res) => {
  const { id } = req.params;
  const existing = await queryOne('SELECT * FROM clients WHERE id = ?', [id]);
  if (!existing) return res.status(404).json({ error: 'Client project not found' });

  const isUndo = existing.status === 'DELIVERED';
  const nextStatus = isUndo ? 'ACTIVE' : 'DELIVERED';
  const nextLevel = isUndo ? existing.execution_level : 100;

  await execute(
    `UPDATE clients SET execution_level = ?, status = ?, updated_at = ? WHERE id = ?`,
    [nextLevel, nextStatus, new Date().toISOString(), id]
  );

  await logAudit({
    actor: req.user,
    action: isUndo ? 'PROJECT_UNDELIVERED' : 'PROJECT_DELIVERED',
    entityType: 'CLIENT',
    entityId: id,
    details: isUndo ? `${existing.name} reverted to ACTIVE` : `${existing.name} marked DELIVERED`
  });
  broadcastEvent('data_changed', { entity: 'clients' });

  const updated = await queryOne('SELECT * FROM clients WHERE id = ?', [id]);
  res.json(formatClient(updated));
});

app.patch('/api/clients/:id', requireAuth, requirePermission('manage_brandsync'), async (req, res) => {
  const { id } = req.params;
  const existing = await queryOne('SELECT * FROM clients WHERE id = ?', [id]);
  if (!existing) return res.status(404).json({ error: 'Client project not found' });

  const b = req.body || {};
  const nextLevel = b.executionLevel !== undefined ? Math.min(100, Math.max(0, Number(b.executionLevel))) : existing.execution_level;
  await execute(
    `UPDATE clients SET name = ?, type = ?, status = ?, execution_level = ?, est_completion = ?, budget = ?, lead = ?, due = ?, updated_at = ? WHERE id = ?`,
    [
      b.name ?? existing.name,
      b.type ?? existing.type,
      b.status ?? existing.status,
      nextLevel,
      b.estCompletion ?? existing.est_completion,
      b.budget ?? existing.budget,
      b.lead ?? existing.lead,
      b.due ?? existing.due,
      new Date().toISOString(),
      id
    ]
  );

  await logAudit({ actor: req.user, action: 'PROJECT_UPDATED', entityType: 'CLIENT', entityId: id, details: `Updated ${b.name ?? existing.name}` });
  broadcastEvent('data_changed', { entity: 'clients' });

  const updated = await queryOne('SELECT * FROM clients WHERE id = ?', [id]);
  res.json(formatClient(updated));
});

app.delete('/api/clients/:id', requireAuth, requirePermission('manage_brandsync'), async (req, res) => {
  const { id } = req.params;
  const existing = await queryOne('SELECT * FROM clients WHERE id = ?', [id]);
  if (!existing) return res.status(404).json({ error: 'Client project not found' });

  await execute('DELETE FROM clients WHERE id = ?', [id]);
  await logAudit({ actor: req.user, action: 'PROJECT_DELETED', entityType: 'CLIENT', entityId: id, details: `Deleted ${existing.name}` });
  broadcastEvent('data_changed', { entity: 'clients' });
  res.json({ ok: true });
});

// ===================================================
// ATTENDANCE HQ
// ===================================================
app.get('/api/attendance', requireAuth, async (req, res) => {
  await syncDailyAttendanceRollover();
  checkAndSendDueTaskReminders().catch(() => { });
  const canManageAttendance = req.user.role === 'ADMIN' || req.user.permissions?.includes('manage_attendance');
  const rows = canManageAttendance
    ? await queryAll('SELECT * FROM attendance ORDER BY id ASC')
    : await queryAll('SELECT * FROM attendance WHERE user_id = ? OR lower(name) = lower(?) ORDER BY id ASC', [req.user.id, req.user.name]);
  res.json(rows.map(formatAttendance));
});

app.patch('/api/attendance/:id/status', requireAuth, requirePermission('manage_attendance'), async (req, res) => {
  const { id } = req.params;
  const { status } = req.body || {};
  if (!['PRESENT', 'ON LEAVE', 'ABSENT'].includes(status)) {
    return res.status(400).json({ error: 'Invalid attendance status' });
  }
  const existing = await queryOne('SELECT * FROM attendance WHERE id = ?', [id]);
  if (!existing) return res.status(404).json({ error: 'Attendance record not found' });

  const checkIn = status === 'PRESENT'
    ? new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : '-';

  await execute(
    `UPDATE attendance SET status = ?, check_in = ?, updated_at = ? WHERE id = ?`,
    [status, checkIn, new Date().toISOString(), id]
  );

  await logAudit({ actor: req.user, action: 'ATTENDANCE_UPDATED', entityType: 'ATTENDANCE', entityId: id, details: `${existing.name} marked ${status}` });
  broadcastEvent('data_changed', { entity: 'attendance' });

  const updated = await queryOne('SELECT * FROM attendance WHERE id = ?', [id]);
  res.json(formatAttendance(updated));
});

app.post('/api/attendance/mark', requireAuth, async (req, res) => {
  await syncDailyAttendanceRollover();
  checkAndSendDueTaskReminders().catch(() => { });
  const canManageAttendance = req.user.role === 'ADMIN' || req.user.permissions?.includes('manage_attendance');
  const { attendanceId, name, department = '', date, status, action } = req.body || {};
  const isPunchOut = action === 'PUNCH_OUT';
  const isPunchIn = action === 'PUNCH_IN';
  const resolvedStatus = isPunchIn || isPunchOut ? 'PRESENT' : status;

  if (!name || !date || !['PRESENT', 'ON LEAVE', 'ABSENT'].includes(resolvedStatus)) {
    return res.status(400).json({ error: 'Name, valid date, and status are required' });
  }
  const { todayIst, hour: istHour } = getIstNowParts();
  const todayIso = todayIst;
  if (!canManageAttendance) {
    if (name.trim().toLowerCase() !== String(req.user.name || '').trim().toLowerCase()) {
      return res.status(403).json({ error: 'Employees and interns can only mark their own attendance' });
    }
    if (date !== todayIso) {
      return res.status(403).json({ error: 'Only Admin or higher authority can edit past/other dates attendance' });
    }
    if (isPunchIn && istHour < 8) {
      return res.status(403).json({ error: 'Punch In opens at 8:00 AM.' });
    }
    const approvedLeave = await queryOne(
      `SELECT id FROM time_off
       WHERE status = 'APPROVED'
         AND (user_id = ? OR lower(user_name) = lower(?))
         AND from_date <= ? AND to_date >= ?`,
      [req.user.id, req.user.name, date, date]
    );
    const existingLogForDay = await queryOne(
      'SELECT status FROM attendance_logs WHERE lower(member_name) = lower(?) AND date = ?',
      [name.trim(), date]
    );
    if (approvedLeave || existingLogForDay?.status === 'ON LEAVE') {
      return res.status(403).json({ error: 'Attendance is locked because you are on approved leave for this date' });
    }
  }
  const dayOfWeek = new Date(`${date}T12:00:00`).getDay();
  if (dayOfWeek === 0) {
    return res.status(400).json({ error: 'Sunday is a non-working day. Attendance is Monday to Saturday.' });
  }

  const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const nowIso = new Date().toISOString();
  const existingLog = await queryOne(
    'SELECT * FROM attendance_logs WHERE lower(member_name) = lower(?) AND date = ?',
    [name.trim(), date]
  );

  // Enforce one-time Punch In and one-time Punch Out per member per day
  if (isPunchIn && existingLog && existingLog.status === 'PRESENT' && existingLog.check_in && existingLog.check_in !== '-') {
    return res.status(409).json({ error: 'Already punched in for this date. Punch In can only be done once.' });
  }
  if (isPunchOut) {
    if (!existingLog || existingLog.status !== 'PRESENT' || !existingLog.check_in || existingLog.check_in === '-') {
      return res.status(400).json({ error: 'You must Punch In before punching out.' });
    }
    if (existingLog.check_out && existingLog.check_out !== '-') {
      return res.status(409).json({ error: 'Already punched out for this date. Punch Out can only be done once.' });
    }
  }

  let checkIn = '-';
  let checkOut = '-';
  if (isPunchOut) {
    checkIn = existingLog?.check_in && existingLog.check_in !== '-' ? existingLog.check_in : nowTime;
    checkOut = nowTime;
  } else if (resolvedStatus === 'PRESENT') {
    checkIn = !isPunchIn && existingLog?.check_in && existingLog.check_in !== '-' ? existingLog.check_in : nowTime;
    checkOut = isPunchIn ? '-' : (existingLog?.check_out || '-');
  }

  if (existingLog) {
    await execute(
      `UPDATE attendance_logs SET status = ?, check_in = ?, check_out = ?, updated_by = ?, updated_at = ? WHERE id = ?`,
      [resolvedStatus, checkIn, checkOut, req.user.name, nowIso, existingLog.id]
    );
  } else {
    await execute(
      `INSERT INTO attendance_logs (id, attendance_id, member_name, department, date, status, check_in, check_out, updated_by, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [`al-${Date.now()}-${Math.floor(Math.random() * 1000)}`, attendanceId || name.trim(), name.trim(), department, date, resolvedStatus, checkIn, checkOut, req.user.name, nowIso]
    );
  }

  if (date === todayIso && attendanceId) {
    await execute(
      `UPDATE attendance SET status = ?, check_in = ?, check_out = ?, date = ?, updated_at = ? WHERE id = ?`,
      [resolvedStatus, checkIn, checkOut, date, nowIso, attendanceId]
    );
  }

  const auditAction = isPunchOut ? 'ATTENDANCE_PUNCH_OUT' : isPunchIn ? 'ATTENDANCE_PUNCH_IN' : 'ATTENDANCE_MARKED';
  const auditDetail = isPunchOut
    ? `${name} punched out at ${checkOut} (${date})`
    : isPunchIn
      ? `${name} punched in at ${checkIn} (${date})`
      : `${name} -> ${resolvedStatus} (${date})`;
  await logAudit({ actor: req.user, action: auditAction, entityType: 'ATTENDANCE', entityId: name, details: auditDetail });
  broadcastEvent('data_changed', { entity: 'attendance' });
  res.json({ ok: true, name, date, status: resolvedStatus, checkIn, checkOut });
});

// ===================================================
// COMPANY MONITORING: AUDIT LOGS & LIVE ANALYTICS
// ===================================================
app.get('/api/audit-logs', requireAuth, requirePermission('view_audit'), async (req, res) => {
  const { hasPage, page, limit, offset } = parsePagination(req.query, 20, 100);
  const entityType = req.query.entityType && req.query.entityType !== 'ALL' ? String(req.query.entityType).toUpperCase() : '';
  const whereSql = entityType ? 'WHERE upper(entity_type) = ?' : '';
  const params = entityType ? [entityType] : [];

  if (!hasPage) {
    const rows = await queryAll(`SELECT * FROM audit_logs ${whereSql} ORDER BY id DESC LIMIT ?`, [...params, limit]);
    return res.json(rows);
  }

  const [countRow, rows] = await Promise.all([
    queryOne(`SELECT COUNT(*) AS cnt FROM audit_logs ${whereSql}`, params),
    queryAll(`SELECT * FROM audit_logs ${whereSql} ORDER BY id DESC LIMIT ? OFFSET ?`, [...params, limit, offset])
  ]);
  return res.json(buildPaginatedResponse(rows, countRow?.cnt, page, limit));
});

// ===================================================
// TECH DEVELOPMENT TRACKER
// ===================================================
app.get('/api/dev-projects', requireAuth, async (_req, res) => {
  const rows = await queryAll('SELECT * FROM dev_projects ORDER BY updated_at DESC, id ASC');
  res.json(rows.map(formatDevProject));
});

app.post('/api/dev-projects', requireAuth, requirePermission('manage_dev_tracker'), async (req, res) => {
  const b = req.body || {};
  if (!b.brand || !b.projectName) {
    return res.status(400).json({ error: 'Brand and project name are required' });
  }
  const id = b.id || `dev-${Date.now()}`;
  const milestones = Array.isArray(b.milestones) ? b.milestones : [];
  const assignees = Array.isArray(b.assignees)
    ? b.assignees.map((s) => String(s).trim()).filter(Boolean)
    : b.leadDev
      ? String(b.leadDev).split(',').map((s) => s.trim()).filter(Boolean)
      : [];
  const dailyUpdates = Array.isArray(b.dailyUpdates) ? b.dailyUpdates : [];
  const progress = milestones.length > 0
    ? Math.round((milestones.filter((m) => m.done).length / milestones.length) * 100)
    : Math.min(100, Math.max(0, Number(b.progress || 0)));

  await execute(
    `INSERT INTO dev_projects (id, brand, project_name, stage, health, progress, tech_stack, lead_dev, target_date, repo_url, live_url, blockers, milestones_json, assignees_json, daily_updates_json, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      String(b.brand).trim(),
      String(b.projectName).trim(),
      b.stage || 'PLANNING',
      b.health || 'ON TRACK',
      progress,
      b.techStack || '',
      assignees.join(', ') || b.leadDev || '',
      b.targetDate || '',
      b.repoUrl || '',
      b.liveUrl || '',
      b.blockers || '',
      JSON.stringify(milestones),
      JSON.stringify(assignees),
      JSON.stringify(dailyUpdates),
      new Date().toISOString()
    ]
  );

  await logAudit({ actor: req.user, action: 'DEV_PROJECT_CREATED', entityType: 'DEV_PROJECT', entityId: id, details: `${b.brand}: ${b.projectName}` });
  broadcastEvent('data_changed', { entity: 'devProjects' });

  const created = await queryOne('SELECT * FROM dev_projects WHERE id = ?', [id]);
  res.status(201).json(formatDevProject(created));
});

app.patch('/api/dev-projects/:id', requireAuth, requirePermission('manage_dev_tracker'), async (req, res) => {
  const { id } = req.params;
  const existing = await queryOne('SELECT * FROM dev_projects WHERE id = ?', [id]);
  if (!existing) return res.status(404).json({ error: 'Development project not found' });

  const b = req.body || {};
  let nextMilestones = [];
  try {
    nextMilestones = existing.milestones_json ? JSON.parse(existing.milestones_json) : [];
  } catch {
    nextMilestones = [];
  }
  if (Array.isArray(b.milestones)) {
    nextMilestones = b.milestones;
  }

  let nextAssignees = [];
  try {
    nextAssignees = existing.assignees_json ? JSON.parse(existing.assignees_json) : [];
  } catch {
    nextAssignees = [];
  }
  if (Array.isArray(b.assignees)) {
    nextAssignees = b.assignees.map((s) => String(s).trim()).filter(Boolean);
  }

  let nextUpdates = [];
  try {
    nextUpdates = existing.daily_updates_json ? JSON.parse(existing.daily_updates_json) : [];
  } catch {
    nextUpdates = [];
  }
  if (Array.isArray(b.dailyUpdates)) {
    nextUpdates = b.dailyUpdates;
  }

  const nextProgress = b.progress !== undefined
    ? Math.min(100, Math.max(0, Number(b.progress)))
    : nextMilestones.length > 0
      ? Math.round((nextMilestones.filter((m) => m.done).length / nextMilestones.length) * 100)
      : Number(existing.progress || 0);

  await execute(
    `UPDATE dev_projects SET
      brand = ?, project_name = ?, stage = ?, health = ?, progress = ?,
      tech_stack = ?, lead_dev = ?, target_date = ?, repo_url = ?, live_url = ?,
      blockers = ?, milestones_json = ?, assignees_json = ?, daily_updates_json = ?, updated_at = ?
     WHERE id = ?`,
    [
      b.brand !== undefined ? b.brand : existing.brand,
      b.projectName !== undefined ? b.projectName : existing.project_name,
      b.stage !== undefined ? b.stage : existing.stage,
      b.health !== undefined ? b.health : existing.health,
      nextProgress,
      b.techStack !== undefined ? b.techStack : existing.tech_stack,
      Array.isArray(b.assignees) ? nextAssignees.join(', ') : (b.leadDev !== undefined ? b.leadDev : existing.lead_dev),
      b.targetDate !== undefined ? b.targetDate : existing.target_date,
      b.repoUrl !== undefined ? b.repoUrl : existing.repo_url,
      b.liveUrl !== undefined ? b.liveUrl : existing.live_url,
      b.blockers !== undefined ? b.blockers : existing.blockers,
      JSON.stringify(nextMilestones),
      JSON.stringify(nextAssignees),
      JSON.stringify(nextUpdates),
      new Date().toISOString(),
      id
    ]
  );

  await logAudit({ actor: req.user, action: 'DEV_PROJECT_UPDATED', entityType: 'DEV_PROJECT', entityId: id, details: `${b.brand || existing.brand}: ${nextProgress}% (${b.stage || existing.stage})` });
  broadcastEvent('data_changed', { entity: 'devProjects' });

  const updated = await queryOne('SELECT * FROM dev_projects WHERE id = ?', [id]);
  res.json(formatDevProject(updated));
});

app.post('/api/dev-projects/:id/updates', requireAuth, async (req, res) => {
  const { id } = req.params;
  const { note, date } = req.body || {};
  const cleanNote = String(note || '').trim();
  if (!cleanNote) return res.status(400).json({ error: 'Update note is required' });

  const existing = await queryOne('SELECT * FROM dev_projects WHERE id = ?', [id]);
  if (!existing) return res.status(404).json({ error: 'Development project not found' });

  let updates = [];
  try {
    updates = existing.daily_updates_json ? JSON.parse(existing.daily_updates_json) : [];
    if (!Array.isArray(updates)) updates = [];
  } catch {
    updates = [];
  }

  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = now.getFullYear();
  const entry = {
    id: `du-${Date.now()}`,
    date: date || `${dd}-${mm}-${yyyy}`,
    author: req.user.name,
    note: cleanNote,
    createdAt: now.toISOString()
  };
  const nextUpdates = [entry, ...updates];

  await execute(
    `UPDATE dev_projects SET daily_updates_json = ?, updated_at = ? WHERE id = ?`,
    [JSON.stringify(nextUpdates), now.toISOString(), id]
  );

  await logAudit({
    actor: req.user,
    action: 'DEV_DAILY_UPDATE',
    entityType: 'DEV_PROJECT',
    entityId: id,
    details: `${existing.brand} (${existing.project_name}): ${cleanNote}`
  });
  broadcastEvent('data_changed', { entity: 'devProjects' });

  const updated = await queryOne('SELECT * FROM dev_projects WHERE id = ?', [id]);
  res.status(201).json(formatDevProject(updated));
});

app.delete('/api/dev-projects/:id', requireAuth, requirePermission('manage_dev_tracker'), async (req, res) => {
  const { id } = req.params;
  await execute('DELETE FROM dev_projects WHERE id = ?', [id]);
  await logAudit({ actor: req.user, action: 'DEV_PROJECT_DELETED', entityType: 'DEV_PROJECT', entityId: id, details: `Deleted dev project ${id}` });
  broadcastEvent('data_changed', { entity: 'devProjects' });
  res.json({ ok: true });
});

// ===================================================
// VIDEO CALLS / MEETINGS (JITSI / 8x8.VC + TRACKING)
// ===================================================
app.get('/api/meetings/public/:roomId', async (req, res) => {
  const { roomId } = req.params;
  const call = await queryOne('SELECT * FROM video_calls WHERE room_name = ?', [roomId]);
  if (!call || call.status === 'ended') {
    return res.status(404).json({ valid: false, error: 'Meeting invalid or has ended' });
  }
  const jaasTenant = process.env.JAAS_TENANT || process.env.VITE_JAAS_TENANT || '';
  const redirectUrl = jaasTenant
    ? `https://8x8.vc/${jaasTenant}/${call.room_name}`
    : `https://meet.jit.si/${call.room_name}`;
  res.json({
    valid: true,
    roomName: call.room_name,
    title: call.title,
    hostName: call.host_name,
    status: call.status,
    redirectUrl
  });
});

app.get('/api/meetings', requireAuth, async (_req, res) => {
  const [calls, participants] = await Promise.all([
    queryAll('SELECT * FROM video_calls ORDER BY created_at DESC LIMIT 50'),
    queryAll('SELECT * FROM meeting_participants ORDER BY joined_at DESC LIMIT 200')
  ]);
  const byRoom = new Map();
  participants.forEach((p) => {
    if (!byRoom.has(p.room_name)) byRoom.set(p.room_name, []);
    byRoom.get(p.room_name).push({
      id: p.id,
      roomName: p.room_name,
      participantName: p.participant_name,
      participantEmail: p.participant_email || '',
      joinedAt: p.joined_at || '',
      leftAt: p.left_at || ''
    });
  });
  res.json(calls.map((c) => formatVideoCall(c, byRoom.get(c.room_name) || [])));
});

app.post('/api/meetings', requireAuth, async (req, res) => {
  const b = req.body || {};
  const roomName = String(b.roomName || `SYN-Meet-${Math.floor(1000 + Math.random() * 9000)}`).trim();
  const title = String(b.title || `Sync Meeting (${roomName})`).trim();
  const isScheduled = Boolean(b.scheduledDate && b.scheduledTime);
  const status = isScheduled ? `scheduled for ${b.scheduledDate} ${b.scheduledTime}` : 'active';
  const invitedMembers = Array.isArray(b.invitedMembers) ? b.invitedMembers.map((s) => String(s).trim()).filter(Boolean) : [];
  const invitedEmails = Array.isArray(b.invitedEmails) ? b.invitedEmails.map((s) => String(s).trim()).filter(Boolean) : [];
  const externalRaw = b.externalEmails ?? b.externalGuests;
  const externalEmails = Array.isArray(externalRaw)
    ? externalRaw.map((s) => String(s).trim()).filter(Boolean)
    : String(externalRaw || '').split(/[\s,;]+/).map((s) => s.trim()).filter(Boolean);

  const id = `vc-${Date.now()}`;
  const allInviteNames = Array.from(new Set([...invitedMembers, ...invitedEmails]));
  await execute(
    `INSERT INTO video_calls (id, room_name, title, host_id, host_name, status, scheduled_date, scheduled_time, invited_members_json, external_emails_json)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id, roomName, title, req.user.id, req.user.name, status,
      b.scheduledDate || '', b.scheduledTime || '',
      JSON.stringify(allInviteNames), JSON.stringify(externalEmails)
    ]
  );

  // Create in-app notifications for invited internal employees (match by email or name)
  if (allInviteNames.length > 0) {
    const allUsers = await queryAll('SELECT id, name, email FROM users');
    const userByKey = new Map();
    allUsers.forEach((u) => {
      if (u.name) userByKey.set(String(u.name).trim().toLowerCase(), u);
      if (u.email) userByKey.set(String(u.email).trim().toLowerCase(), u);
    });
    const notifiedUserIds = new Set();
    for (const target of allInviteNames) {
      const targetUser = userByKey.get(target.toLowerCase());
      const dedupeKey = targetUser?.id || target.toLowerCase();
      if (notifiedUserIds.has(dedupeKey)) continue;
      notifiedUserIds.add(dedupeKey);
      await execute(
        `INSERT INTO notifications (id, user_id, user_name, title, message, link)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          `notif-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
          targetUser?.id || '',
          targetUser?.name || target,
          `Meeting Invite: ${title}`,
          `${req.user.name} invited you to ${isScheduled ? `a meeting on ${b.scheduledDate} at ${b.scheduledTime}` : 'an instant video call'}.`,
          `/video-call/${roomName}`
        ]
      );
    }
  }

  // Email external guests if provided & mailer is configured
  let emailResult = { sent: false };
  if (externalEmails.length > 0) {
    const origin = b.appOrigin || req.headers.origin || 'https://dashboard-synchronus.vercel.app';
    const joinLink = `${origin.replace(/\/$/, '')}/join/${encodeURIComponent(roomName)}`;
    try {
      emailResult = await sendMail({
        to: externalEmails,
        subject: `Video Meeting Invite: ${title} (${req.user.name})`,
        text: `Hi,\n\n${req.user.name} has invited you to join "${title}"${isScheduled ? ` scheduled for ${b.scheduledDate} at ${b.scheduledTime}` : ''}.\n\nJoin Meeting: ${joinLink}\n`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; background: #12131d; color: #f4f4f5; padding: 24px; border-radius: 16px;">
            <h2 style="margin: 0 0 8px 0; color: #ffffff;">${title}</h2>
            <p style="font-size: 13px; color: #a1a1aa; margin: 0 0 18px 0;">
              <strong>${req.user.name}</strong> invited you to ${isScheduled ? `a meeting on <strong>${b.scheduledDate}</strong> at <strong>${b.scheduledTime}</strong>` : 'an instant video meeting'}.
            </p>
            <a href="${joinLink}" style="display:inline-block; padding: 12px 22px; border-radius: 999px; background: #4f46e5; color: #ffffff; text-decoration: none; font-weight: bold; font-size: 13px;">
              Join Video Meeting
            </a>
            <p style="margin: 16px 0 0 0; font-size: 11px; color: #71717a;">Or open: ${joinLink}</p>
          </div>
        `
      });
    } catch (err) {
      emailResult = { sent: false, error: err.message };
    }
  }

  await logAudit({ actor: req.user, action: 'MEETING_CREATED', entityType: 'MEETING', entityId: id, details: `${title} (${roomName}) • ${status}` });
  broadcastEvent('data_changed', { entity: 'meetings' });

  const created = await queryOne('SELECT * FROM video_calls WHERE id = ?', [id]);
  res.status(201).json({ ...formatVideoCall(created, []), emailResult });
});

app.patch('/api/meetings/:id/end', requireAuth, async (req, res) => {
  const { id } = req.params;
  const existing = await queryOne('SELECT * FROM video_calls WHERE id = ? OR room_name = ?', [id, id]);
  if (!existing) return res.status(404).json({ error: 'Meeting not found' });

  const nowIso = new Date().toISOString();
  await execute(`UPDATE video_calls SET status = 'ended', ended_at = ? WHERE id = ?`, [nowIso, existing.id]);
  await logAudit({ actor: req.user, action: 'MEETING_ENDED', entityType: 'MEETING', entityId: existing.id, details: `Ended ${existing.title} (${existing.room_name})` });
  broadcastEvent('data_changed', { entity: 'meetings' });

  const updated = await queryOne('SELECT * FROM video_calls WHERE id = ?', [existing.id]);
  res.json(formatVideoCall(updated, []));
});

app.delete('/api/meetings/:id', requireAuth, async (req, res) => {
  const { id } = req.params;
  const existing = await queryOne('SELECT * FROM video_calls WHERE id = ?', [id]);
  if (!existing) return res.status(404).json({ error: 'Meeting not found' });
  await execute('DELETE FROM meeting_participants WHERE room_name = ?', [existing.room_name]);
  await execute('DELETE FROM video_calls WHERE id = ?', [id]);
  broadcastEvent('data_changed', { entity: 'meetings' });
  res.json({ ok: true });
});

app.get('/api/meetings/:roomName/token', requireAuth, async (req, res) => {
  const { roomName } = req.params;
  const jaasTenant = (process.env.JAAS_TENANT || process.env.VITE_JAAS_TENANT || '').trim();
  const jaasKid = (process.env.JAAS_KID || '').trim();
  const jaasPrivateKey = (process.env.JAAS_PRIVATE_KEY || '').replace(/\\n/g, '\n').trim();

  if (!jaasTenant || !jaasKid || !jaasPrivateKey) {
    return res.json({ jwt: null });
  }

  try {
    const now = Math.floor(Date.now() / 1000);
    const header = Buffer.from(JSON.stringify({ alg: 'RS256', kid: jaasKid, typ: 'JWT' })).toString('base64url');
    const payload = Buffer.from(JSON.stringify({
      aud: 'jitsi',
      iss: 'chat',
      sub: jaasTenant,
      room: roomName || '*',
      iat: now,
      nbf: now - 10,
      exp: now + 7200,
      context: {
        user: {
          id: req.user.id,
          name: req.user.name,
          email: req.user.email || '',
          moderator: req.user.role === 'ADMIN' ? 'true' : 'false'
        },
        features: {
          livestreaming: req.user.role === 'ADMIN' ? 'true' : 'false',
          recording: req.user.role === 'ADMIN' ? 'true' : 'false',
          transcription: 'false',
          'outbound-call': 'false'
        }
      }
    })).toString('base64url');

    const signingInput = `${header}.${payload}`;
    const signer = crypto.createSign('RSA-SHA256');
    signer.update(signingInput);
    const signature = signer.sign(jaasPrivateKey).toString('base64url');
    res.json({ jwt: `${signingInput}.${signature}` });
  } catch (err) {
    console.error('JaaS JWT sign error:', err.message);
    res.json({ jwt: null });
  }
});

app.post('/api/meetings/:roomName/join', requireAuth, async (req, res) => {
  const { roomName } = req.params;
  const participantName = req.body?.participantName || req.user.name;
  const participantEmail = req.body?.participantEmail || req.user.email || '';
  const id = `mp-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  await execute(
    `INSERT INTO meeting_participants (id, room_name, participant_name, participant_email, joined_at)
     VALUES (?, ?, ?, ?, ?)`,
    [id, roomName, participantName, participantEmail, new Date().toISOString()]
  );
  broadcastEvent('data_changed', { entity: 'meetings' });
  res.status(201).json({ id, roomName, participantName, participantEmail });
});

app.post('/api/meetings/:roomName/leave', requireAuth, async (req, res) => {
  const { roomName } = req.params;
  const participantName = req.body?.participantName || req.user.name;
  const latest = await queryOne(
    `SELECT id FROM meeting_participants
     WHERE room_name = ? AND lower(participant_name) = lower(?) AND (left_at IS NULL OR left_at = '')
     ORDER BY joined_at DESC LIMIT 1`,
    [roomName, participantName]
  );
  if (latest) {
    await execute(`UPDATE meeting_participants SET left_at = ? WHERE id = ?`, [new Date().toISOString(), latest.id]);
    broadcastEvent('data_changed', { entity: 'meetings' });
  }
  res.json({ ok: true });
});

app.post('/api/notifications/read-all', requireAuth, async (req, res) => {
  await execute(
    `UPDATE notifications SET is_read = 1 WHERE user_id = ? OR lower(user_name) = lower(?)`,
    [req.user.id, req.user.name]
  );
  broadcastEvent('data_changed', { entity: 'notifications' });
  res.json({ ok: true });
});

// ===================================================
// ADMIN PAYROLL / SALARY MANAGEMENT (REAL-TIME)
// ===================================================
app.get('/api/salaries', requireAuth, requireRole('ADMIN'), async (req, res) => {
  const monthKey = String(req.query.month || getCurrentMonthKey()).trim();
  const rows = await getSalariesForMonth(monthKey);
  res.json({ monthKey, items: rows });
});

app.put('/api/salaries/upsert', requireAuth, requireRole('ADMIN'), async (req, res) => {
  const b = req.body || {};
  const memberName = String(b.memberName || '').trim();
  if (!memberName) return res.status(400).json({ error: 'Member name is required' });

  const monthKey = String(b.monthKey || getCurrentMonthKey()).trim();
  const userId = String(b.userId || '').trim();
  const amount = Math.max(0, Number(b.amount || 0));
  const status = String(b.status || 'UNPAID').toUpperCase() === 'PAID' ? 'PAID' : 'UNPAID';
  const notes = String(b.notes || '');
  const nowIso = new Date().toISOString();

  const existing = userId
    ? await queryOne('SELECT * FROM salaries WHERE month_key = ? AND (user_id = ? OR lower(member_name) = lower(?))', [monthKey, userId, memberName])
    : await queryOne('SELECT * FROM salaries WHERE month_key = ? AND lower(member_name) = lower(?)', [monthKey, memberName]);

  const paidAt = status === 'PAID' ? (existing?.paid_at || nowIso) : '';
  const id = existing?.id || `sal_${userId || Date.now()}_${monthKey}`;

  if (existing) {
    await execute(
      `UPDATE salaries SET user_id = ?, member_name = ?, role = ?, department = ?, amount = ?, status = ?, paid_at = ?, notes = ?, updated_by = ?, updated_at = ? WHERE id = ?`,
      [userId || existing.user_id, memberName, b.role || existing.role, b.department || existing.department, amount, status, paidAt, notes, req.user.name, nowIso, existing.id]
    );
  } else {
    await execute(
      `INSERT INTO salaries (id, user_id, member_name, role, department, month_key, amount, status, paid_at, notes, updated_by, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, userId, memberName, b.role || 'EMPLOYEE', b.department || 'TECH', monthKey, amount, status, paidAt, notes, req.user.name, nowIso]
    );
  }

  await logAudit({
    actor: req.user,
    action: 'SALARY_UPDATED',
    entityType: 'SALARY',
    entityId: id,
    details: `${memberName} (${monthKey}): ₹${amount} • ${status}`
  });
  broadcastEvent('data_changed', { entity: 'salaries', monthKey });

  const updatedRows = await getSalariesForMonth(monthKey);
  const updatedItem = updatedRows.find((r) => r.id === id || String(r.memberName).toLowerCase() === memberName.toLowerCase());
  res.json(updatedItem || { id, userId, memberName, monthKey, amount, status, paidAt, notes });
});

app.get('/api/analytics/overview', requireAuth, async (_req, res) => {
  const [tasks, attendance, clients] = await Promise.all([
    queryAll('SELECT column_name FROM tasks'),
    queryAll('SELECT status FROM attendance'),
    queryAll('SELECT execution_level, status FROM clients')
  ]);

  const totalTasks = tasks.length;
  const completedTasks = tasks.filter((t) => t.column_name === 'COMPLETED').length;
  const workingTasks = tasks.filter((t) => t.column_name === 'WORKING').length;
  const pendingTasks = tasks.filter((t) => t.column_name === 'PENDING').length;

  const presentCount = attendance.filter((a) => a.status === 'PRESENT').length;
  const avgExecution = clients.length
    ? Math.round(clients.reduce((acc, c) => acc + c.execution_level, 0) / clients.length)
    : 0;

  res.json({
    totalTasks,
    completedTasks,
    workingTasks,
    pendingTasks,
    completionRate: totalTasks ? Math.round((completedTasks / totalTasks) * 100) : 0,
    presentCount,
    totalRoster: attendance.length,
    avgClientExecution: avgExecution
  });
});

// ===================================================
// CALENDAR EVENTS (CRUD)
// ===================================================
app.get('/api/calendar-events', requireAuth, async (_req, res) => {
  const rows = await queryAll('SELECT * FROM calendar_events ORDER BY event_date ASC, id DESC');
  res.json(rows.map(formatCalendarEvent));
});

app.post('/api/calendar-events', requireAuth, requirePermission('manage_events'), async (req, res) => {
  const b = req.body || {};
  if (!b.title || !b.eventDate) {
    return res.status(400).json({ error: 'Title and event date are required' });
  }
  const id = b.id || `ev-${Date.now()}`;
  const createdBy = b.createdBy || req.user.name;

  await execute(
    `INSERT INTO calendar_events (id, title, note, event_date, event_time, category, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [id, b.title.trim(), b.note || '', b.eventDate, b.eventTime || '10:00 AM', b.category || 'MEETING', createdBy]
  );

  await logAudit({ actor: req.user, action: 'EVENT_CREATED', entityType: 'EVENT', entityId: id, details: `${b.title} on ${b.eventDate}` });
  broadcastEvent('data_changed', { entity: 'calendarEvents' });

  const created = await queryOne('SELECT * FROM calendar_events WHERE id = ?', [id]);
  res.status(201).json(formatCalendarEvent(created));
});

app.patch('/api/calendar-events/:id', requireAuth, requirePermission('manage_events'), async (req, res) => {
  const { id } = req.params;
  const existing = await queryOne('SELECT * FROM calendar_events WHERE id = ?', [id]);
  if (!existing) return res.status(404).json({ error: 'Event not found' });

  const b = req.body || {};
  const nextStatus = b.status ?? existing.status ?? 'PENDING';
  const nextReason = nextStatus === 'DECLINED'
    ? String(b.declineReason ?? existing.decline_reason ?? '').trim()
    : '';
  if (nextStatus === 'DECLINED' && !nextReason) {
    return res.status(400).json({ error: 'Please provide a reason why this event could not be done.' });
  }
  await execute(
    `UPDATE calendar_events SET title = ?, note = ?, event_date = ?, event_time = ?, category = ?, status = ?, decline_reason = ? WHERE id = ?`,
    [
      b.title ?? existing.title,
      b.note ?? existing.note,
      b.eventDate ?? existing.event_date,
      b.eventTime ?? existing.event_time,
      b.category ?? existing.category,
      nextStatus,
      nextReason,
      id
    ]
  );

  await logAudit({
    actor: req.user,
    action: nextStatus === 'COMPLETED' ? 'EVENT_COMPLETED' : nextStatus === 'DECLINED' ? 'EVENT_DECLINED' : 'EVENT_UPDATED',
    entityType: 'EVENT',
    entityId: id,
    details: nextStatus === 'DECLINED' ? `Declined (${existing.title}): ${nextReason}` : `Updated event: ${b.title ?? existing.title} [${nextStatus}]`
  });
  broadcastEvent('data_changed', { entity: 'calendarEvents' });

  const updated = await queryOne('SELECT * FROM calendar_events WHERE id = ?', [id]);
  res.json(formatCalendarEvent(updated));
});

app.delete('/api/calendar-events/:id', requireAuth, requirePermission('manage_events'), async (req, res) => {
  const { id } = req.params;
  const existing = await queryOne('SELECT * FROM calendar_events WHERE id = ?', [id]);
  if (!existing) return res.status(404).json({ error: 'Event not found' });

  await execute('DELETE FROM calendar_events WHERE id = ?', [id]);
  await logAudit({ actor: req.user, action: 'EVENT_DELETED', entityType: 'EVENT', entityId: id, details: `Deleted event: ${existing.title}` });
  broadcastEvent('data_changed', { entity: 'calendarEvents' });
  res.json({ ok: true });
});

// ===================================================
// AD CAMPAIGNS (BWORTH / SEEMEE / META / GOOGLE)
// ===================================================
app.get('/api/ad-campaigns', requireAuth, async (_req, res) => {
  const rows = await queryAll('SELECT * FROM ad_campaigns ORDER BY start_date DESC, id DESC');
  res.json(rows.map(formatAdCampaign));
});

app.post('/api/ad-campaigns', requireAuth, requirePermission('manage_ads'), async (req, res) => {
  const b = req.body || {};
  if (!b.campaignName || !b.clientName || !b.startDate) {
    return res.status(400).json({ error: 'Client name, campaign name, and start date are required' });
  }
  const id = b.id || `ad-${Date.now()}`;
  const spend = Number(b.spend || 0);
  const impressions = Number(b.impressions || 0);
  const clicks = Number(b.clicks || 0);
  const conversions = Number(b.conversions || 0);
  const ctr = b.ctr !== undefined && b.ctr !== '' ? Number(b.ctr) : (impressions > 0 ? Number(((clicks / impressions) * 100).toFixed(2)) : 0);
  const cpc = b.cpc !== undefined && b.cpc !== '' ? Number(b.cpc) : (clicks > 0 ? Number((spend / clicks).toFixed(2)) : 0);
  const costPerConv = b.costPerConv !== undefined && b.costPerConv !== '' ? Number(b.costPerConv) : (conversions > 0 ? Number((spend / conversions).toFixed(2)) : 0);

  await execute(
    `INSERT INTO ad_campaigns (
      id, client_name, platform, campaign_name, objective, start_date, end_date,
      status, spend, daily_budget, impressions, reach, clicks, conversions,
      ctr, cpc, cost_per_conv, notes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id, b.clientName.trim(), b.platform || 'Meta', b.campaignName.trim(), b.objective || 'Brand Promotion',
      b.startDate, b.endDate || '', b.status || 'ACTIVE',
      spend, Number(b.dailyBudget || 0), impressions, Number(b.reach || 0), clicks, conversions,
      ctr, cpc, costPerConv, b.notes || ''
    ]
  );

  await logAudit({ actor: req.user, action: 'CAMPAIGN_CREATED', entityType: 'CAMPAIGN', entityId: id, details: `${b.clientName} (${b.platform}): ${b.campaignName}` });
  broadcastEvent('data_changed', { entity: 'adCampaigns' });

  const created = await queryOne('SELECT * FROM ad_campaigns WHERE id = ?', [id]);
  res.status(201).json(formatAdCampaign(created));
});

app.patch('/api/ad-campaigns/:id', requireAuth, requirePermission('manage_ads'), async (req, res) => {
  const { id } = req.params;
  const existing = await queryOne('SELECT * FROM ad_campaigns WHERE id = ?', [id]);
  if (!existing) return res.status(404).json({ error: 'Campaign not found' });

  const b = req.body || {};
  const spend = Number(b.spend ?? existing.spend);
  const impressions = Number(b.impressions ?? existing.impressions);
  const clicks = Number(b.clicks ?? existing.clicks);
  const conversions = Number(b.conversions ?? existing.conversions);
  const ctr = b.ctr !== undefined ? Number(b.ctr) : (impressions > 0 ? Number(((clicks / impressions) * 100).toFixed(2)) : existing.ctr);
  const cpc = b.cpc !== undefined ? Number(b.cpc) : (clicks > 0 ? Number((spend / clicks).toFixed(2)) : existing.cpc);
  const costPerConv = b.costPerConv !== undefined ? Number(b.costPerConv) : (conversions > 0 ? Number((spend / conversions).toFixed(2)) : existing.cost_per_conv);

  await execute(
    `UPDATE ad_campaigns SET
      client_name = ?, platform = ?, campaign_name = ?, objective = ?, start_date = ?, end_date = ?,
      status = ?, spend = ?, daily_budget = ?, impressions = ?, reach = ?, clicks = ?, conversions = ?,
      ctr = ?, cpc = ?, cost_per_conv = ?, notes = ?, updated_at = ?
    WHERE id = ?`,
    [
      b.clientName ?? existing.client_name,
      b.platform ?? existing.platform,
      b.campaignName ?? existing.campaign_name,
      b.objective ?? existing.objective,
      b.startDate ?? existing.start_date,
      b.endDate ?? existing.end_date,
      b.status ?? existing.status,
      spend,
      Number(b.dailyBudget ?? existing.daily_budget),
      impressions,
      Number(b.reach ?? existing.reach),
      clicks,
      conversions,
      ctr,
      cpc,
      costPerConv,
      b.notes ?? existing.notes,
      new Date().toISOString(),
      id
    ]
  );

  await logAudit({ actor: req.user, action: 'CAMPAIGN_UPDATED', entityType: 'CAMPAIGN', entityId: id, details: `Updated ${b.campaignName ?? existing.campaign_name}` });
  broadcastEvent('data_changed', { entity: 'adCampaigns' });

  const updated = await queryOne('SELECT * FROM ad_campaigns WHERE id = ?', [id]);
  res.json(formatAdCampaign(updated));
});

app.delete('/api/ad-campaigns/:id', requireAuth, requirePermission('manage_ads'), async (req, res) => {
  const { id } = req.params;
  const existing = await queryOne('SELECT * FROM ad_campaigns WHERE id = ?', [id]);
  if (!existing) return res.status(404).json({ error: 'Campaign not found' });

  await execute('DELETE FROM ad_campaigns WHERE id = ?', [id]);
  await logAudit({ actor: req.user, action: 'CAMPAIGN_DELETED', entityType: 'CAMPAIGN', entityId: id, details: `Deleted ${existing.campaign_name}` });
  broadcastEvent('data_changed', { entity: 'adCampaigns' });
  res.json({ ok: true });
});

// ===================================================
// AD WORKBOOK SHEETS (DAILY LOGS, FUNNEL, ACQUISITION)
// ===================================================
app.post('/api/ad-daily-logs', requireAuth, requirePermission('manage_ads'), async (req, res) => {
  const b = req.body || {};
  const id = b.id || `dl-${Date.now()}`;
  await execute(
    `INSERT INTO ad_daily_logs (
      id, campaign_name, date, day, spend, impressions, reach, clicks, ctr,
      conversions, conv_rate, cost_per_conv, avg_cpc, peak_hours, logins, downloads
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id, b.campaignName || 'App promotion- BWORTH App-3', b.date || new Date().toISOString().slice(0, 10),
      b.day || '', Number(b.spend || 0), Number(b.impressions || 0), Number(b.reach || 0),
      Number(b.clicks || 0), Number(b.ctr || 0), Number(b.conversions || 0), Number(b.convRate || 0),
      Number(b.costPerConv || 0), Number(b.avgCpc || 0), b.peakHours || '',
      Number(b.logins || 0), Number(b.downloads || 0)
    ]
  );
  broadcastEvent('data_changed', { entity: 'adDailyLogs' });
  const row = await queryOne('SELECT * FROM ad_daily_logs WHERE id = ?', [id]);
  res.status(201).json(formatDailyLog(row));
});

app.patch('/api/ad-daily-logs/:id', requireAuth, requirePermission('manage_ads'), async (req, res) => {
  const { id } = req.params;
  const ex = await queryOne('SELECT * FROM ad_daily_logs WHERE id = ?', [id]);
  if (!ex) return res.status(404).json({ error: 'Daily log not found' });
  const b = req.body || {};
  await execute(
    `UPDATE ad_daily_logs SET
      campaign_name = ?, date = ?, day = ?, spend = ?, impressions = ?, reach = ?, clicks = ?, ctr = ?,
      conversions = ?, conv_rate = ?, cost_per_conv = ?, avg_cpc = ?, peak_hours = ?, logins = ?, downloads = ?
    WHERE id = ?`,
    [
      b.campaignName ?? ex.campaign_name, b.date ?? ex.date, b.day ?? ex.day,
      Number(b.spend ?? ex.spend), Number(b.impressions ?? ex.impressions), Number(b.reach ?? ex.reach),
      Number(b.clicks ?? ex.clicks), Number(b.ctr ?? ex.ctr), Number(b.conversions ?? ex.conversions),
      Number(b.convRate ?? ex.conv_rate), Number(b.costPerConv ?? ex.cost_per_conv), Number(b.avgCpc ?? ex.avg_cpc),
      b.peakHours ?? ex.peak_hours, Number(b.logins ?? ex.logins), Number(b.downloads ?? ex.downloads), id
    ]
  );
  broadcastEvent('data_changed', { entity: 'adDailyLogs' });
  const updated = await queryOne('SELECT * FROM ad_daily_logs WHERE id = ?', [id]);
  res.json(formatDailyLog(updated));
});

app.delete('/api/ad-daily-logs/:id', requireAuth, requirePermission('manage_ads'), async (req, res) => {
  await execute('DELETE FROM ad_daily_logs WHERE id = ?', [req.params.id]);
  broadcastEvent('data_changed', { entity: 'adDailyLogs' });
  res.json({ ok: true });
});

app.patch('/api/ad-funnel/:id', requireAuth, requirePermission('manage_ads'), async (req, res) => {
  const { id } = req.params;
  const ex = await queryOne('SELECT * FROM ad_funnel_rows WHERE id = ?', [id]);
  if (!ex) return res.status(404).json({ error: 'Funnel row not found' });
  const b = req.body || {};
  await execute(
    `UPDATE ad_funnel_rows SET stage = ?, event_name = ?, event_count = ?, conv_rate_views = ?, step_rate = ? WHERE id = ?`,
    [
      b.stage ?? ex.stage, b.eventName ?? ex.event_name,
      Number(b.eventCount ?? ex.event_count), Number(b.convRateViews ?? ex.conv_rate_views),
      Number(b.stepRate ?? ex.step_rate), id
    ]
  );
  broadcastEvent('data_changed', { entity: 'adFunnelRows' });
  const updated = await queryOne('SELECT * FROM ad_funnel_rows WHERE id = ?', [id]);
  res.json(formatFunnelRow(updated));
});

app.post('/api/app-acquisition', requireAuth, requirePermission('manage_ads'), async (req, res) => {
  const b = req.body || {};
  const id = b.id || `acq-${Date.now()}`;
  await execute(
    `INSERT INTO app_acquisition_logs (id, date, all_devices, india, nepal, notes, login_count)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [id, b.date || new Date().toISOString().slice(0, 10), Number(b.allDevices || 0), Number(b.india || 0), Number(b.nepal || 0), b.notes || '', Number(b.loginCount || 0)]
  );
  broadcastEvent('data_changed', { entity: 'appAcquisitionLogs' });
  const row = await queryOne('SELECT * FROM app_acquisition_logs WHERE id = ?', [id]);
  res.status(201).json(formatAcquisitionRow(row));
});

app.patch('/api/app-acquisition/:id', requireAuth, requirePermission('manage_ads'), async (req, res) => {
  const { id } = req.params;
  const ex = await queryOne('SELECT * FROM app_acquisition_logs WHERE id = ?', [id]);
  if (!ex) return res.status(404).json({ error: 'Acquisition row not found' });
  const b = req.body || {};
  await execute(
    `UPDATE app_acquisition_logs SET date = ?, all_devices = ?, india = ?, nepal = ?, notes = ?, login_count = ? WHERE id = ?`,
    [
      b.date ?? ex.date, Number(b.allDevices ?? ex.all_devices), Number(b.india ?? ex.india),
      Number(b.nepal ?? ex.nepal), b.notes ?? ex.notes, Number(b.loginCount ?? ex.login_count), id
    ]
  );
  broadcastEvent('data_changed', { entity: 'appAcquisitionLogs' });
  const updated = await queryOne('SELECT * FROM app_acquisition_logs WHERE id = ?', [id]);
  res.json(formatAcquisitionRow(updated));
});

app.delete('/api/app-acquisition/:id', requireAuth, requirePermission('manage_ads'), async (req, res) => {
  await execute('DELETE FROM app_acquisition_logs WHERE id = ?', [req.params.id]);
  broadcastEvent('data_changed', { entity: 'appAcquisitionLogs' });
  res.json({ ok: true });
});

// ===================================================
// PRODUCTION STATIC SERVING (Unified Full-Stack Deploy)
// ===================================================
const distDir = path.join(__dirname, '..', 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

// Global error handler
app.use((err, _req, res, _next) => {
  console.error('Unhandled API error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

if (!process.env.VERCEL) {
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Synchronous Ops Backend (${dbType}) running on http://localhost:${PORT}`);
  });
}

export default app;
