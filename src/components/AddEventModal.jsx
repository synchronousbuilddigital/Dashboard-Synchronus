import React, { useState, useEffect } from 'react';
import { useTheme } from '../context/ThemeContext';
import { X, Calendar, Clock } from 'lucide-react';
import DatePickerField, { getLocalIsoDate } from './DatePickerField';

export default function AddEventModal({ isOpen, onClose, onSaveEvent, editEvent = null, defaultDate = null, brands = [] }) {
  const { themeMode, isDark } = useTheme();
  const isEmber = themeMode === 'ember';

  const getTodayIso = () => getLocalIsoDate();

  const [form, setForm] = useState({
    title: '',
    note: '',
    eventDate: defaultDate || getTodayIso(),
    eventTime: '11:00 AM',
    category: 'MEETING',
    brand: ''
  });

  useEffect(() => {
    if (editEvent) {
      setForm({
        title: editEvent.title || '',
        note: editEvent.note || '',
        eventDate: editEvent.eventDate || getTodayIso(),
        eventTime: editEvent.eventTime || '11:00 AM',
        category: editEvent.category || 'MEETING',
        brand: editEvent.brand || ''
      });
    } else {
      setForm({
        title: '',
        note: '',
        eventDate: defaultDate || getTodayIso(),
        eventTime: '11:00 AM',
        category: 'MEETING',
        brand: ''
      });
    }
  }, [editEvent, defaultDate, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.eventDate) return;
    onSaveEvent({
      ...form,
      id: editEvent ? editEvent.id : `ev-${Date.now()}`
    });
    onClose();
  };

  const inputClass = `w-full p-3 rounded-2xl border outline-none font-semibold text-xs ${
    isEmber || isDark
      ? 'bg-zinc-900 border-zinc-800 text-white placeholder:text-zinc-500'
      : 'bg-zinc-50 border-zinc-200 text-zinc-900 placeholder:text-zinc-400'
  }`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in-50">
      <div className={`w-full max-w-lg rounded-3xl border p-6 md:p-8 relative shadow-2xl transition-all ${
        isEmber
          ? 'bg-[#14151b] border-[#ff5722]/30 text-white'
          : isDark
            ? 'bg-[#1d1c2c] border-white/10 text-white'
            : 'bg-white border-zinc-200 text-zinc-900'
      }`}>
        <button
          onClick={onClose}
          className="absolute right-5 top-5 p-1.5 rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-400"
        >
          <X className="w-5 h-5" />
        </button>

        <h2 className="text-xl font-black tracking-tight mb-1">
          {editEvent ? 'Edit Event' : 'Add Company Event'}
        </h2>
        <p className="text-xs text-zinc-400 mb-5">
          Log meetings, shoots, launches, or company milestones with notes
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-zinc-400 uppercase tracking-wider mb-1 text-[10px] font-bold">
              Event Title
            </label>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g. Q4 Brand Strategy Review"
              className={inputClass}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-zinc-400 uppercase tracking-wider mb-1 text-[10px] font-bold">
                <Calendar className="w-3 h-3 inline mr-1" />
                Date
              </label>
              <DatePickerField
                value={form.eventDate}
                onChange={(iso) => setForm({ ...form, eventDate: iso })}
              />
            </div>

            <div>
              <label className="block text-zinc-400 uppercase tracking-wider mb-1 text-[10px] font-bold">
                <Clock className="w-3 h-3 inline mr-1" />
                Time
              </label>
              <input
                type="text"
                value={form.eventTime}
                onChange={(e) => setForm({ ...form, eventTime: e.target.value })}
                placeholder="11:00 AM"
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-zinc-400 uppercase tracking-wider mb-1 text-[10px] font-bold">
                Category
              </label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className={inputClass}
              >
                <option value="MEETING">MEETING</option>
                <option value="SHOOT">SHOOT</option>
                <option value="LAUNCH">LAUNCH</option>
                <option value="DEADLINE">DEADLINE</option>
                <option value="COMPANY">COMPANY</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-zinc-400 uppercase tracking-wider mb-1 text-[10px] font-bold">
              Brand <span className="text-zinc-500 font-normal normal-case">(optional — leave blank for internal / general event)</span>
            </label>
            <select
              value={form.brand}
              onChange={(e) => setForm({ ...form, brand: e.target.value })}
              className={inputClass}
            >
              <option value="">None (Internal / General Event)</option>
              {brands.map((b) => (
                <option key={b} value={b}>{b}</option>
              ))}
              {form.brand && !brands.includes(form.brand) && (
                <option value={form.brand}>{form.brand}</option>
              )}
            </select>
          </div>

          <div>
            <label className="block text-zinc-400 uppercase tracking-wider mb-1 text-[10px] font-bold">
              Event Note (What the event is / was about)
            </label>
            <textarea
              rows={4}
              value={form.note}
              onChange={(e) => setForm({ ...form, note: e.target.value })}
              placeholder="Write key takeaways, agenda, decisions made, or what happened..."
              className={`${inputClass} resize-none`}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-full text-xs font-bold bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              className={`px-5 py-2 rounded-full text-xs font-bold text-white shadow-md ${
                isEmber ? 'bg-[#ff5722] hover:bg-[#e64a19]' : 'bg-indigo-600 hover:bg-indigo-700'
              }`}
            >
              {editEvent ? 'Save Changes' : 'Create Event'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
