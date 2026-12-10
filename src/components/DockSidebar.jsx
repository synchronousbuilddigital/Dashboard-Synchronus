import React from 'react';
import { useTheme } from '../context/ThemeContext';
import { 
  LayoutDashboard, 
  Users, 
  CheckSquare, 
  Calendar, 
  Clock, 
  Film, 
  Briefcase, 
  TrendingUp, 
  UserCheck, 
  Settings,
  Bell,
  Sparkles
} from 'lucide-react';

export default function DockSidebar({ activeTab, setActiveTab }) {
  const { themeMode, isDark } = useTheme();

  const navItems = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'team', label: 'Team', icon: Users },
    { id: 'tasks', label: 'Tasks', icon: CheckSquare },
    { id: 'post-tracker', label: 'Post Tracker', icon: Calendar },
    { id: 'time-off', label: 'Time Off', icon: Clock },
    { id: 'clients', label: 'Brands', icon: Briefcase },
    { id: 'velocity', label: 'Velocity & AI', icon: TrendingUp },
    { id: 'attendance', label: 'Attendance', icon: UserCheck },
  ];

  const isEmber = themeMode === 'ember';

  return (
    <aside className="fixed left-5 top-5 bottom-5 z-40 hidden md:flex flex-col items-center justify-between p-3 rounded-3xl transition-all duration-300 backdrop-blur-2xl border shadow-xl w-18"
      style={{
        backgroundColor: isEmber 
          ? 'rgba(18, 20, 29, 0.85)' 
          : (isDark ? 'rgba(26, 29, 40, 0.9)' : 'rgba(255, 255, 255, 0.9)'),
        borderColor: isEmber 
          ? 'rgba(255, 90, 31, 0.15)' 
          : (isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.06)')
      }}
    >
      {/* Brand Icon Top */}
      <div className="flex flex-col items-center gap-2">
        <div className={`w-11 h-11 rounded-2xl flex items-center justify-center font-bold text-lg transition-transform hover:scale-105 cursor-pointer shadow-md ${
          isEmber 
            ? 'bg-gradient-to-br from-orange-500 to-amber-600 text-white shadow-orange-500/30' 
            : 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900'
        }`}>
          {isEmber ? '✦' : '■'}
        </div>
      </div>

      {/* Navigation Icons Dock */}
      <nav className="flex flex-col items-center gap-1.5 my-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;

          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              title={item.label}
              className={`group relative p-2.5 rounded-2xl transition-all duration-200 flex items-center justify-center ${
                isActive
                  ? isEmber
                    ? 'bg-orange-500/20 text-orange-400 ring-1 ring-orange-500/40 shadow-lg shadow-orange-500/20'
                    : (isDark 
                        ? 'bg-zinc-800 text-indigo-400 ring-1 ring-zinc-700' 
                        : 'bg-zinc-100 text-zinc-900 shadow-sm ring-1 ring-zinc-200')
                  : 'text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100/50 dark:hover:bg-zinc-800/40'
              }`}
            >
              <Icon className="w-5 h-5 transition-transform group-hover:scale-110" />

              {/* Tooltip on hover */}
              <div className="absolute left-16 px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto transition-all duration-200 z-50 shadow-xl border backdrop-blur-md bg-zinc-900 text-white border-zinc-700 dark:bg-zinc-800">
                {item.label}
              </div>
            </button>
          );
        })}
      </nav>

      {/* Bottom Profile / Settings */}
      <div className="flex flex-col items-center gap-2 pt-2 border-t border-zinc-200/40 dark:border-zinc-800/60">
        <button 
          title="Notifications"
          className="p-2 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800/50 transition-colors"
        >
          <Bell className="w-4 h-4" />
        </button>
        <div className={`w-9 h-9 rounded-full ring-2 flex items-center justify-center text-xs font-bold overflow-hidden cursor-pointer transition-transform hover:scale-105 ${
          isEmber ? 'ring-orange-500/50' : 'ring-indigo-500/40'
        }`}>
          <img 
            src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80" 
            alt="User profile" 
            className="w-full h-full object-cover"
          />
        </div>
      </div>
    </aside>
  );
}
