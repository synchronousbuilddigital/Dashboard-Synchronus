import pg from 'pg';
import dns from 'node:dns';
import net from 'node:net';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import {
  initialMembers,
  initialTasks,
  initialPosts,
  initialTimeOff,
  initialReels,
  initialClients,
  initialAttendance
} from '../src/data/initialData.js';
import { initialAdCampaigns } from './seedCampaigns.js';
import { initialSeemeeFunnel, initialDailyTrackers, initialAppAcquisition } from './seedAdSheets.js';
import { ALL_PERMISSIONS, ROLE_PRESETS } from '../src/constants/permissions.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const isPostgres = Boolean(process.env.DATABASE_URL);
export const dbType = isPostgres ? 'postgres' : 'sqlite';

let sqliteDb = null;
let pgPool = null;

function fallbackLookup(hostname, options, callback) {
  if (typeof options === 'function') {
    callback = options;
    options = {};
  }
  dns.lookup(hostname, options, (err, address, family) => {
    if (!err) return callback(null, address, family);
    const resolver = new dns.Resolver();
    resolver.setServers(['8.8.8.8', '1.1.1.1']);
    resolver.resolve4(hostname, (rErr, addresses) => {
      if (rErr || !addresses || addresses.length === 0) {
        return callback(err);
      }
      if (options?.all) {
        return callback(null, addresses.map((addr) => ({ address: addr, family: 4 })));
      }
      return callback(null, addresses[0], 4);
    });
  });
}

function createPgStream() {
  const socket = new net.Socket();
  const origConnect = socket.connect.bind(socket);
  socket.connect = (port, host, cb) => {
    if (typeof port === 'object' && port !== null) {
      return origConnect({ ...port, lookup: fallbackLookup }, host);
    }
    return origConnect({ port, host, lookup: fallbackLookup }, cb);
  };
  return socket;
}

if (isPostgres) {
  pgPool = new pg.Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.DATABASE_SSL === 'false' ? false : { rejectUnauthorized: false },
    stream: createPgStream
  });
} else {
  const { DatabaseSync } = await import('node:sqlite');
  const dataDir = path.join(__dirname, 'data');
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  const dbPath = process.env.DB_PATH || path.join(dataDir, 'synchronous.db');
  sqliteDb = new DatabaseSync(dbPath);
  sqliteDb.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
}

// Convert SQLite '?' placeholders to Postgres '$1, $2, ...'
function formatSql(sql) {
  if (!isPostgres) return sql;
  let i = 0;
  return sql.replace(/\?/g, () => `$${++i}`);
}

export async function queryAll(sql, params = []) {
  if (isPostgres) {
    const res = await pgPool.query(formatSql(sql), params);
    return res.rows;
  }
  return sqliteDb.prepare(sql).all(...params);
}

export async function queryOne(sql, params = []) {
  if (isPostgres) {
    const res = await pgPool.query(formatSql(sql), params);
    return res.rows[0];
  }
  return sqliteDb.prepare(sql).get(...params);
}

export async function execute(sql, params = []) {
  if (isPostgres) {
    const res = await pgPool.query(formatSql(sql), params);
    return { changes: res.rowCount || 0 };
  }
  const info = sqliteDb.prepare(sql).run(...params);
  return { changes: info.changes, lastInsertRowid: info.lastInsertRowid };
}

export async function initDatabase() {
  const autoIncId = isPostgres ? 'SERIAL PRIMARY KEY' : 'INTEGER PRIMARY KEY AUTOINCREMENT';
  const nowDefault = isPostgres ? 'NOW()' : "(datetime('now'))";
  const dateDefault = isPostgres ? 'CURRENT_DATE' : "(date('now'))";

  const schemaStatements = [
    `CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'MEMBER',
      department TEXT NOT NULL DEFAULT 'TECH',
      performance_rate INTEGER NOT NULL DEFAULT 0,
      score INTEGER NOT NULL DEFAULT 0,
      avatar TEXT NOT NULL DEFAULT 'U',
      avatar_bg TEXT NOT NULL DEFAULT 'bg-indigo-600',
      active_status INTEGER NOT NULL DEFAULT 1,
      allowed_google_email TEXT DEFAULT '',
      google_sub TEXT DEFAULT '',
      login_enabled INTEGER NOT NULL DEFAULT 1,
      permissions_json TEXT DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT ${nowDefault}
    )`,
    `CREATE TABLE IF NOT EXISTS tasks (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL,
      title TEXT NOT NULL,
      assignee TEXT NOT NULL,
      assignee_id TEXT,
      column_name TEXT NOT NULL DEFAULT 'PENDING',
      priority TEXT NOT NULL DEFAULT 'MEDIUM',
      category TEXT NOT NULL DEFAULT 'GENERAL',
      platform TEXT NOT NULL DEFAULT 'INSTAGRAM',
      type TEXT NOT NULL DEFAULT 'REEL',
      brand TEXT DEFAULT '',
      scheduled_date TEXT DEFAULT '',
      scheduled_time TEXT DEFAULT 'TBA',
      start_date TEXT DEFAULT '',
      end_date TEXT DEFAULT '',
      edit_status TEXT DEFAULT 'IN QUEUE',
      review_status TEXT DEFAULT 'PENDING',
      status_badge TEXT DEFAULT 'PENDING',
      raw_asset_url TEXT DEFAULT '',
      final_output_url TEXT DEFAULT '',
      admin_notes TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT ${nowDefault},
      updated_at TEXT NOT NULL DEFAULT ${nowDefault}
    )`,
    `CREATE TABLE IF NOT EXISTS task_chats (
      id ${autoIncId},
      task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
      sender TEXT NOT NULL,
      sender_id TEXT,
      text TEXT NOT NULL,
      time TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT ${nowDefault}
    )`,
    `CREATE TABLE IF NOT EXISTS posts (
      id TEXT PRIMARY KEY,
      date TEXT NOT NULL,
      day_label TEXT NOT NULL,
      badge TEXT NOT NULL DEFAULT 'JUNE-26',
      company TEXT NOT NULL,
      content_id TEXT NOT NULL,
      title TEXT NOT NULL,
      time TEXT NOT NULL,
      type TEXT NOT NULL,
      assigned_to TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'SCHEDULED',
      live_link TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT ${nowDefault}
    )`,
    `CREATE TABLE IF NOT EXISTS time_off (
      id TEXT PRIMARY KEY,
      user_name TEXT NOT NULL,
      user_id TEXT,
      from_date TEXT NOT NULL,
      to_date TEXT NOT NULL,
      days INTEGER NOT NULL DEFAULT 1,
      reason TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'PENDING',
      reviewed_by TEXT,
      reviewed_at TEXT,
      created_at TEXT NOT NULL DEFAULT ${nowDefault}
    )`,
    `CREATE TABLE IF NOT EXISTS reels (
      id TEXT PRIMARY KEY,
      idx INTEGER NOT NULL DEFAULT 1,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      featured INTEGER NOT NULL DEFAULT 0,
      video_link TEXT DEFAULT '',
      description TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT ${nowDefault}
    )`,
    `CREATE TABLE IF NOT EXISTS clients (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'IN PREP',
      execution_level INTEGER NOT NULL DEFAULT 0,
      est_completion TEXT DEFAULT 'EST. TBD',
      budget TEXT DEFAULT '$0',
      lead TEXT DEFAULT '',
      due TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT ${nowDefault},
      updated_at TEXT NOT NULL DEFAULT ${nowDefault}
    )`,
    `CREATE TABLE IF NOT EXISTS attendance (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      user_id TEXT,
      department TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'ABSENT',
      check_in TEXT DEFAULT '-',
      check_out TEXT DEFAULT '-',
      notes TEXT DEFAULT '',
      date TEXT NOT NULL DEFAULT ${dateDefault},
      updated_at TEXT NOT NULL DEFAULT ${nowDefault}
    )`,
    `CREATE TABLE IF NOT EXISTS attendance_logs (
      id TEXT PRIMARY KEY,
      attendance_id TEXT NOT NULL,
      member_name TEXT NOT NULL,
      department TEXT NOT NULL DEFAULT '',
      date TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'ABSENT',
      check_in TEXT DEFAULT '-',
      updated_by TEXT DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT ${nowDefault}
    )`,
    `CREATE UNIQUE INDEX IF NOT EXISTS idx_attendance_logs_name_date ON attendance_logs(member_name, date)`,
    `CREATE TABLE IF NOT EXISTS audit_logs (
      id ${autoIncId},
      actor_id TEXT,
      actor_name TEXT NOT NULL,
      actor_role TEXT NOT NULL,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT,
      details TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT ${nowDefault}
    )`,
    `CREATE TABLE IF NOT EXISTS calendar_events (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      note TEXT DEFAULT '',
      event_date TEXT NOT NULL,
      event_time TEXT DEFAULT '10:00 AM',
      category TEXT NOT NULL DEFAULT 'MEETING',
      brand TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'PENDING',
      decline_reason TEXT DEFAULT '',
      created_by TEXT DEFAULT 'Admin',
      created_at TEXT NOT NULL DEFAULT ${nowDefault}
    )`,
    `CREATE TABLE IF NOT EXISTS ad_campaigns (
      id TEXT PRIMARY KEY,
      client_name TEXT NOT NULL,
      platform TEXT NOT NULL,
      campaign_name TEXT NOT NULL,
      objective TEXT DEFAULT 'Brand Promotion',
      start_date TEXT NOT NULL,
      end_date TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'ACTIVE',
      spend REAL NOT NULL DEFAULT 0,
      daily_budget REAL NOT NULL DEFAULT 0,
      impressions INTEGER NOT NULL DEFAULT 0,
      reach INTEGER NOT NULL DEFAULT 0,
      clicks INTEGER NOT NULL DEFAULT 0,
      conversions INTEGER NOT NULL DEFAULT 0,
      ctr REAL NOT NULL DEFAULT 0,
      cpc REAL NOT NULL DEFAULT 0,
      cost_per_conv REAL NOT NULL DEFAULT 0,
      notes TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT ${nowDefault},
      updated_at TEXT NOT NULL DEFAULT ${nowDefault}
    )`,
    // Production indexes for company-scale query speed
    `CREATE INDEX IF NOT EXISTS idx_tasks_column ON tasks(column_name)`,
    `CREATE INDEX IF NOT EXISTS idx_tasks_assignee ON tasks(assignee_id)`,
    `CREATE INDEX IF NOT EXISTS idx_task_chats_task ON task_chats(task_id)`,
    `CREATE INDEX IF NOT EXISTS idx_attendance_date ON attendance(date)`,
    `CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs(id DESC)`,
    `CREATE INDEX IF NOT EXISTS idx_calendar_events_date ON calendar_events(event_date)`,
    `CREATE INDEX IF NOT EXISTS idx_ad_campaigns_start ON ad_campaigns(start_date)`,
    `CREATE INDEX IF NOT EXISTS idx_ad_campaigns_client ON ad_campaigns(client_name)`,
    `CREATE TABLE IF NOT EXISTS ad_daily_logs (
      id TEXT PRIMARY KEY,
      campaign_name TEXT NOT NULL,
      date TEXT NOT NULL,
      day TEXT DEFAULT '',
      spend REAL NOT NULL DEFAULT 0,
      impressions INTEGER NOT NULL DEFAULT 0,
      reach INTEGER NOT NULL DEFAULT 0,
      clicks INTEGER NOT NULL DEFAULT 0,
      ctr REAL NOT NULL DEFAULT 0,
      conversions INTEGER NOT NULL DEFAULT 0,
      conv_rate REAL NOT NULL DEFAULT 0,
      cost_per_conv REAL NOT NULL DEFAULT 0,
      avg_cpc REAL NOT NULL DEFAULT 0,
      peak_hours TEXT DEFAULT '',
      logins INTEGER NOT NULL DEFAULT 0,
      downloads INTEGER NOT NULL DEFAULT 0
    )`,
    `CREATE TABLE IF NOT EXISTS ad_funnel_rows (
      id TEXT PRIMARY KEY,
      stage TEXT NOT NULL,
      event_name TEXT NOT NULL,
      event_count INTEGER NOT NULL DEFAULT 0,
      conv_rate_views REAL NOT NULL DEFAULT 0,
      step_rate REAL NOT NULL DEFAULT 0
    )`,
    `CREATE TABLE IF NOT EXISTS app_acquisition_logs (
      id TEXT PRIMARY KEY,
      date TEXT NOT NULL,
      all_devices INTEGER NOT NULL DEFAULT 0,
      india INTEGER NOT NULL DEFAULT 0,
      nepal INTEGER NOT NULL DEFAULT 0,
      notes TEXT DEFAULT '',
      login_count INTEGER NOT NULL DEFAULT 0
    )`,
    `CREATE TABLE IF NOT EXISTS post_sheet_columns (
      id TEXT PRIMARY KEY,
      label TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT ${nowDefault}
    )`,
    `CREATE TABLE IF NOT EXISTS content_master (
      id TEXT PRIMARY KEY,
      brand TEXT DEFAULT '',
      content_id TEXT NOT NULL,
      content_type TEXT DEFAULT '',
      content_for TEXT DEFAULT '',
      creator_name TEXT DEFAULT '',
      creation_date TEXT DEFAULT '',
      day TEXT DEFAULT '',
      topic TEXT DEFAULT '',
      raw_link TEXT DEFAULT '',
      first_edit_date TEXT DEFAULT '',
      editor_name TEXT DEFAULT '',
      editor_remarks TEXT DEFAULT '',
      edited_link TEXT DEFAULT '',
      review_date TEXT DEFAULT '',
      review_status TEXT DEFAULT 'Review Pending',
      review_remarks TEXT DEFAULT '',
      review_by TEXT DEFAULT '',
      instagram INTEGER NOT NULL DEFAULT 0,
      fb INTEGER NOT NULL DEFAULT 0,
      linkedin INTEGER NOT NULL DEFAULT 0,
      first_edit_status TEXT DEFAULT '',
      final_approval TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT ${nowDefault},
      updated_at TEXT NOT NULL DEFAULT ${nowDefault}
    )`,
    `CREATE INDEX IF NOT EXISTS idx_content_master_content_id ON content_master(content_id)`,
    `CREATE INDEX IF NOT EXISTS idx_posts_content_id ON posts(content_id)`,
    `CREATE TABLE IF NOT EXISTS salaries (
      id TEXT PRIMARY KEY,
      user_id TEXT DEFAULT '',
      member_name TEXT NOT NULL,
      role TEXT DEFAULT 'EMPLOYEE',
      department TEXT DEFAULT 'TECH',
      month_key TEXT NOT NULL,
      amount REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'UNPAID',
      paid_at TEXT DEFAULT '',
      notes TEXT DEFAULT '',
      updated_by TEXT DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT ${nowDefault}
    )`,
    `CREATE TABLE IF NOT EXISTS dev_projects (
      id TEXT PRIMARY KEY,
      brand TEXT NOT NULL,
      project_name TEXT NOT NULL,
      stage TEXT NOT NULL DEFAULT 'IN DEV',
      health TEXT NOT NULL DEFAULT 'ON TRACK',
      progress INTEGER NOT NULL DEFAULT 0,
      tech_stack TEXT DEFAULT '',
      lead_dev TEXT DEFAULT '',
      target_date TEXT DEFAULT '',
      repo_url TEXT DEFAULT '',
      live_url TEXT DEFAULT '',
      blockers TEXT DEFAULT '',
      milestones_json TEXT DEFAULT '[]',
      updated_at TEXT NOT NULL DEFAULT ${nowDefault}
    )`,
    `CREATE TABLE IF NOT EXISTS video_calls (
      id TEXT PRIMARY KEY,
      room_name TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      host_id TEXT DEFAULT '',
      host_name TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      scheduled_date TEXT DEFAULT '',
      scheduled_time TEXT DEFAULT '',
      invited_members_json TEXT DEFAULT '[]',
      external_emails_json TEXT DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT ${nowDefault},
      ended_at TEXT DEFAULT ''
    )`,
    `CREATE TABLE IF NOT EXISTS meeting_participants (
      id TEXT PRIMARY KEY,
      room_name TEXT NOT NULL,
      participant_name TEXT NOT NULL,
      participant_email TEXT DEFAULT '',
      joined_at TEXT NOT NULL DEFAULT ${nowDefault},
      left_at TEXT DEFAULT ''
    )`,
    `CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT DEFAULT '',
      user_name TEXT NOT NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      link TEXT DEFAULT '',
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT ${nowDefault}
    )`,
    `CREATE TABLE IF NOT EXISTS sheet_formats (
      sheet_key TEXT PRIMARY KEY,
      formats_json TEXT NOT NULL DEFAULT '{"rows":{},"cols":{},"cells":{}}',
      updated_at TEXT NOT NULL DEFAULT ${nowDefault}
    )`,
    `CREATE TABLE IF NOT EXISTS sheet_sync_links (
      id TEXT PRIMARY KEY,
      spreadsheet_id TEXT NOT NULL,
      sheet_tab TEXT DEFAULT 'Sheet1',
      last_synced_at TEXT DEFAULT '',
      last_direction TEXT DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT ${nowDefault}
    )`,
    `CREATE TABLE IF NOT EXISTS user_notes (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      title TEXT NOT NULL DEFAULT 'Untitled Note',
      content TEXT DEFAULT '',
      color TEXT DEFAULT 'slate',
      is_pinned INTEGER NOT NULL DEFAULT 0,
      shared_with_json TEXT DEFAULT '[]',
      updated_at TEXT NOT NULL DEFAULT ${nowDefault},
      created_at TEXT NOT NULL DEFAULT ${nowDefault}
    )`,
    `CREATE TABLE IF NOT EXISTS chat_conversations (
      id TEXT PRIMARY KEY,
      name TEXT DEFAULT '',
      is_group INTEGER NOT NULL DEFAULT 0,
      member_ids_json TEXT NOT NULL DEFAULT '[]',
      created_by TEXT DEFAULT '',
      last_message_text TEXT DEFAULT '',
      last_message_at TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT ${nowDefault},
      updated_at TEXT NOT NULL DEFAULT ${nowDefault}
    )`,
    `CREATE TABLE IF NOT EXISTS chat_messages (
      id TEXT PRIMARY KEY,
      conversation_id TEXT NOT NULL REFERENCES chat_conversations(id) ON DELETE CASCADE,
      sender_id TEXT NOT NULL,
      sender_name TEXT NOT NULL,
      body TEXT NOT NULL,
      image_url TEXT DEFAULT '',
      read_by_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT ${nowDefault}
    )`,
    `CREATE INDEX IF NOT EXISTS idx_chat_messages_conv ON chat_messages(conversation_id, created_at)`
  ];

  const migrations = [
    `ALTER TABLE tasks ADD COLUMN start_date TEXT DEFAULT ''`,
    `ALTER TABLE tasks ADD COLUMN end_date TEXT DEFAULT ''`,
    `ALTER TABLE users ADD COLUMN allowed_google_email TEXT DEFAULT ''`,
    `ALTER TABLE users ADD COLUMN google_sub TEXT DEFAULT ''`,
    `ALTER TABLE users ADD COLUMN login_enabled INTEGER NOT NULL DEFAULT 1`,
    `ALTER TABLE users ADD COLUMN permissions_json TEXT DEFAULT '[]'`,
    `ALTER TABLE calendar_events ADD COLUMN status TEXT NOT NULL DEFAULT 'PENDING'`,
    `ALTER TABLE calendar_events ADD COLUMN decline_reason TEXT DEFAULT ''`,
    `ALTER TABLE calendar_events ADD COLUMN brand TEXT DEFAULT ''`,
    `ALTER TABLE posts ADD COLUMN posted_link TEXT DEFAULT ''`,
    `ALTER TABLE posts ADD COLUMN client_remarks TEXT DEFAULT ''`,
    `ALTER TABLE posts ADD COLUMN extra_cols_json TEXT DEFAULT '{}'`,
    `ALTER TABLE attendance_logs ADD COLUMN check_out TEXT DEFAULT '-'`,
    `ALTER TABLE dev_projects ADD COLUMN assignees_json TEXT DEFAULT '[]'`,
    `ALTER TABLE dev_projects ADD COLUMN daily_updates_json TEXT DEFAULT '[]'`,
    `ALTER TABLE tasks ADD COLUMN assignees_json TEXT DEFAULT '[]'`,
    `ALTER TABLE tasks ADD COLUMN due_reminder_sent_at TEXT DEFAULT ''`,
    `ALTER TABLE tasks ADD COLUMN brand TEXT DEFAULT ''`,
    `ALTER TABLE chat_messages ADD COLUMN image_url TEXT DEFAULT ''`,
    `ALTER TABLE clients ADD COLUMN contact_name TEXT DEFAULT ''`,
    `ALTER TABLE clients ADD COLUMN contact_email TEXT DEFAULT ''`,
    `ALTER TABLE clients ADD COLUMN contact_phone TEXT DEFAULT ''`,
    `ALTER TABLE clients ADD COLUMN contact_notes TEXT DEFAULT ''`,
    `ALTER TABLE user_notes ADD COLUMN shared_with_json TEXT DEFAULT '[]'`
  ];

  if (isPostgres) {
    // Batch all DDL + IF NOT EXISTS migrations into a single Postgres round-trip
    const pgMigrations = migrations.map((m) => m.replace('ADD COLUMN ', 'ADD COLUMN IF NOT EXISTS '));
    await pgPool.query([...schemaStatements, ...pgMigrations].join(';\n'));
  } else {
    for (const stmt of schemaStatements) {
      sqliteDb.exec(stmt);
    }
    for (const m of migrations) {
      try {
        sqliteDb.exec(m);
      } catch {
        // Column already exists
      }
    }
  }

  await seedDatabaseIfEmpty();
  await Promise.all([
    backfillUserPermissions(),
    seedCalendarEventsIfEmpty(),
    seedAdCampaignsIfEmpty(),
    seedAdWorkbookIfEmpty(),
    seedDevProjectsIfEmpty()
  ]);
}

async function backfillUserPermissions() {
  const users = await queryAll('SELECT id, email, role, permissions_json, allowed_google_email FROM users');
  for (const u of users) {
    const normalizedRole = u.role === 'MANAGER' ? 'EMPLOYEE' : u.role === 'MEMBER' ? 'INTERN' : u.role;
    let perms = [];
    try { perms = JSON.parse(u.permissions_json || '[]'); } catch { perms = []; }
    if (!Array.isArray(perms) || perms.length === 0 || u.role !== normalizedRole || !u.allowed_google_email) {
      const targetPerms = perms.length > 0 ? perms : (ROLE_PRESETS[normalizedRole] || ROLE_PRESETS.INTERN);
      await execute(
        `UPDATE users SET role = ?, permissions_json = ?, allowed_google_email = ? WHERE id = ?`,
        [
          normalizedRole,
          JSON.stringify(targetPerms),
          (u.allowed_google_email || u.email || '').toLowerCase(),
          u.id
        ]
      );
    }
  }
}

async function seedDatabaseIfEmpty() {
  const row = await queryOne('SELECT COUNT(*) as count FROM users');
  if (Number(row?.count || 0) > 0) return;

  const adminEmail = process.env.ADMIN_EMAIL || 'admin@synchronous.com';
  const adminPassword = process.env.ADMIN_PASSWORD || 'admin123';
  const defaultMemberPassword = process.env.DEFAULT_MEMBER_PASSWORD || 'member123';

  const adminPassHash = bcrypt.hashSync(adminPassword, 10);
  const defaultPassHash = bcrypt.hashSync(defaultMemberPassword, 10);

  await execute(
    `INSERT INTO users (id, name, email, password_hash, role, department, performance_rate, score, avatar, avatar_bg, allowed_google_email, login_enabled, permissions_json)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
    ['admin-1', 'Admin (Boss)', adminEmail, adminPassHash, 'ADMIN', 'EXECUTIVE', 100, 100, 'A', 'bg-zinc-900', adminEmail.toLowerCase(), JSON.stringify(ALL_PERMISSIONS)]
  );

  for (const m of initialMembers) {
    const role = ['Shash', 'Vaasu', 'Kanan', 'Komal'].includes(m.name) ? 'EMPLOYEE' : 'INTERN';
    const perms = ROLE_PRESETS[role] || ROLE_PRESETS.INTERN;
    await execute(
      `INSERT INTO users (id, name, email, password_hash, role, department, performance_rate, score, avatar, avatar_bg, allowed_google_email, login_enabled, permissions_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
      [m.id, m.name, m.email, defaultPassHash, role, m.department, m.performanceRate, m.score, m.avatar, m.avatarBg, m.email.toLowerCase(), JSON.stringify(perms)]
    );
  }

  for (const t of initialTasks) {
    await execute(
      `INSERT INTO tasks (
        id, code, title, assignee, column_name, priority, category, platform, type,
        scheduled_date, scheduled_time, edit_status, review_status, status_badge,
        raw_asset_url, final_output_url, admin_notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        t.id, t.code, t.title, t.assignee, t.column, t.priority, t.category, t.platform, t.type,
        t.scheduledDate, t.scheduledTime, t.editStatus, t.reviewStatus, t.statusBadge,
        t.rawAssetUrl || '', t.finalOutputUrl || '', t.adminNotes || ''
      ]
    );
    for (const c of t.chats || []) {
      await execute(
        `INSERT INTO task_chats (task_id, sender, text, time) VALUES (?, ?, ?, ?)`,
        [t.id, c.sender, c.text, c.time]
      );
    }
  }

  for (const p of initialPosts) {
    await execute(
      `INSERT INTO posts (id, date, day_label, badge, company, content_id, title, time, type, assigned_to, status, live_link)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [p.id, p.date, p.dayLabel, p.badge, p.company, p.contentId, p.title, p.time, p.type, p.assignedTo, p.status, p.liveLink || '']
    );
  }

  for (const to of initialTimeOff) {
    await execute(
      `INSERT INTO time_off (id, user_name, from_date, to_date, days, reason, status)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [to.id, to.user, to.from, to.to, to.days, to.reason, to.status]
    );
  }

  for (const r of initialReels) {
    await execute(
      `INSERT INTO reels (id, idx, title, category, featured, video_link, description)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [r.id, r.index, r.title, r.category, r.featured ? 1 : 0, r.videoLink || '', r.description || '']
    );
  }

  for (const c of initialClients) {
    await execute(
      `INSERT INTO clients (id, name, type, status, execution_level, est_completion, budget, lead, due)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [c.id, c.name, c.type, c.status, c.executionLevel, c.estCompletion, c.budget, c.lead, c.due || '']
    );
  }

  for (const a of initialAttendance) {
    await execute(
      `INSERT INTO attendance (id, name, department, status, check_in, notes)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [a.id, a.name, a.department, a.status, a.checkIn || '-', a.notes || '']
    );
  }

  await logAudit({
    actor: { id: 'admin-1', name: 'Admin (Boss)', role: 'ADMIN' },
    action: 'SYSTEM_INIT',
    entityType: 'SYSTEM',
    entityId: dbType,
    details: `Initialized Synchronous Operations database (${dbType}) with seed data`
  });
}

async function seedCalendarEventsIfEmpty() {
  const row = await queryOne('SELECT COUNT(*) as count FROM calendar_events');
  if (Number(row?.count || 0) > 0) return;

  const today = new Date();
  const fmt = (d) => d.toISOString().slice(0, 10);
  const todayStr = fmt(today);
  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);
  const tomorrowStr = fmt(tomorrow);

  await execute(
    `INSERT INTO calendar_events (id, title, note, event_date, event_time, category, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      'ev-1',
      'Weekly Operations & Brand Sync Standup',
      'Reviewed active deliverables across Intelexa AI, BoxFox, and Bworth. Aligned on Q4 reel production timelines and intern task distribution.',
      todayStr,
      '11:00 AM',
      'MEETING',
      'Admin (Boss)'
    ]
  );

  await execute(
    `INSERT INTO calendar_events (id, title, note, event_date, event_time, category, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      'ev-2',
      'Client Shoot & Creative Review',
      'Studio shoot walkthrough for upcoming social media reels and packaging 3D render sign-off.',
      tomorrowStr,
      '03:30 PM',
      'SHOOT',
      'Shash'
    ]
  );
}

async function seedAdCampaignsIfEmpty() {
  const row = await queryOne('SELECT COUNT(*) as count FROM ad_campaigns');
  if (Number(row?.count || 0) > 0) return;

  for (const c of initialAdCampaigns) {
    await execute(
      `INSERT INTO ad_campaigns (
        id, client_name, platform, campaign_name, objective, start_date, end_date,
        status, spend, daily_budget, impressions, reach, clicks, conversions,
        ctr, cpc, cost_per_conv, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        c.id, c.clientName, c.platform, c.campaignName, c.objective,
        c.startDate, c.endDate || '', c.status,
        c.spend || 0, c.dailyBudget || 0, c.impressions || 0, c.reach || 0,
        c.clicks || 0, c.conversions || 0, c.ctr || 0, c.cpc || 0, c.costPerConv || 0,
        c.notes || ''
      ]
    );
  }
}

async function seedAdWorkbookIfEmpty() {
  const existingDaily = await queryAll('SELECT campaign_name, date FROM ad_daily_logs');
  const existingKeys = new Set(
    existingDaily.map((r) => `${String(r.campaign_name || '').toLowerCase()}__${r.date}`)
  );
  for (const d of initialDailyTrackers) {
    const key = `${String(d.campaignName || '').toLowerCase()}__${d.date}`;
    if (existingKeys.has(key)) continue;
    await execute(
      `INSERT INTO ad_daily_logs (
        id, campaign_name, date, day, spend, impressions, reach, clicks, ctr,
        conversions, conv_rate, cost_per_conv, avg_cpc, peak_hours, logins, downloads
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        d.id, d.campaignName, d.date, d.day || '', d.spend || 0, d.impressions || 0,
        d.reach || 0, d.clicks || 0, d.ctr || 0, d.conversions || 0, d.convRate || 0,
        d.costPerConv || 0, d.avgCpc || 0, d.peakHours || '', d.logins || 0, d.downloads || 0
      ]
    );
    existingKeys.add(key);
  }

  const funnelCount = await queryOne('SELECT COUNT(*) as count FROM ad_funnel_rows');
  if (Number(funnelCount?.count || 0) === 0) {
    for (const f of initialSeemeeFunnel) {
      await execute(
        `INSERT INTO ad_funnel_rows (id, stage, event_name, event_count, conv_rate_views, step_rate)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [f.id, f.stage, f.eventName, f.eventCount || 0, f.convRateViews || 0, f.stepRate || 0]
      );
    }
  }

  const acqCount = await queryOne('SELECT COUNT(*) as count FROM app_acquisition_logs');
  if (Number(acqCount?.count || 0) === 0) {
    for (const a of initialAppAcquisition) {
      await execute(
        `INSERT INTO app_acquisition_logs (id, date, all_devices, india, nepal, notes, login_count)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [a.id, a.date, a.allDevices || 0, a.india || 0, a.nepal || 0, a.notes || '', a.loginCount || 0]
      );
    }
  }
}

async function seedDevProjectsIfEmpty() {
  const row = await queryOne('SELECT COUNT(*) AS cnt FROM dev_projects');
  if (Number(row?.cnt || 0) > 0) return;

  const initialDev = [
    {
      id: 'dev-1',
      brand: 'Bworth',
      projectName: 'Bworth Mobile App & Backend API',
      stage: 'QA / TESTING',
      health: 'ON TRACK',
      progress: 80,
      techStack: 'React Native, Node.js, PostgreSQL',
      leadDev: 'Shash',
      targetDate: '24-12-2026',
      repoUrl: 'https://github.com/synchronousbuilddigital',
      liveUrl: '',
      blockers: 'Final Play Store release build verification pending.',
      milestones: [
        { id: 'm1', label: 'Auth & User Onboarding', done: true },
        { id: 'm2', label: 'Core Feed & Wallet APIs', done: true },
        { id: 'm3', label: 'Analytics & Push Notifications', done: true },
        { id: 'm4', label: 'QA Regression & Bug Fixes', done: true },
        { id: 'm5', label: 'Production Store Release', done: false }
      ]
    },
    {
      id: 'dev-2',
      brand: 'SEEMEE',
      projectName: 'SEEMEE E-Commerce Storefront & Checkout',
      stage: 'IN DEV',
      health: 'ON TRACK',
      progress: 60,
      techStack: 'Next.js, Tailwind, Stripe, Postgres',
      leadDev: 'Vaasu',
      targetDate: '30-12-2026',
      repoUrl: 'https://github.com/synchronousbuilddigital',
      liveUrl: '',
      blockers: '',
      milestones: [
        { id: 'm1', label: 'Catalog & Product Filtering', done: true },
        { id: 'm2', label: 'Cart & Wishlist State', done: true },
        { id: 'm3', label: 'Payment Gateway & Webhooks', done: true },
        { id: 'm4', label: 'Order Tracking Dashboard', done: false },
        { id: 'm5', label: 'Performance & SEO Audit', done: false }
      ]
    },
    {
      id: 'dev-3',
      brand: 'Synchronous',
      projectName: 'Operations Dashboard & Payroll Engine',
      stage: 'DEPLOYED',
      health: 'ON TRACK',
      progress: 100,
      techStack: 'React, Vite, Express, Neon Postgres',
      leadDev: 'Shash',
      targetDate: '17-12-2026',
      repoUrl: 'https://github.com/synchronousbuilddigital/Dashboard-Synchronus',
      liveUrl: 'https://dashboard-synchronus.vercel.app',
      blockers: '',
      milestones: [
        { id: 'm1', label: 'RBAC & Google Auth', done: true },
        { id: 'm2', label: 'Post Tracker Sheet & Ads Sync', done: true },
        { id: 'm3', label: 'Attendance Punch In/Out', done: true },
        { id: 'm4', label: 'Admin Payroll & API Pagination', done: true }
      ]
    }
  ];

  for (const p of initialDev) {
    await execute(
      `INSERT INTO dev_projects (id, brand, project_name, stage, health, progress, tech_stack, lead_dev, target_date, repo_url, live_url, blockers, milestones_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        p.id, p.brand, p.projectName, p.stage, p.health, p.progress,
        p.techStack, p.leadDev, p.targetDate, p.repoUrl, p.liveUrl,
        p.blockers, JSON.stringify(p.milestones)
      ]
    );
  }
}

export async function logAudit({ actor, action, entityType, entityId = '', details = '' }) {
  try {
    await execute(
      `INSERT INTO audit_logs (actor_id, actor_name, actor_role, action, entity_type, entity_id, details)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        actor?.id || 'system',
        actor?.name || 'System',
        actor?.role || 'SYSTEM',
        action,
        entityType,
        String(entityId),
        details
      ]
    );
  } catch (err) {
    console.error('Failed to write audit log:', err);
  }
}
