export const PERMISSION_CATALOG = [
  // Page / Tab Visibility
  { key: 'view_overview', label: 'Overview', group: 'Tabs' },
  { key: 'view_calendar', label: 'Calendar', group: 'Tabs' },
  { key: 'view_events', label: 'Events', group: 'Tabs' },
  { key: 'view_team', label: 'Team Roster', group: 'Tabs' },
  { key: 'view_tasks', label: 'Tasks Kanban', group: 'Tabs' },
  { key: 'view_posts', label: 'Post Tracker', group: 'Tabs' },
  { key: 'view_ads', label: 'Campaigns / Ads', group: 'Tabs' },
  { key: 'view_timeoff', label: 'Time Off', group: 'Tabs' },
  { key: 'view_brandsync', label: 'Brands', group: 'Tabs' },
  { key: 'view_attendance', label: 'Attendance', group: 'Tabs' },
  { key: 'view_audit', label: 'Audit Log', group: 'Tabs' },

  // Action Powers
  { key: 'manage_tasks', label: 'Create / Edit / Delete Tasks', group: 'Powers' },
  { key: 'manage_events', label: 'Create / Edit / Delete Events', group: 'Powers' },
  { key: 'manage_posts', label: 'Schedule / Delete Posts', group: 'Powers' },
  { key: 'manage_ads', label: 'Edit Ads Sheet & Import/Export CSV', group: 'Powers' },
  { key: 'approve_timeoff', label: 'Approve / Reject Leave Requests', group: 'Powers' },
  { key: 'manage_brandsync', label: 'Manage Client Projects', group: 'Powers' },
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
    'view_timeoff',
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
    'view_timeoff',
    'view_attendance'
  ]
};
