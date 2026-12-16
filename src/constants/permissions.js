export const PERMISSION_CATALOG = [
  // Page / Tab Visibility
  { key: 'view_overview', label: 'Overview', group: 'Tabs' },
  { key: 'view_calendar', label: 'Calendar', group: 'Tabs' },
  { key: 'view_events', label: 'Events', group: 'Tabs' },
  { key: 'view_team', label: 'Team Roster', group: 'Tabs' },
  { key: 'view_tasks', label: 'Tasks Board', group: 'Tabs' },
  { key: 'view_posts', label: 'Post Tracker', group: 'Tabs' },
  { key: 'view_ads', label: 'Campaigns / Ads', group: 'Tabs' },
  { key: 'view_timeoff', label: 'Time Off', group: 'Tabs' },
  { key: 'view_brandsync', label: 'Brands', group: 'Tabs' },
  { key: 'view_dev_tracker', label: 'Dev Tracker (Tech)', group: 'Tabs' },
  { key: 'view_attendance', label: 'Attendance', group: 'Tabs' },
  { key: 'view_audit', label: 'Audit Log', group: 'Tabs' },

  // Action Powers
  { key: 'manage_tasks', label: 'Create / Edit / Delete Tasks', group: 'Powers' },
  { key: 'manage_events', label: 'Create / Edit / Delete Events', group: 'Powers' },
  { key: 'manage_posts', label: 'Schedule / Delete Posts', group: 'Powers' },
  { key: 'manage_ads', label: 'Edit Ads Sheet & Import/Export CSV', group: 'Powers' },
  { key: 'approve_timeoff', label: 'Approve / Reject Leave Requests', group: 'Powers' },
  { key: 'manage_brandsync', label: 'Manage Client Projects', group: 'Powers' },
  { key: 'manage_dev_tracker', label: 'Manage Tech Dev Tracker', group: 'Powers' },
  { key: 'manage_team', label: 'Add / Remove Team Members', group: 'Powers' },
  { key: 'manage_attendance', label: 'Mark Team Attendance', group: 'Powers' }
];

export const ALL_PERMISSIONS = PERMISSION_CATALOG.map((p) => p.key);

export const ROLE_PRESETS = {
  ADMIN: ALL_PERMISSIONS,
  EMPLOYEE: [
    'view_overview',
    'view_calendar',
    'view_events',
    'view_team',
    'view_tasks',
    'view_posts',
    'view_ads',
    'view_production',
    'view_brandsync',
    'view_attendance',
    'manage_tasks',
    'manage_events',
    'manage_posts',
    'manage_ads'
  ],
  INTERN: [
    'view_overview',
    'view_calendar',
    'view_events',
    'view_tasks',
    'view_attendance'
  ]
};

export const WORK_ROLES = [
  { key: 'TECH', label: 'TECH' },
  { key: 'MARKETING', label: 'MARKETING' },
  { key: 'SOCIAL MEDIA', label: 'SOCIAL MEDIA' }
];

export const DEPARTMENT_PROFILES = {
  TECH: {
    label: 'Tech',
    permissions: [
      'view_overview', 'view_calendar', 'view_events', 'view_team',
      'view_tasks', 'view_brandsync', 'view_dev_tracker', 'view_attendance',
      'manage_tasks', 'manage_events', 'manage_dev_tracker'
    ],
    overviewViews: ['tasks', 'team'],
    defaultOverviewView: 'tasks',
    taskCategories: ['TECH', 'ENGINEERING', 'DEV', 'DEVELOPMENT', 'GENERAL'],
    projectKeywords: ['tech', 'web app', 'react native', 'backend', 'cloud', 'ecosystem', 'fintech', 'platform', 'app', 'ai']
  },
  MARKETING: {
    label: 'Marketing',
    permissions: [
      'view_overview', 'view_calendar', 'view_events', 'view_team',
      'view_tasks', 'view_ads', 'view_brandsync', 'view_attendance',
      'manage_tasks', 'manage_events', 'manage_ads'
    ],
    overviewViews: ['ads', 'tasks', 'team'],
    defaultOverviewView: 'ads',
    taskCategories: ['MARKETING', 'DIGITAL MARKETING', 'ADS', 'GROWTH', 'GENERAL'],
    projectKeywords: ['marketing', 'growth', 'commerce', 'e-commerce', 'ads', 'seo', 'seeme', 'bworth']
  },
  'SOCIAL MEDIA': {
    label: 'Social Media',
    permissions: [
      'view_overview', 'view_calendar', 'view_events', 'view_team',
      'view_tasks', 'view_posts', 'view_brandsync', 'view_attendance',
      'manage_tasks', 'manage_events', 'manage_posts'
    ],
    overviewViews: ['content', 'tasks', 'team'],
    defaultOverviewView: 'content',
    taskCategories: ['SOCIAL MEDIA', 'CONTENT', 'DESIGN', 'GENERAL'],
    projectKeywords: ['social', 'content', 'branding', 'identity', 'media', 'fashion', 'closet', 'boxfox', 'rym', 'orbit']
  }
};

export function parseWorkRoles(department = '') {
  const raw = String(department || '').toUpperCase();
  if (!raw.trim()) return ['TECH'];
  if (raw.includes('EXECUTIVE') || raw === 'ALL') return ['TECH', 'MARKETING', 'SOCIAL MEDIA'];

  const found = new Set();
  const parts = raw.split(',').map((s) => s.trim()).filter(Boolean);
  for (const part of parts) {
    if (part.includes('TECH') || part.includes('DEV') || part.includes('ENG')) found.add('TECH');
    if (part.includes('MARKETING') || part.includes('ADS') || part.includes('GROWTH')) found.add('MARKETING');
    if (part.includes('SOCIAL') || part.includes('CONTENT') || part.includes('DESIGN')) found.add('SOCIAL MEDIA');
  }
  return found.size > 0 ? Array.from(found) : ['TECH'];
}

export function formatWorkRoles(roles = []) {
  const valid = WORK_ROLES.map((r) => r.key).filter((k) => roles.includes(k));
  return valid.length > 0 ? valid.join(', ') : 'TECH';
}

export function getCombinedPermissionsForRoles(roles = []) {
  const permSet = new Set();
  roles.forEach((roleKey) => {
    const profile = DEPARTMENT_PROFILES[roleKey];
    if (profile) {
      profile.permissions.forEach((p) => permSet.add(p));
    }
  });
  return Array.from(permSet);
}

export function getDepartmentScope(user) {
  const allThree = ['TECH', 'MARKETING', 'SOCIAL MEDIA'];
  if (!user || user.role === 'ADMIN' || String(user.department || '').toUpperCase().includes('EXECUTIVE')) {
    return {
      isUnrestricted: true,
      roles: allThree,
      label: 'All Roles (Tech • Marketing • Social Media)',
      overviewViews: ['ads', 'tasks', 'team', 'content'],
      defaultOverviewView: 'ads',
      hasRole: () => true,
      matchesTask: () => true,
      matchesProject: () => true,
      matchesMember: () => true
    };
  }

  const roles = parseWorkRoles(user.department);
  const isAllThree = roles.length === 3;
  const overviewSet = new Set(['tasks', 'team']);
  if (roles.includes('MARKETING')) overviewSet.add('ads');
  if (roles.includes('SOCIAL MEDIA')) overviewSet.add('content');

  const defaultOverviewView = roles.includes('MARKETING')
    ? 'ads'
    : roles.includes('SOCIAL MEDIA')
    ? 'content'
    : 'tasks';

  const taskCats = new Set();
  const projKeywords = [];
  roles.forEach((rk) => {
    const p = DEPARTMENT_PROFILES[rk];
    if (p) {
      p.taskCategories.forEach((c) => taskCats.add(c));
      projKeywords.push(...p.projectKeywords);
    }
  });

  const userNameLower = String(user.name || '').trim().toLowerCase();

  return {
    isUnrestricted: isAllThree,
    roles,
    label: roles.map((r) => DEPARTMENT_PROFILES[r]?.label || r).join(' + '),
    overviewViews: ['ads', 'tasks', 'team', 'content'].filter((v) => overviewSet.has(v)),
    defaultOverviewView,
    hasRole: (rk) => roles.includes(rk),
    matchesTask: (task) => {
      if (!task) return false;
      if (isAllThree) return true;
      const assigneeMatch = userNameLower && String(task.assignee || '').trim().toLowerCase() === userNameLower;
      if (assigneeMatch) return true;
      const cat = String(task.category || '').toUpperCase().trim();
      return taskCats.has(cat);
    },
    matchesProject: (proj) => {
      if (!proj) return false;
      if (isAllThree || projKeywords.length === 0) return true;
      const hay = `${proj.name || ''} ${proj.type || ''}`.toLowerCase();
      return projKeywords.some((kw) => hay.includes(kw));
    },
    matchesMember: (member) => {
      if (!member) return false;
      if (isAllThree || String(member.id) === String(user.id)) return true;
      const mRoles = parseWorkRoles(member.department);
      return mRoles.some((rk) => roles.includes(rk));
    }
  };
}
