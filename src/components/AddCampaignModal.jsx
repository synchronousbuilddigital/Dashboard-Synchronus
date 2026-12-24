import React, { useState, useEffect } from 'react';
import { useTheme } from '../context/ThemeContext';
import { X } from 'lucide-react';
import DatePickerField, { getLocalIsoDate } from './DatePickerField';

export default function AddCampaignModal({ isOpen, onClose, onSaveCampaign, editCampaign = null, brands = [] }) {
  const { isDark } = useTheme();

  const defaultForm = {
    clientName: 'Bworth',
    platform: 'Meta',
    campaignName: '',
    objective: 'App Promotion',
    startDate: getLocalIsoDate(),
    endDate: '',
    status: 'ACTIVE',
    spend: '',
    dailyBudget: '500',
    impressions: '',
    reach: '',
    clicks: '',
    conversions: '',
    notes: ''
  };

  const [form, setForm] = useState(defaultForm);

  useEffect(() => {
    if (editCampaign) {
      setForm({
        ...editCampaign,
        spend: String(editCampaign.spend ?? ''),
        dailyBudget: String(editCampaign.dailyBudget ?? ''),
        impressions: String(editCampaign.impressions ?? ''),
        reach: String(editCampaign.reach ?? ''),
        clicks: String(editCampaign.clicks ?? ''),
        conversions: String(editCampaign.conversions ?? '')
      });
    } else {
      setForm({ ...defaultForm, startDate: getLocalIsoDate() });
    }
  }, [editCampaign, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.campaignName.trim() || !form.clientName.trim() || !form.startDate) return;
    onSaveCampaign({
      ...form,
      id: editCampaign ? editCampaign.id : `ad-${Date.now()}`,
      spend: Number(form.spend || 0),
      dailyBudget: Number(form.dailyBudget || 0),
      impressions: Number(form.impressions || 0),
      reach: Number(form.reach || 0),
      clicks: Number(form.clicks || 0),
      conversions: Number(form.conversions || 0)
    });
    onClose();
  };

  const inputClass = `w-full p-3 rounded-2xl border outline-none font-semibold text-xs ${
    isDark
      ? 'bg-zinc-900 border-zinc-800 text-white placeholder:text-zinc-500'
      : 'bg-zinc-50 border-zinc-200 text-zinc-900 placeholder:text-zinc-400'
  }`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in-50">
      <div className={`w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl border p-6 md:p-8 relative shadow-2xl transition-all ${
        isDark ? 'bg-[#1d1c2c] border-white/10 text-white' : 'bg-white border-zinc-200 text-zinc-900'
      }`}>
        <button
          onClick={onClose}
          className="absolute right-5 top-5 p-1.5 rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-400"
        >
          <X className="w-5 h-5" />
        </button>

        <h2 className="text-xl font-black tracking-tight mb-1">
          {editCampaign ? 'Edit Ad Campaign' : 'Add Ad Campaign'}
        </h2>
        <p className="text-xs text-zinc-400 mb-5">
          Track Meta &amp; Google Ads spend, impressions, clicks, conversions, and schedule dates
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-zinc-400 uppercase tracking-wider mb-1 text-[10px] font-bold">Client / Company</label>
              <input
                type="text"
                list="campaign-company-suggestions"
                required
                value={form.clientName}
                onChange={(e) => setForm({ ...form, clientName: e.target.value })}
                placeholder="Bworth, SEEMEE, or new company"
                className={inputClass}
              />
              <datalist id="campaign-company-suggestions">
                {Array.from(new Set(['Bworth', 'SEEMEE', ...(brands || [])])).map((b) => (
                  <option key={b} value={b} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="block text-zinc-400 uppercase tracking-wider mb-1 text-[10px] font-bold">Ad Platform</label>
              <input
                type="text"
                list="campaign-platform-suggestions"
                required
                value={form.platform}
                onChange={(e) => setForm({ ...form, platform: e.target.value })}
                placeholder="Meta, Google, LinkedIn, TikTok..."
                className={inputClass}
              />
              <datalist id="campaign-platform-suggestions">
                <option value="Meta" />
                <option value="Google" />
                <option value="LinkedIn" />
                <option value="YouTube" />
                <option value="Instagram" />
                <option value="TikTok" />
                <option value="Snapchat" />
                <option value="X / Twitter" />
              </datalist>
            </div>
            <div>
              <label className="block text-zinc-400 uppercase tracking-wider mb-1 text-[10px] font-bold">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className={inputClass}
              >
                <option value="ACTIVE">ACTIVE</option>
                <option value="COMPLETED">COMPLETED</option>
                <option value="PAUSED">PAUSED</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-zinc-400 uppercase tracking-wider mb-1 text-[10px] font-bold">Campaign Name</label>
              <input
                type="text"
                required
                value={form.campaignName}
                onChange={(e) => setForm({ ...form, campaignName: e.target.value })}
                placeholder="e.g. App promotion- BWORTH App-3"
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-zinc-400 uppercase tracking-wider mb-1 text-[10px] font-bold">Objective</label>
              <input
                type="text"
                value={form.objective}
                onChange={(e) => setForm({ ...form, objective: e.target.value })}
                placeholder="App Promotion, Sales, Lead Gen"
                className={inputClass}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-zinc-400 uppercase tracking-wider mb-1 text-[10px] font-bold">Start Date</label>
              <DatePickerField
                value={form.startDate}
                onChange={(iso) => setForm({ ...form, startDate: iso })}
              />
            </div>
            <div>
              <label className="block text-zinc-400 uppercase tracking-wider mb-1 text-[10px] font-bold">End Date (Optional)</label>
              <DatePickerField
                value={form.endDate}
                onChange={(iso) => setForm({ ...form, endDate: iso })}
                placeholder="Ongoing"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-zinc-400 uppercase tracking-wider mb-1 text-[10px] font-bold">Spend (₹)</label>
              <input
                type="number"
                step="0.01"
                value={form.spend}
                onChange={(e) => setForm({ ...form, spend: e.target.value })}
                placeholder="0.00"
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-zinc-400 uppercase tracking-wider mb-1 text-[10px] font-bold">Daily Budget (₹)</label>
              <input
                type="number"
                step="0.01"
                value={form.dailyBudget}
                onChange={(e) => setForm({ ...form, dailyBudget: e.target.value })}
                placeholder="500"
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-zinc-400 uppercase tracking-wider mb-1 text-[10px] font-bold">Impressions</label>
              <input
                type="number"
                value={form.impressions}
                onChange={(e) => setForm({ ...form, impressions: e.target.value })}
                placeholder="0"
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-zinc-400 uppercase tracking-wider mb-1 text-[10px] font-bold">Total Reach</label>
              <input
                type="number"
                value={form.reach}
                onChange={(e) => setForm({ ...form, reach: e.target.value })}
                placeholder="0"
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-zinc-400 uppercase tracking-wider mb-1 text-[10px] font-bold">Clicks</label>
              <input
                type="number"
                value={form.clicks}
                onChange={(e) => setForm({ ...form, clicks: e.target.value })}
                placeholder="0"
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-zinc-400 uppercase tracking-wider mb-1 text-[10px] font-bold">Conversions</label>
              <input
                type="number"
                value={form.conversions}
                onChange={(e) => setForm({ ...form, conversions: e.target.value })}
                placeholder="0"
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <label className="block text-zinc-400 uppercase tracking-wider mb-1 text-[10px] font-bold">Campaign Notes</label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Location focus, peak hours, funnel notes..."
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
              className="px-5 py-2 rounded-full text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-md"
            >
              {editCampaign ? 'Save Changes' : 'Create Campaign'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
