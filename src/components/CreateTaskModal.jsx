import React, { useState, useEffect } from 'react';
import { useTheme } from '../context/ThemeContext';
import { X } from 'lucide-react';
import DatePickerField, { getLocalIsoDate } from './DatePickerField';

export default function CreateTaskModal({ isOpen, onClose, onSaveTask, editTask = null, members = [], brands = [] }) {
  const { themeMode, isDark } = useTheme();
  const isEmber = themeMode === 'ember';

  const todayIso = getLocalIsoDate();

  const defaultAssignee = members[0]?.name || 'Harshit';
  const defaultForm = {
    title: '',
    code: `SYN${Math.floor(100 + Math.random() * 900)}`,
    assignee: defaultAssignee,
    assignees: defaultAssignee ? [defaultAssignee] : [],
    column: 'PENDING',
    priority: 'MEDIUM',
    category: 'CONTENT',
    platform: 'INSTAGRAM',
    type: 'REEL',
    brand: '',
    startDate: todayIso,
    endDate: todayIso,
    scheduledDate: todayIso,
    scheduledTime: '11:00 AM',
    editStatus: 'IN QUEUE',
    reviewStatus: 'PENDING',
    statusBadge: 'PENDING',
    rawAssetUrl: 'https://drive.google.com/raw-asset',
    finalOutputUrl: '',
    adminNotes: '',
    chats: []
  };

  const [form, setForm] = useState(defaultForm);

  useEffect(() => {
    if (editTask) {
      const parsedAssignees = Array.isArray(editTask.assignees) && editTask.assignees.length > 0
        ? editTask.assignees
        : editTask.assignee
        ? String(editTask.assignee).split(',').map((s) => s.trim()).filter(Boolean)
        : [];
      setForm({ ...editTask, brand: editTask.brand || '', assignees: parsedAssignees, assignee: parsedAssignees.join(', ') || editTask.assignee });
    } else {
      const first = members[0]?.name || 'Harshit';
      setForm({
        ...defaultForm,
        code: `SYN${Math.floor(100 + Math.random() * 900)}`,
        assignee: first,
        assignees: first ? [first] : []
      });
    }
  }, [editTask, isOpen]);

  if (!isOpen) return null;

  const toggleAssignee = (name) => {
    setForm((prev) => {
      const cur = Array.isArray(prev.assignees) ? prev.assignees : [];
      const exists = cur.includes(name);
      const next = exists ? cur.filter((n) => n !== name) : [...cur, name];
      return {
        ...prev,
        assignees: next,
        assignee: next.join(', ')
      };
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.title) return;
    const assignees = Array.isArray(form.assignees) && form.assignees.length > 0
      ? form.assignees
      : form.assignee
      ? [form.assignee]
      : [members[0]?.name || 'Harshit'];
    onSaveTask({
      ...form,
      assignees,
      assignee: assignees.join(', '),
      id: editTask ? editTask.id : `task_${Date.now()}`
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in-50">
      <div className={`w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-3xl border p-6 md:p-8 relative shadow-2xl transition-all ${
        isDark ? 'bg-[#1d1c2c] border-white/10 text-white' : 'bg-white border-zinc-200 text-zinc-900'
      }`}>
        <button
          onClick={onClose}
          className="absolute right-5 top-5 p-1.5 rounded-full hover:bg-zinc-100 dark:hover:bg-white/10 text-zinc-400"
        >
          <X className="w-5 h-5" />
        </button>

        <h2 className="text-xl font-extrabold tracking-tight mb-4">
          {editTask ? 'Edit' : 'Create'} <span className="text-indigo-400">Task</span>
        </h2>

        <form onSubmit={handleSubmit} className="space-y-4 text-xs font-semibold">
          <div>
            <label className="block text-zinc-400 uppercase tracking-wider mb-1 text-[10px]">TASK TITLE</label>
            <input
              type="text"
              required
              value={form.title}
              onChange={e => setForm({ ...form, title: e.target.value })}
              placeholder="e.g. Intelexa AI Product Video"
              className={`w-full p-3 rounded-2xl border outline-none font-bold ${
                isDark ? 'bg-zinc-900 border-zinc-800 text-white' : 'bg-zinc-50 border-zinc-200 text-zinc-900'
              }`}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-zinc-400 uppercase tracking-wider mb-1 text-[10px]">CODE</label>
              <input
                type="text"
                value={form.code}
                onChange={e => setForm({ ...form, code: e.target.value })}
                className={`w-full p-3 rounded-2xl border outline-none font-bold ${
                  isDark ? 'bg-zinc-900 border-zinc-800 text-white' : 'bg-zinc-50 border-zinc-200 text-zinc-900'
                }`}
              />
            </div>
            <div>
              <label className="block text-zinc-400 uppercase tracking-wider mb-1 text-[10px]">PRIORITY</label>
              <select
                value={form.priority}
                onChange={e => setForm({ ...form, priority: e.target.value })}
                className={`w-full p-3 rounded-2xl border outline-none font-bold ${
                  isDark ? 'bg-zinc-900 border-zinc-800 text-white' : 'bg-zinc-50 border-zinc-200 text-zinc-900'
                }`}
              >
                <option value="HIGH">HIGH</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="LOW">LOW</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-zinc-400 uppercase tracking-wider mb-1.5 text-[10px]">
              ASSIGNEES (SELECT 1 OR MULTIPLE)
            </label>
            <div className="flex flex-wrap gap-1.5">
              {members.map((m) => {
                const selected = Array.isArray(form.assignees) && form.assignees.includes(m.name);
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => toggleAssignee(m.name)}
                    className={`px-3 py-1.5 rounded-full text-[11px] font-bold border transition-all ${
                      selected
                        ? 'bg-indigo-600 text-white border-indigo-500 shadow-sm'
                        : isDark
                        ? 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:border-indigo-500/40'
                        : 'bg-zinc-100 border-zinc-200 text-zinc-700 hover:border-indigo-400'
                    }`}
                  >
                    {selected ? '✓ ' : ''}{m.name} <span className="opacity-65">({m.department})</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-zinc-400 uppercase tracking-wider mb-1 text-[10px]">CATEGORY</label>
              <select
                value={form.category}
                onChange={e => setForm({ ...form, category: e.target.value })}
                className={`w-full p-3 rounded-2xl border outline-none font-bold ${
                  isDark ? 'bg-zinc-900 border-zinc-800 text-white' : 'bg-zinc-50 border-zinc-200 text-zinc-900'
                }`}
              >
                <option value="CONTENT">CONTENT</option>
                <option value="DESIGN">DESIGN</option>
                <option value="TECH">TECH</option>
                <option value="GENERAL">GENERAL</option>
              </select>
            </div>
            <div>
              <label className="block text-zinc-400 uppercase tracking-wider mb-1 text-[10px]">PLATFORM</label>
              <input
                type="text"
                value={form.platform}
                onChange={e => setForm({ ...form, platform: e.target.value })}
                placeholder="e.g. INSTAGRAM"
                className={`w-full p-3 rounded-2xl border outline-none font-bold ${
                  isDark ? 'bg-zinc-900 border-zinc-800 text-white' : 'bg-zinc-50 border-zinc-200 text-zinc-900'
                }`}
              />
            </div>
            <div>
              <label className="block text-zinc-400 uppercase tracking-wider mb-1 text-[10px]">COLUMN</label>
              <select
                value={form.column}
                onChange={e => setForm({ ...form, column: e.target.value, statusBadge: e.target.value === 'COMPLETED' ? 'COMPLETE' : e.target.value === 'WORKING' ? 'IN PROGRESS' : 'PENDING' })}
                className={`w-full p-3 rounded-2xl border outline-none font-bold ${
                  isDark ? 'bg-zinc-900 border-zinc-800 text-white' : 'bg-zinc-50 border-zinc-200 text-zinc-900'
                }`}
              >
                <option value="PENDING">PENDING</option>
                <option value="WORKING">WORKING</option>
                <option value="COMPLETED">COMPLETED</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-zinc-400 uppercase tracking-wider mb-1 text-[10px]">
              BRAND <span className="text-zinc-500 font-normal normal-case">(optional — leave blank for internal / general task)</span>
            </label>
            <select
              value={form.brand || ''}
              onChange={(e) => setForm({ ...form, brand: e.target.value })}
              className={`w-full p-3 rounded-2xl border outline-none font-bold ${
                isDark ? 'bg-zinc-900 border-zinc-800 text-white' : 'bg-zinc-50 border-zinc-200 text-zinc-900'
              }`}
            >
              <option value="">None (Internal / General Task)</option>
              {brands.map((b) => (
                <option key={b} value={b}>{b}</option>
              ))}
              {form.brand && !brands.includes(form.brand) && (
                <option value={form.brand}>{form.brand}</option>
              )}
            </select>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-zinc-400 uppercase tracking-wider mb-1 text-[10px]">START DATE</label>
              <DatePickerField
                value={form.startDate || ''}
                onChange={(iso) => setForm({ ...form, startDate: iso })}
              />
            </div>
            <div>
              <label className="block text-zinc-400 uppercase tracking-wider mb-1 text-[10px]">END / DUE DATE</label>
              <DatePickerField
                value={form.endDate || form.scheduledDate || ''}
                onChange={(iso) => setForm({ ...form, endDate: iso, scheduledDate: iso })}
              />
            </div>
            <div>
              <label className="block text-zinc-400 uppercase tracking-wider mb-1 text-[10px]">SCHEDULED TIME</label>
              <input
                type="text"
                value={form.scheduledTime}
                onChange={e => setForm({ ...form, scheduledTime: e.target.value })}
                placeholder="e.g. 11:00 AM"
                className={`w-full p-3 rounded-2xl border outline-none font-bold ${
                  isDark ? 'bg-zinc-900 border-zinc-800 text-white' : 'bg-zinc-50 border-zinc-200 text-zinc-900'
                }`}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-zinc-400 uppercase tracking-wider mb-1 text-[10px]">RAW ASSET URL</label>
              <input
                type="url"
                value={form.rawAssetUrl}
                onChange={e => setForm({ ...form, rawAssetUrl: e.target.value })}
                placeholder="https://drive.google.com/..."
                className={`w-full p-3 rounded-2xl border outline-none font-bold ${
                  isDark ? 'bg-zinc-900 border-zinc-800 text-white' : 'bg-zinc-50 border-zinc-200 text-zinc-900'
                }`}
              />
            </div>
            <div>
              <label className="block text-zinc-400 uppercase tracking-wider mb-1 text-[10px]">FINAL OUTPUT URL</label>
              <input
                type="url"
                value={form.finalOutputUrl}
                onChange={e => setForm({ ...form, finalOutputUrl: e.target.value })}
                placeholder="https://drive.google.com/..."
                className={`w-full p-3 rounded-2xl border outline-none font-bold ${
                  isDark ? 'bg-zinc-900 border-zinc-800 text-white' : 'bg-zinc-50 border-zinc-200 text-zinc-900'
                }`}
              />
            </div>
          </div>

          <div>
            <label className="block text-zinc-400 uppercase tracking-wider mb-1 text-[10px]">ADMIN NOTES / REMARKS</label>
            <textarea
              rows={2}
              value={form.adminNotes}
              onChange={e => setForm({ ...form, adminNotes: e.target.value })}
              placeholder="e.g. Task approved by Admin or changes requested..."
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
              Save Task
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
