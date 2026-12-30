import React, { useState } from 'react';
import {
  ShieldCheck,
  UserPlus,
  Lock,
  Unlock,
  Trash2,
  Check,
  AlertTriangle,
  Mail
} from 'lucide-react';
import {
  PERMISSION_CATALOG,
  ROLE_PRESETS,
  ALL_PERMISSIONS,
  WORK_ROLES,
  parseWorkRoles,
  formatWorkRoles,
  getCombinedPermissionsForRoles
} from '../constants/permissions';

export default function AccessControlView({
  adminUsers = [],
  auditLogs = [],
  currentUser,
  isDark = true,
  googleClientId = '',
  searchQuery = '',
  onNavigateTab,
  onCreateAdminUser,
  onUpdateUserAccess,
  onDeleteAdminUser
}) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [newUser, setNewUser] = useState({
    name: '',
    allowedGoogleEmail: '',
    role: 'INTERN',
    rolesSelected: ['MARKETING'],
    password: ''
  });
  const [statusMsg, setStatusMsg] = useState('');

  const flash = (msg) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(''), 2500);
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!newUser.name.trim() || !newUser.allowedGoogleEmail.trim()) return;
    const assignedRoles = newUser.rolesSelected.length > 0 ? newUser.rolesSelected : ['TECH'];
    const deptPerms = newUser.role === 'ADMIN'
      ? ALL_PERMISSIONS
      : getCombinedPermissionsForRoles(assignedRoles);
    await onCreateAdminUser({
      name: newUser.name,
      role: newUser.role,
      department: formatWorkRoles(assignedRoles),
      email: newUser.allowedGoogleEmail.trim().toLowerCase(),
      allowedGoogleEmail: newUser.allowedGoogleEmail.trim().toLowerCase(),
      permissions: deptPerms
    });
    setNewUser({ name: '', allowedGoogleEmail: '', role: 'INTERN', rolesSelected: ['MARKETING'], password: '' });
    setShowAddForm(false);
    flash('Authorized user added with assigned roles');
  };

  const togglePermission = async (user, permKey) => {
    const current = Array.isArray(user.permissions) ? user.permissions : [];
    const next = current.includes(permKey)
      ? current.filter((p) => p !== permKey)
      : [...current, permKey];
    await onUpdateUserAccess(user.id, { permissions: next });
    flash(`Updated powers for ${user.name}`);
  };

  const intruderLogs = auditLogs.filter((l) => l.action === 'INTRUDER_BLOCKED');

  const cardSurface = isDark ? 'bg-[#1d1c2c] border-white/5' : 'bg-white border-black/5';
  const inputClass = `w-full p-3 rounded-2xl border outline-none text-xs font-semibold ${
    isDark ? 'bg-zinc-900 border-zinc-800 text-white' : 'bg-zinc-50 border-zinc-200 text-zinc-900'
  }`;

  const tabPerms = PERMISSION_CATALOG.filter((p) => p.group === 'Tabs');
  const actionPerms = PERMISSION_CATALOG.filter((p) => p.group === 'Powers');

  return (
    <div className="space-y-6 animate-in fade-in-50 duration-300">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-extrabold tracking-tight">Access Control &amp; Security</h1>
            {statusMsg && (
              <span className="px-3 py-1 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/20 flex items-center gap-1">
                <Check className="w-3 h-3" />
                {statusMsg}
              </span>
            )}
          </div>
          <p className="text-xs text-zinc-400 mt-1">
            Admin-only portal: authorize specific Google IDs for Employees &amp; Interns and choose their exact feature powers
          </p>
        </div>

        <button
          onClick={() => setShowAddForm((prev) => !prev)}
          className="px-4 py-2 rounded-full text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-md flex items-center gap-1.5"
        >
          <UserPlus className="w-3.5 h-3.5" />
          <span>{showAddForm ? 'Close Form' : 'Authorize New Google ID'}</span>
        </button>
      </div>

      {/* Security Banner */}
      <div className={`p-5 rounded-3xl border shadow-xl flex flex-wrap items-center justify-between gap-4 ${cardSurface}`}>
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <div className="text-sm font-extrabold">Strict Google ID Allowlist Active (Zero Intruder Access)</div>
            <div className="text-xs text-zinc-400">
              Any Google account not listed below—or toggled to Blocked—is immediately rejected on the server and logged.
              {!googleClientId && ' (Set GOOGLE_CLIENT_ID in .env to display the Google Sign-In button on the login screen.)'}
            </div>
          </div>
        </div>
        <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/20">
          {adminUsers.filter((u) => u.loginEnabled).length} Authorized IDs
        </span>
      </div>

      {/* Add Authorized User Form */}
      {showAddForm && (
        <form onSubmit={handleCreate} className={`p-6 rounded-3xl border shadow-xl space-y-4 ${cardSurface}`}>
          <h3 className="text-sm font-extrabold">Add Authorized Employee / Intern Google ID</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="text-[10px] font-bold uppercase text-zinc-400 block mb-1">Full Name</label>
              <input
                type="text"
                required
                value={newUser.name}
                onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
                placeholder="e.g. Riya Sharma"
                className={inputClass}
              />
            </div>
            <div>
              <label className="text-[10px] font-bold uppercase text-zinc-400 block mb-1">Authorized Google Email ID</label>
              <input
                type="email"
                required
                value={newUser.allowedGoogleEmail}
                onChange={(e) => setNewUser({ ...newUser, allowedGoogleEmail: e.target.value })}
                placeholder="riya@gmail.com"
                className={inputClass}
              />
            </div>
            <div>
              <label className="text-[10px] font-bold uppercase text-zinc-400 block mb-1">Role</label>
              <select
                value={newUser.role}
                onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}
                className={inputClass}
              >
                <option value="INTERN">INTERN (Restricted)</option>
                <option value="EMPLOYEE">EMPLOYEE (Standard)</option>
                <option value="ADMIN">ADMIN (Full Power)</option>
              </select>
            </div>
            <div>
              <label className="text-[10px] font-bold uppercase text-zinc-400 block mb-1">Work Roles (Select 1, 2, or All 3)</label>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {WORK_ROLES.map((wr) => {
                  const active = newUser.rolesSelected.includes(wr.key);
                  return (
                    <button
                      key={wr.key}
                      type="button"
                      onClick={() => {
                        const next = active
                          ? (newUser.rolesSelected.length > 1 ? newUser.rolesSelected.filter((r) => r !== wr.key) : newUser.rolesSelected)
                          : [...newUser.rolesSelected, wr.key];
                        setNewUser({ ...newUser, rolesSelected: next });
                      }}
                      className={`px-3 py-2 rounded-xl text-[11px] font-bold border transition-all ${
                        active
                          ? 'bg-indigo-600 text-white border-indigo-500 shadow-sm'
                          : isDark
                          ? 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-white'
                          : 'bg-zinc-50 border-zinc-200 text-zinc-600 hover:text-zinc-900'
                      }`}
                    >
                      {active ? '✓ ' : ''}{wr.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
          <div className="flex items-center justify-between pt-2">
            <span className="text-[11px] text-zinc-400">
              Starts with the {newUser.role} preset powers — you can customize individual checkboxes right after adding.
            </span>
            <button
              type="submit"
              className="px-5 py-2 rounded-full text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-md"
            >
              Authorize &amp; Save
            </button>
          </div>
        </form>
      )}

      {/* User Permissions & Allowlist Cards */}
      <div className="space-y-4">
        {adminUsers
          .filter((u) => {
            const q = searchQuery.toLowerCase().trim();
            if (!q) return true;
            return (
              (u.name || '').toLowerCase().includes(q) ||
              (u.email || '').toLowerCase().includes(q) ||
              (u.allowedGoogleEmail || '').toLowerCase().includes(q) ||
              (u.department || '').toLowerCase().includes(q)
            );
          })
          .map((u) => {
          const isSelf = u.id === currentUser?.id;
          const isAdmin = u.role === 'ADMIN';
          const perms = isAdmin ? ALL_PERMISSIONS : (u.permissions || []);

          return (
            <div key={u.id} className={`p-6 rounded-3xl border shadow-xl space-y-5 ${cardSurface}`}>
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className={`w-11 h-11 rounded-2xl flex items-center justify-center font-extrabold text-white shadow-md ${u.avatarBg || 'bg-indigo-600'}`}>
                    {u.avatar || u.name?.charAt(0)?.toUpperCase()}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-extrabold text-base">{u.name}</h3>
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                        u.role === 'ADMIN'
                          ? 'bg-purple-500/20 text-purple-300'
                          : u.role === 'EMPLOYEE'
                            ? 'bg-sky-500/20 text-sky-300'
                            : 'bg-amber-500/20 text-amber-300'
                      }`}>
                        {u.role}
                      </span>
                      {u.googleLinked && (
                        <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-emerald-500/15 text-emerald-400">
                          Google Bound
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-xs text-zinc-400 mt-1">
                      <Mail className="w-3.5 h-3.5" />
                      <span>Allowed Google ID:</span>
                      <input
                        type="email"
                        defaultValue={u.allowedGoogleEmail || u.email}
                        onBlur={(e) => {
                          const val = e.target.value.trim().toLowerCase();
                          if (val && val !== (u.allowedGoogleEmail || u.email).toLowerCase()) {
                            onUpdateUserAccess(u.id, { allowedGoogleEmail: val });
                            flash(`Updated Google ID for ${u.name}`);
                          }
                        }}
                        className={`px-2.5 py-1 rounded-xl text-xs font-mono border outline-none ${
                          isDark ? 'bg-black/30 border-white/10 text-white' : 'bg-zinc-50 border-zinc-200 text-zinc-900'
                        }`}
                      />
                    </div>
                  </div>
                </div>

                {/* Role, Multi-Work-Role & Login Enable Controls */}
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1 flex-wrap">
                    {WORK_ROLES.map((wr) => {
                      const userRoles = parseWorkRoles(u.department);
                      const active = userRoles.includes(wr.key);
                      return (
                        <button
                          key={wr.key}
                          type="button"
                          onClick={() => {
                            const nextRoles = active
                              ? (userRoles.length > 1 ? userRoles.filter((r) => r !== wr.key) : userRoles)
                              : [...userRoles, wr.key];
                            const nextDept = formatWorkRoles(nextRoles);
                            onUpdateUserAccess(u.id, {
                              department: nextDept,
                              ...(u.role !== 'ADMIN' ? { permissions: getCombinedPermissionsForRoles(nextRoles) } : {})
                            });
                            flash(`${u.name} roles: ${nextDept}`);
                          }}
                          className={`px-2.5 py-1 rounded-full text-[10px] font-bold border transition-all ${
                            active
                              ? 'bg-indigo-600 text-white border-indigo-500'
                              : isDark
                              ? 'bg-zinc-900 border-white/10 text-zinc-400 hover:text-white'
                              : 'bg-zinc-100 border-zinc-200 text-zinc-500 hover:text-zinc-900'
                          }`}
                        >
                          {active ? '✓ ' : ''}{wr.label}
                        </button>
                      );
                    })}
                  </div>

                  <select
                    disabled={isSelf}
                    value={u.role}
                    onChange={(e) => {
                      const nextRole = e.target.value;
                      onUpdateUserAccess(u.id, {
                        role: nextRole,
                        permissions: ROLE_PRESETS[nextRole] || ROLE_PRESETS.INTERN
                      });
                      flash(`${u.name} role changed to ${nextRole}`);
                    }}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold border outline-none ${
                      isDark ? 'bg-zinc-900 border-white/10 text-white' : 'bg-zinc-100 border-zinc-200 text-zinc-900'
                    } disabled:opacity-50`}
                  >
                    <option value="ADMIN">ADMIN</option>
                    <option value="EMPLOYEE">EMPLOYEE</option>
                    <option value="INTERN">INTERN</option>
                  </select>

                  <button
                    disabled={isSelf}
                    onClick={() => {
                      onUpdateUserAccess(u.id, { loginEnabled: !u.loginEnabled });
                      flash(`${u.name} login ${!u.loginEnabled ? 'enabled' : 'blocked'}`);
                    }}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 transition-all disabled:opacity-50 ${
                      u.loginEnabled
                        ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                        : 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                    }`}
                  >
                    {u.loginEnabled ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                    <span>{u.loginEnabled ? 'Login Allowed' : 'Login Blocked'}</span>
                  </button>

                  {!isAdmin && onNavigateTab && (
                    <button
                      type="button"
                      onClick={() => onNavigateTab('Team', { search: u.name })}
                      className="px-3 py-1.5 rounded-full text-[11px] font-bold bg-sky-500/15 text-sky-400 hover:bg-sky-500/25 border border-sky-500/20"
                    >
                      Team Card ↗
                    </button>
                  )}

                  {!isSelf && (
                    <button
                      onClick={() => {
                        onDeleteAdminUser(u.id);
                        flash(`Revoked ${u.name}`);
                      }}
                      className="p-2 rounded-full text-zinc-400 hover:text-rose-500 hover:bg-rose-500/10"
                      title="Revoke & Remove User"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* Granular Powers Selector */}
              {isAdmin ? (
                <div className="p-3 rounded-2xl bg-purple-500/10 border border-purple-500/20 text-xs text-purple-300 font-semibold">
                  ADMIN has highest power — unrestricted access to all tabs, actions, and security controls.
                </div>
              ) : (
                <div className="space-y-3 pt-2 border-t border-white/5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                      Choose Specific Powers ({perms.length}/{ALL_PERMISSIONS.length} enabled)
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => { onUpdateUserAccess(u.id, { permissions: ROLE_PRESETS.INTERN }); flash('Applied Intern preset'); }}
                        className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-white/5 hover:bg-white/10 text-zinc-300"
                      >
                        Intern Preset
                      </button>
                      <button
                        onClick={() => { onUpdateUserAccess(u.id, { permissions: ROLE_PRESETS.EMPLOYEE }); flash('Applied Employee preset'); }}
                        className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-white/5 hover:bg-white/10 text-zinc-300"
                      >
                        Employee Preset
                      </button>
                      <button
                        onClick={() => { onUpdateUserAccess(u.id, { permissions: ALL_PERMISSIONS }); flash('Granted all powers'); }}
                        className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-300"
                      >
                        Select All
                      </button>
                    </div>
                  </div>

                  <div>
                    <div className="text-[10px] font-bold uppercase text-zinc-500 mb-1.5">Visible Tabs</div>
                    <div className="flex flex-wrap gap-1.5">
                      {tabPerms.map((p) => {
                        const active = perms.includes(p.key);
                        return (
                          <button
                            key={p.key}
                            onClick={() => togglePermission(u, p.key)}
                            className={`px-3 py-1 rounded-full text-[11px] font-bold border transition-all ${
                              active
                                ? 'bg-indigo-600 border-indigo-500 text-white shadow-sm'
                                : isDark
                                  ? 'bg-white/5 border-white/10 text-zinc-400 hover:text-white'
                                  : 'bg-zinc-100 border-zinc-200 text-zinc-500'
                            }`}
                          >
                            {active ? '✓ ' : '+ '}
                            {p.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <div className="text-[10px] font-bold uppercase text-zinc-500 mb-1.5">Action Powers</div>
                    <div className="flex flex-wrap gap-1.5">
                      {actionPerms.map((p) => {
                        const active = perms.includes(p.key);
                        return (
                          <button
                            key={p.key}
                            onClick={() => togglePermission(u, p.key)}
                            className={`px-3 py-1 rounded-full text-[11px] font-bold border transition-all ${
                              active
                                ? 'bg-emerald-600 border-emerald-500 text-white shadow-sm'
                                : isDark
                                  ? 'bg-white/5 border-white/10 text-zinc-400 hover:text-white'
                                  : 'bg-zinc-100 border-zinc-200 text-zinc-500'
                            }`}
                          >
                            {active ? '✓ ' : '+ '}
                            {p.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Blocked Intruder Attempts Log */}
      <div className={`p-6 rounded-3xl border shadow-xl space-y-3 ${cardSurface}`}>
        <div className="flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-500" />
          <h3 className="text-sm font-extrabold">Blocked Intruder / Unauthorized Login Attempts ({intruderLogs.length})</h3>
        </div>
        {intruderLogs.length === 0 ? (
          <p className="text-xs text-zinc-400">No unauthorized login attempts recorded.</p>
        ) : (
          <div className="space-y-2">
            {intruderLogs.slice(0, 10).map((log) => (
              <div key={log.id} className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
                <span className="font-semibold text-rose-300 break-words">{log.details}</span>
                <span className="font-mono text-[10px] sm:text-[11px] text-zinc-400 shrink-0">{log.created_at}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
