import React, { useState, useEffect } from 'react';
import { useTheme } from '../context/ThemeContext';
import { X, Calendar, Clock } from 'lucide-react';
import DatePickerField, { getLocalIsoDate } from './DatePickerField';

const FALLBACK_BRANDS = ['BoxFox', 'Bworth', 'Closet rush', 'EyeLoveYou', 'Rym', 'Synchronous', 'Vegavruddhi'];

export default function TrackPostModal({ isOpen, onClose, onAddPost, brands = [], contentMaster = [] }) {
  const { isDark } = useTheme();
  const brandOptions = brands.length > 0 ? brands : FALLBACK_BRANDS;

  const [company, setCompany] = useState(brandOptions[0] || '');
  useEffect(() => {
    if (isOpen && brandOptions.length > 0 && !brandOptions.includes(company)) {
      setCompany(brandOptions[0]);
    }
  }, [isOpen, brandOptions, company]);
  const [contentId, setContentId] = useState('SYN50');
  const [scheduledDate, setScheduledDate] = useState(() => getLocalIsoDate());
  const [postType, setPostType] = useState('STATIC');
  const [postingTime, setPostingTime] = useState('11:00 AM');
  const [liveLink, setLiveLink] = useState('');
  const [postedLink, setPostedLink] = useState('');

  const handleContentIdChange = (val) => {
    setContentId(val);
    const key = String(val || '').trim().toUpperCase();
    if (!key || !contentMaster.length) return;
    const match = contentMaster.find((cm) => String(cm.contentId || '').trim().toUpperCase() === key);
    if (match) {
      if (match.brand) setCompany(match.brand);
      if (match.contentFor) setPostType(match.contentFor.toUpperCase());
      const derivedLink = match.editedLink || match.rawLink || '';
      if (derivedLink) setLiveLink(derivedLink);
    }
  };

  if (!isOpen) return null;

  // Auto calculate day of week
  const getDayOfWeek = (dateStr) => {
    if (!dateStr) return 'Select Date to Auto-Fill Day';
    try {
      const d = new Date(`${dateStr}T12:00:00`);
      return d.toLocaleDateString('en-US', { weekday: 'long' });
    } catch {
      return 'Select Date to Auto-Fill Day';
    }
  };

  const autoDay = getDayOfWeek(scheduledDate);

  const handleSubmit = (e) => {
    e.preventDefault();
    const formattedDate = scheduledDate.split('-').reverse().join('-'); // dd-mm-yyyy
    const dayLabel = `${autoDay.toUpperCase()}, ${formattedDate}`;
    const dObj = new Date(`${scheduledDate}T12:00:00`);
    const monthBadge = Number.isNaN(dObj.getTime())
      ? 'SCHEDULED'
      : `${dObj.toLocaleDateString('en-US', { month: 'short' }).toUpperCase()}-${String(dObj.getFullYear()).slice(-2)}`;

    onAddPost({
      id: `post_${Date.now()}`,
      date: formattedDate,
      dayLabel,
      badge: monthBadge,
      company,
      contentId,
      title: `${postType} for ${company}`,
      time: postingTime,
      type: postType,
      assignedTo: 'Vaishnavi',
      status: 'SCHEDULED',
      liveLink: liveLink.trim(),
      postedLink: postedLink.trim()
    });

    setLiveLink('');
    setPostedLink('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in-50">
      <div className={`w-full max-w-lg rounded-3xl border p-6 md:p-8 relative shadow-2xl transition-all ${
        isDark ? 'bg-[#1d1c2c] border-white/10 text-white' : 'bg-white border-zinc-200 text-zinc-900'
      }`}>
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute right-5 top-5 p-1.5 rounded-full hover:bg-zinc-100 dark:hover:bg-white/10 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header (Fluenta) */}
        <div className="mb-6">
          <h2 className="text-2xl font-extrabold tracking-tight">
            Track <span className="text-indigo-400">Post</span>
          </h2>
          <p className="text-[11px] font-bold tracking-wider text-zinc-400 uppercase mt-0.5">
            Schedule &amp; sync to Post Tracker
          </p>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="space-y-4 text-xs font-semibold">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-zinc-400 uppercase tracking-wider mb-1.5 text-[10px]">
                COMPANY NAME
              </label>
              <select
                value={company}
                onChange={e => setCompany(e.target.value)}
                className={`w-full p-3 rounded-2xl border outline-none font-bold ${
                  isDark ? 'bg-zinc-900 border-zinc-800 text-white' : 'bg-zinc-50 border-zinc-200 text-zinc-900'
                }`}
              >
                {brandOptions.map((b) => (
                  <option key={b} value={b}>{b}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-zinc-400 uppercase tracking-wider mb-1.5 text-[10px]">
                CONTENT ID
              </label>
              <input
                type="text"
                list="track-post-content-ids"
                required
                value={contentId}
                onChange={e => handleContentIdChange(e.target.value)}
                placeholder="e.g. SYN100"
                className={`w-full p-3 rounded-2xl border outline-none font-bold ${
                  isDark ? 'bg-zinc-900 border-zinc-800 text-white' : 'bg-zinc-50 border-zinc-200 text-zinc-900'
                }`}
              />
              <datalist id="track-post-content-ids">
                {contentMaster.map((cm) => (
                  <option key={cm.id} value={cm.contentId}>
                    {cm.brand ? `${cm.brand} — ` : ''}{cm.topic || cm.contentFor || ''}
                  </option>
                ))}
              </datalist>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-zinc-400 uppercase tracking-wider mb-1.5 text-[10px]">
                SCHEDULED DATE (DD-MM-YYYY)
              </label>
              <DatePickerField
                value={scheduledDate}
                onChange={setScheduledDate}
                placeholder="DD-MM-YYYY"
              />
            </div>

            <div>
              <label className="block text-indigo-400 uppercase tracking-wider mb-1.5 text-[10px]">
                DAY (AUTO)
              </label>
              <div className={`w-full p-3 rounded-2xl border font-bold text-zinc-500 dark:text-zinc-400 ${
                isDark ? 'bg-zinc-900/50 border-zinc-800' : 'bg-zinc-100/70 border-zinc-200'
              }`}>
                {autoDay}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-zinc-400 uppercase tracking-wider mb-1.5 text-[10px]">
                POST TYPE
              </label>
              <select
                value={postType}
                onChange={e => setPostType(e.target.value)}
                className={`w-full p-3 rounded-2xl border outline-none font-bold ${
                  isDark ? 'bg-zinc-900 border-zinc-800 text-white' : 'bg-zinc-50 border-zinc-200 text-zinc-900'
                }`}
              >
                <option value="STATIC">STATIC</option>
                <option value="VIDEO">VIDEO</option>
                <option value="CAROUSEL">CAROUSEL</option>
                <option value="REEL">REEL</option>
              </select>
            </div>

            <div>
              <label className="block text-zinc-400 uppercase tracking-wider mb-1.5 text-[10px]">
                POSTING TIME
              </label>
              <input
                type="text"
                required
                value={postingTime}
                onChange={e => setPostingTime(e.target.value)}
                placeholder="e.g. 11:00 AM"
                className={`w-full p-3 rounded-2xl border outline-none font-bold ${
                  isDark ? 'bg-zinc-900 border-zinc-800 text-white' : 'bg-zinc-50 border-zinc-200 text-zinc-900'
                }`}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-zinc-400 uppercase tracking-wider mb-1.5 text-[10px]">
                FINAL LINK (OPTIONAL)
              </label>
              <input
                type="url"
                value={liveLink}
                onChange={e => setLiveLink(e.target.value)}
                placeholder="https://drive.google.com/..."
                className={`w-full p-3 rounded-2xl border outline-none font-bold ${
                  isDark ? 'bg-zinc-900 border-zinc-800 text-white' : 'bg-zinc-50 border-zinc-200 text-zinc-900'
                }`}
              />
            </div>

            <div>
              <label className="block text-zinc-400 uppercase tracking-wider mb-1.5 text-[10px]">
                POSTED LINK (OPTIONAL)
              </label>
              <input
                type="url"
                value={postedLink}
                onChange={e => setPostedLink(e.target.value)}
                placeholder="https://instagram.com/p/..."
                className={`w-full p-3 rounded-2xl border outline-none font-bold ${
                  isDark ? 'bg-zinc-900 border-zinc-800 text-white' : 'bg-zinc-50 border-zinc-200 text-zinc-900'
                }`}
              />
            </div>
          </div>

          <div className="pt-4">
            <button
              type="submit"
              className="w-full py-3.5 rounded-2xl text-xs font-bold uppercase tracking-wider bg-indigo-600 hover:bg-indigo-700 text-white shadow-lg shadow-indigo-600/25 transition-all active:scale-98"
            >
              Add to Post Tracker
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
