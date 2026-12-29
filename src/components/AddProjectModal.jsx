import React, { useState, useEffect } from 'react';
import { useTheme } from '../context/ThemeContext';
import { X } from 'lucide-react';

const SERVICE_OPTIONS = [
  { id: 'Digital Marketing', label: 'Digital Marketing', desc: 'Social, content & posts' },
  { id: 'Performance Marketing', label: 'Performance Marketing', desc: 'Meta / Google Ads' },
  { id: 'Development', label: 'Development', desc: 'Adds to Dev Tracker' }
];

export default function AddProjectModal({ isOpen, onClose, onAddProject, editProject = null }) {
  const { isDark } = useTheme();

  const [name, setName] = useState('');
  const [type, setType] = useState('CUSTOM WEB APP');
  const [services, setServices] = useState(['Digital Marketing']);
  const [status, setStatus] = useState('IN PREP');
  const [executionLevel, setExecutionLevel] = useState(20);
  const [estCompletion, setEstCompletion] = useState('EST. TBD');
  const [lead, setLead] = useState('Shash');
  const [budget, setBudget] = useState('$120,000');
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactNotes, setContactNotes] = useState('');

  useEffect(() => {
    if (isOpen && editProject) {
      setName(editProject.name || '');
      setType(editProject.type || 'CUSTOM WEB APP');
      setServices(Array.isArray(editProject.services) && editProject.services.length > 0 ? editProject.services : []);
      setStatus(editProject.status || 'IN PREP');
      setExecutionLevel(editProject.executionLevel ?? 20);
      setEstCompletion(editProject.estCompletion || 'EST. TBD');
      setLead(editProject.lead || 'Shash');
      setBudget(editProject.budget || '$120,000');
      setContactName(editProject.contactName || '');
      setContactEmail(editProject.contactEmail || '');
      setContactPhone(editProject.contactPhone || '');
      setContactNotes(editProject.contactNotes || '');
    } else if (isOpen) {
      setName('');
      setType('DIGITAL MARKETING');
      setServices(['Digital Marketing']);
      setStatus('IN PREP');
      setExecutionLevel(20);
      setEstCompletion('EST. TBD');
      setLead('Shash');
      setBudget('$120,000');
      setContactName('');
      setContactEmail('');
      setContactPhone('');
      setContactNotes('');
    }
  }, [isOpen, editProject]);

  const toggleService = (serviceId) => {
    setServices((prev) => {
      const next = prev.includes(serviceId)
        ? prev.filter((s) => s !== serviceId)
        : [...prev, serviceId];
      if (next.length > 0) {
        setType(next.join(' • ').toUpperCase());
      }
      return next;
    });
  };

  if (!isOpen) return null;

  const formatPickedDate = (isoVal) => {
    if (!isoVal) return 'EST. TBD';
    const d = new Date(`${isoVal}T00:00:00`);
    if (Number.isNaN(d.getTime())) return isoVal;
    const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUNE', 'JULY', 'AUG', 'SEPT', 'OCT', 'NOV', 'DEC'];
    return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name) return;

    onAddProject({
      id: editProject ? editProject.id : `c_${Date.now()}`,
      name,
      type,
      services,
      status,
      executionLevel: Number(executionLevel) || 0,
      estCompletion: estCompletion || 'EST. TBD',
      budget,
      lead,
      contactName: contactName.trim(),
      contactEmail: contactEmail.trim(),
      contactPhone: contactPhone.trim(),
      contactNotes: contactNotes.trim()
    });

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in-50">
      <div className={`w-full max-w-md max-h-[92vh] overflow-y-auto rounded-3xl border p-6 md:p-8 relative shadow-2xl transition-all ${
        isDark ? 'bg-[#1d1c2c] border-white/10 text-white' : 'bg-white border-zinc-200 text-zinc-900'
      }`}>
        <button
          onClick={onClose}
          className="absolute right-5 top-5 p-1.5 rounded-full hover:bg-zinc-100 dark:hover:bg-white/10 text-zinc-400"
        >
          <X className="w-5 h-5" />
        </button>

        <h2 className="text-xl font-extrabold tracking-tight mb-4">
          {editProject ? 'Edit' : 'Add'} <span className="text-indigo-400">Brand</span>
        </h2>

        <form onSubmit={handleSubmit} className="space-y-4 text-xs font-semibold">
          <div>
            <label className="block text-zinc-400 uppercase tracking-wider mb-1 text-[10px]">CLIENT / BRAND NAME</label>
            <input
              type="text"
              required
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="e.g. SEEME1, Orbit Studio"
              className={`w-full p-3 rounded-2xl border outline-none font-bold ${
                isDark ? 'bg-zinc-900 border-zinc-800 text-white' : 'bg-zinc-50 border-zinc-200 text-zinc-900'
              }`}
            />
          </div>

          {/* Multi-select Services (1, 2, or all 3) */}
          <div>
            <label className="block text-zinc-400 uppercase tracking-wider mb-1.5 text-[10px]">
              SERVICES WE&apos;RE WORKING ON (SELECT 1, 2, OR ALL 3)
            </label>
            <div className="space-y-1.5">
              {SERVICE_OPTIONS.map((opt) => {
                const checked = services.includes(opt.id);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => toggleService(opt.id)}
                    className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-2xl border text-left transition ${
                      checked
                        ? opt.id === 'Development'
                          ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                          : 'bg-indigo-500/15 border-indigo-500/40 text-indigo-300'
                        : isDark
                        ? 'bg-zinc-900/70 border-zinc-800 text-zinc-400 hover:border-zinc-600'
                        : 'bg-zinc-50 border-zinc-200 text-zinc-600 hover:border-zinc-300'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`w-4 h-4 rounded flex items-center justify-center border text-[10px] font-black ${
                          checked
                            ? opt.id === 'Development'
                              ? 'bg-emerald-500 border-emerald-500 text-white'
                              : 'bg-indigo-500 border-indigo-500 text-white'
                            : isDark
                            ? 'border-zinc-600'
                            : 'border-zinc-300'
                        }`}
                      >
                        {checked ? '✓' : ''}
                      </span>
                      <span className="font-bold text-xs">{opt.label}</span>
                    </div>
                    <span className="text-[10px] opacity-75">{opt.desc}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-zinc-400 uppercase tracking-wider mb-1 text-[10px]">SERVICE / ECOSYSTEM TYPE</label>
            <input
              type="text"
              required
              value={type}
              onChange={e => setType(e.target.value)}
              placeholder="e.g. CUSTOM WEB APP, ENTERPRISE DIGITAL ECOSYSTEM"
              className={`w-full p-3 rounded-2xl border outline-none font-bold ${
                isDark ? 'bg-zinc-900 border-zinc-800 text-white' : 'bg-zinc-50 border-zinc-200 text-zinc-900'
              }`}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-zinc-400 uppercase tracking-wider mb-1 text-[10px]">STATUS</label>
              <select
                value={status}
                onChange={e => setStatus(e.target.value)}
                className={`w-full p-3 rounded-2xl border outline-none font-bold ${
                  isDark ? 'bg-zinc-900 border-zinc-800 text-white' : 'bg-zinc-50 border-zinc-200 text-zinc-900'
                }`}
              >
                <option value="IN PREP">IN PREP</option>
                <option value="ACTIVE">ACTIVE</option>
                <option value="COMPLETED">COMPLETED</option>
                <option value="DELIVERED">DELIVERED</option>
              </select>
            </div>

            <div>
              <label className="block text-zinc-400 uppercase tracking-wider mb-1 text-[10px]">INITIAL EXECUTION %</label>
              <input
                type="number"
                min="0"
                max="100"
                value={executionLevel}
                onChange={e => setExecutionLevel(e.target.value)}
                className={`w-full p-3 rounded-2xl border outline-none font-bold ${
                  isDark ? 'bg-zinc-900 border-zinc-800 text-white' : 'bg-zinc-50 border-zinc-200 text-zinc-900'
                }`}
              />
            </div>
          </div>

          <div>
            <label className="block text-zinc-400 uppercase tracking-wider mb-1 text-[10px]">EST. COMPLETION DATE</label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={estCompletion}
                onChange={e => setEstCompletion(e.target.value)}
                placeholder="e.g. 15 JULY 2026 or EST. TBD"
                className={`flex-1 p-3 rounded-2xl border outline-none font-bold ${
                  isDark ? 'bg-zinc-900 border-zinc-800 text-white' : 'bg-zinc-50 border-zinc-200 text-zinc-900'
                }`}
              />
              <input
                type="date"
                title="Pick calendar date"
                onChange={e => {
                  if (e.target.value) setEstCompletion(formatPickedDate(e.target.value));
                }}
                className={`w-11 p-2.5 rounded-2xl border outline-none cursor-pointer ${
                  isDark ? 'bg-zinc-900 border-zinc-800 text-white [color-scheme:dark]' : 'bg-zinc-50 border-zinc-200 text-zinc-900'
                }`}
              />
              <button
                type="button"
                onClick={() => setEstCompletion('EST. TBD')}
                className={`px-3 py-3 rounded-2xl border text-[10px] font-bold uppercase tracking-wider transition-colors ${
                  isDark
                    ? 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:bg-zinc-800'
                    : 'bg-zinc-50 border-zinc-200 text-zinc-600 hover:bg-zinc-100'
                }`}
              >
                TBD
              </button>
            </div>
          </div>

          {/* Optional Client Contact Person Details */}
          <div className={`rounded-2xl border p-3.5 space-y-3 ${
            isDark ? 'bg-white/[0.02] border-white/10' : 'bg-zinc-50/70 border-zinc-200'
          }`}>
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-400">
              Client Contact Person (Optional)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-zinc-400 uppercase tracking-wider mb-1 text-[9px]">Name</label>
                <input
                  type="text"
                  value={contactName}
                  onChange={e => setContactName(e.target.value)}
                  placeholder="e.g. Rohan Sharma"
                  className={`w-full p-2.5 rounded-xl border outline-none font-semibold text-xs ${
                    isDark ? 'bg-zinc-900 border-zinc-800 text-white' : 'bg-white border-zinc-200 text-zinc-900'
                  }`}
                />
              </div>
              <div>
                <label className="block text-zinc-400 uppercase tracking-wider mb-1 text-[9px]">Phone Number</label>
                <input
                  type="tel"
                  value={contactPhone}
                  onChange={e => setContactPhone(e.target.value)}
                  placeholder="e.g. +91 98765 43210"
                  className={`w-full p-2.5 rounded-xl border outline-none font-semibold text-xs ${
                    isDark ? 'bg-zinc-900 border-zinc-800 text-white' : 'bg-white border-zinc-200 text-zinc-900'
                  }`}
                />
              </div>
            </div>
            <div>
              <label className="block text-zinc-400 uppercase tracking-wider mb-1 text-[9px]">Email</label>
              <input
                type="email"
                value={contactEmail}
                onChange={e => setContactEmail(e.target.value)}
                placeholder="e.g. client@company.com"
                className={`w-full p-2.5 rounded-xl border outline-none font-semibold text-xs ${
                  isDark ? 'bg-zinc-900 border-zinc-800 text-white' : 'bg-white border-zinc-200 text-zinc-900'
                }`}
              />
            </div>
            <div>
              <label className="block text-zinc-400 uppercase tracking-wider mb-1 text-[9px]">Details / Notes</label>
              <textarea
                rows={2}
                value={contactNotes}
                onChange={e => setContactNotes(e.target.value)}
                placeholder="Role, requirements, preferred call time, or any extra details..."
                className={`w-full p-2.5 rounded-xl border outline-none font-semibold text-xs resize-none ${
                  isDark ? 'bg-zinc-900 border-zinc-800 text-white' : 'bg-white border-zinc-200 text-zinc-900'
                }`}
              />
            </div>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              className="w-full py-3.5 rounded-2xl text-xs font-bold uppercase tracking-wider bg-indigo-600 hover:bg-indigo-700 text-white shadow-lg shadow-indigo-600/25 transition-all active:scale-98"
            >
              {editProject ? 'Save Changes' : 'Create Unit'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
