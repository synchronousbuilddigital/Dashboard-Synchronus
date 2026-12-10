import React, { useState, useEffect } from 'react';
import { useTheme } from '../context/ThemeContext';
import { X } from 'lucide-react';

export default function AddMemberModal({ isOpen, onClose, onAddMember }) {
  const { themeMode, isDark } = useTheme();
  const isEmber = themeMode === 'ember';

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [allowedGoogleEmail, setAllowedGoogleEmail] = useState('');
  const [role, setRole] = useState('INTERN');
  const [rolesSelected, setRolesSelected] = useState(['MARKETING']);

  useEffect(() => {
    if (isOpen) {
      setName('');
      setEmail('');
      setAllowedGoogleEmail('');
      setRole('INTERN');
      setRolesSelected(['MARKETING']);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name || !email) return;

    const initials = name.charAt(0).toUpperCase();
    const colors = ['bg-orange-500', 'bg-blue-600', 'bg-purple-600', 'bg-rose-500', 'bg-emerald-600', 'bg-amber-600'];
    const randomColor = colors[Math.floor(Math.random() * colors.length)];

    const assignedRoles = rolesSelected.length > 0 ? rolesSelected : ['TECH'];
    onAddMember({
      id: `m_${Date.now()}`,
      name,
      email,
      allowedGoogleEmail: (allowedGoogleEmail || email).trim().toLowerCase(),
      role,
      department: assignedRoles.join(', '),
      performanceRate: 50,
      activeTasks: 0,
      score: 0,
      avatar: initials,
      avatarBg: randomColor,
      tasks: []
    });

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in-50">
      <div className={`w-full max-w-md rounded-3xl border p-6 md:p-8 relative shadow-2xl transition-all ${
        isDark ? 'bg-[#1d1c2c] border-white/10 text-white' : 'bg-white border-zinc-200 text-zinc-900'
      }`}>
        <button
          onClick={onClose}
          className="absolute right-5 top-5 p-1.5 rounded-full hover:bg-zinc-100 dark:hover:bg-white/10 text-zinc-400"
        >
          <X className="w-5 h-5" />
        </button>

        <h2 className="text-xl font-extrabold tracking-tight mb-4">
          Add <span className="text-indigo-400">Team Member</span>
        </h2>

        <form onSubmit={handleSubmit} className="space-y-4 text-xs font-semibold">
          <div>
            <label className="block text-zinc-400 uppercase tracking-wider mb-1 text-[10px]">FULL NAME</label>
            <input
              type="text"
              required
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="e.g. Yash Bansal"
              className={`w-full p-3 rounded-2xl border outline-none font-bold ${
                isDark ? 'bg-zinc-900 border-zinc-800 text-white' : 'bg-zinc-50 border-zinc-200 text-zinc-900'
              }`}
            />
          </div>

          <div>
            <label className="block text-zinc-400 uppercase tracking-wider mb-1 text-[10px]">EMAIL ADDRESS</label>
            <input
              type="email"
              required
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="e.g. yash@synchronous.com"
              className={`w-full p-3 rounded-2xl border outline-none font-bold ${
                isDark ? 'bg-zinc-900 border-zinc-800 text-white' : 'bg-zinc-50 border-zinc-200 text-zinc-900'
              }`}
            />
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-zinc-400 uppercase tracking-wider mb-1.5 text-[10px]">WORK ROLES (SELECT 1, 2, OR ALL 3)</label>
              <div className="flex flex-wrap gap-2">
                {['TECH', 'MARKETING', 'SOCIAL MEDIA'].map((rk) => {
                  const active = rolesSelected.includes(rk);
                  return (
                    <button
                      key={rk}
                      type="button"
                      onClick={() => {
                        setRolesSelected((prev) =>
                          prev.includes(rk)
                            ? (prev.length > 1 ? prev.filter((x) => x !== rk) : prev)
                            : [...prev, rk]
                        );
                      }}
                      className={`px-3 py-2 rounded-xl text-[11px] font-bold border transition-all ${
                        active
                          ? 'bg-indigo-600 text-white border-indigo-500'
                          : isDark
                          ? 'bg-zinc-900 border-zinc-800 text-zinc-400'
                          : 'bg-zinc-50 border-zinc-200 text-zinc-600'
                      }`}
                    >
                      {active ? '✓ ' : ''}{rk}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-zinc-400 uppercase tracking-wider mb-1 text-[10px]">ACCESS ROLE</label>
              <select
                value={role}
                onChange={e => setRole(e.target.value)}
                className={`w-full p-3 rounded-2xl border outline-none font-bold ${
                  isDark ? 'bg-zinc-900 border-zinc-800 text-white' : 'bg-zinc-50 border-zinc-200 text-zinc-900'
                }`}
              >
                <option value="INTERN">INTERN</option>
                <option value="EMPLOYEE">EMPLOYEE</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-zinc-400 uppercase tracking-wider mb-1 text-[10px]">ALLOWED GOOGLE ID (FOR LOGIN)</label>
            <input
              type="email"
              value={allowedGoogleEmail}
              onChange={e => setAllowedGoogleEmail(e.target.value)}
              placeholder="Defaults to Email Address above"
              className={`w-full p-3 rounded-2xl border outline-none font-bold ${
                isDark ? 'bg-zinc-900 border-zinc-800 text-white' : 'bg-zinc-50 border-zinc-200 text-zinc-900'
              }`}
            />
          </div>

          <div className="pt-2">
            <button
              type="submit"
              className="w-full py-3.5 rounded-2xl text-xs font-bold uppercase tracking-wider bg-indigo-600 hover:bg-indigo-700 text-white shadow-lg shadow-indigo-600/25 transition-all active:scale-98"
            >
              Add Member
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
