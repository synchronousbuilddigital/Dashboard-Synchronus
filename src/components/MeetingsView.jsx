import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Video,
  Plus,
  Calendar,
  Clock,
  Copy,
  Check,
  PhoneOff,
  Trash2,
  Users,
  Mail,
  ExternalLink,
  X,
  UserCheck,
} from 'lucide-react';

export default function MeetingsView({
  meetings = [],
  members = [],
  adminUsers = [],
  currentUser,
  isDark = true,
  onCreateMeeting,
  onJoinMeeting,
  onEndMeeting,
  onDeleteMeeting,
}) {
  const [filter, setFilter] = useState('ALL');
  const [showModal, setShowModal] = useState(false);
  const [mode, setMode] = useState('instant'); // 'instant' | 'scheduled'
  const [title, setTitle] = useState('');
  const [schedDate, setSchedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [schedTime, setSchedTime] = useState('15:00');
  const [selectedEmails, setSelectedEmails] = useState([]);
  const [externalEmailsText, setExternalEmailsText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [copiedId, setCopiedId] = useState(null);
  const [expandedParticipantsId, setExpandedParticipantsId] = useState(null);

  const isAdmin = currentUser?.role === 'ADMIN';

  // Build selectable internal team directory (merge adminUsers + members)
  const internalPeople = useMemo(() => {
    const map = new Map();
    (adminUsers || []).forEach((u) => {
      if (u.email) {
        map.set(u.email.toLowerCase(), {
          name: u.name || u.email,
          email: u.email,
          role: u.role || 'EMPLOYEE',
        });
      }
    });
    (members || []).forEach((m) => {
      const email = m.email || '';
      if (email && !map.has(email.toLowerCase())) {
        map.set(email.toLowerCase(), {
          name: m.name || email,
          email,
          role: m.role || 'Team',
        });
      }
    });
    return Array.from(map.values());
  }, [adminUsers, members]);

  const filteredMeetings = useMemo(() => {
    const list = meetings || [];
    if (filter === 'ALL') return list;
    if (filter === 'ACTIVE') return list.filter((m) => m.status === 'active');
    if (filter === 'SCHEDULED') return list.filter((m) => (m.status || '').startsWith('scheduled'));
    if (filter === 'ENDED') return list.filter((m) => m.status === 'ended');
    return list;
  }, [meetings, filter]);

  const counts = useMemo(() => {
    const list = meetings || [];
    return {
      all: list.length,
      active: list.filter((m) => m.status === 'active').length,
      scheduled: list.filter((m) => (m.status || '').startsWith('scheduled')).length,
      ended: list.filter((m) => m.status === 'ended').length,
    };
  }, [meetings]);

  const toggleInternalEmail = (email) => {
    setSelectedEmails((prev) =>
      prev.includes(email) ? prev.filter((e) => e !== email) : [...prev, email]
    );
  };

  const handleOpenCreate = (initialMode = 'instant') => {
    setMode(initialMode);
    setTitle('');
    setSelectedEmails([]);
    setExternalEmailsText('');
    setErrorMsg('');
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg('');
    try {
      const externalGuests = externalEmailsText
        .split(/[\s,;]+/)
        .map((s) => s.trim())
        .filter((s) => s.includes('@'));

      const created = await onCreateMeeting?.({
        title: title.trim() || undefined,
        isScheduled: mode === 'scheduled',
        scheduledDate: mode === 'scheduled' ? schedDate : '',
        scheduledTime: mode === 'scheduled' ? schedTime : '',
        invitedEmails: selectedEmails,
        invitedMembers: selectedEmails.map((em) => internalPeople.find((p) => p.email === em)?.name || em),
        externalEmails: externalGuests,
        appOrigin: window.location.origin,
      });

      setShowModal(false);
      if (created && mode === 'instant') {
        onJoinMeeting?.(created);
      }
    } catch (err) {
      setErrorMsg(err?.message || 'Failed to create meeting. Please make sure the backend server is restarted and running.');
    } finally {
      setSubmitting(false);
    }
  };

  const copyInviteLink = async (meeting) => {
    const url = `${window.location.origin}/join/${encodeURIComponent(meeting.roomName)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(meeting.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // ignore
    }
  };

  const cardBg = isDark
    ? 'bg-[#171426] border-white/10 text-white'
    : 'bg-white border-slate-200 text-slate-900 shadow-sm';
  const mutedText = isDark ? 'text-white/55' : 'text-slate-500';
  const inputCls = isDark
    ? 'w-full rounded-xl bg-white/5 border border-white/10 px-3.5 py-2.5 text-sm text-white placeholder-white/35 focus:outline-none focus:border-[#635BFF]'
    : 'w-full rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#635BFF]';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className={`text-2xl sm:text-3xl font-extrabold tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
            Video Meetings
          </h1>
          <p className={`text-xs sm:text-sm mt-1 ${mutedText}`}>
            Start instant calls, schedule team meetings, invite external guests, and track participant attendance.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap w-full sm:w-auto">
          <button
            type="button"
            onClick={() => handleOpenCreate('scheduled')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold border transition ${
              isDark
                ? 'bg-white/5 hover:bg-white/10 border-white/10 text-white'
                : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-700'
            }`}
          >
            <Calendar size={15} />
            Schedule Meeting
          </button>
          <button
            type="button"
            onClick={() => handleOpenCreate('instant')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-gradient-to-r from-[#635BFF] to-[#7C3AED] hover:opacity-95 text-white shadow-lg shadow-[#635BFF]/25 transition"
          >
            <Video size={15} />
            Start Instant Call
          </button>
        </div>
      </div>

      {/* Filter Pills */}
      <div className="flex items-center gap-2 flex-wrap">
        {[
          { key: 'ALL', label: `All (${counts.all})` },
          { key: 'ACTIVE', label: `Live (${counts.active})` },
          { key: 'SCHEDULED', label: `Scheduled (${counts.scheduled})` },
          { key: 'ENDED', label: `Ended (${counts.ended})` },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilter(tab.key)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition ${
              filter === tab.key
                ? 'bg-[#635BFF] text-white shadow-md shadow-[#635BFF]/25'
                : isDark
                ? 'bg-white/5 text-white/65 hover:bg-white/10'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Meetings Grid */}
      {filteredMeetings.length === 0 ? (
        <div className={`rounded-2xl border p-10 text-center ${cardBg}`}>
          <Video size={32} className={`mx-auto mb-3 ${mutedText}`} />
          <p className="text-sm font-bold">No meetings in this view yet</p>
          <p className={`text-xs mt-1 ${mutedText}`}>
            Click "Start Instant Call" or "Schedule Meeting" to launch a Jitsi video room.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredMeetings.map((m) => {
            const isEnded = m.status === 'ended';
            const isActive = m.status === 'active';
            const participants = m.participants || [];
            const isExpanded = expandedParticipantsId === m.id;
            const canManage =
              isAdmin ||
              (m.hostId && currentUser?.id && m.hostId === currentUser.id) ||
              (m.createdBy && currentUser?.email && m.createdBy.toLowerCase() === currentUser.email.toLowerCase());

            return (
              <div key={m.id} className={`rounded-2xl border p-5 flex flex-col gap-4 ${cardBg}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-base font-bold truncate">{m.title || m.roomName}</h3>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                          isActive
                            ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                            : isEnded
                            ? isDark
                              ? 'bg-white/10 text-white/50'
                              : 'bg-slate-100 text-slate-500'
                            : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                        }`}
                      >
                        {isActive ? 'Live' : isEnded ? 'Ended' : m.status}
                      </span>
                    </div>
                    <p className={`text-xs mt-1 ${mutedText}`}>
                      Room: <span className="font-mono">{m.roomName}</span> • Host: {m.hostName || m.createdByName || m.createdBy || 'Team'}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => copyInviteLink(m)}
                      title="Copy guest invite link (/join/...)"
                      className={`p-2 rounded-xl border text-xs transition ${
                        isDark ? 'border-white/10 hover:bg-white/10' : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {copiedId === m.id ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
                    </button>
                    {canManage && (
                      <button
                        type="button"
                        onClick={() => onDeleteMeeting?.(m.id)}
                        title="Delete meeting"
                        className="p-2 rounded-xl border border-rose-500/20 text-rose-400 hover:bg-rose-500/10 transition"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>

                {/* Metadata */}
                <div className={`flex flex-wrap items-center gap-x-4 gap-y-1 text-xs ${mutedText}`}>
                  {((m.invitedMembers?.length || m.invitedEmails?.length || 0) > 0 || (m.externalEmails?.length || m.externalGuests?.length || 0) > 0) && (
                    <span className="inline-flex items-center gap-1">
                      <Mail size={13} />
                      {m.invitedMembers?.length || m.invitedEmails?.length || 0} internal • {m.externalEmails?.length || m.externalGuests?.length || 0} external
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => setExpandedParticipantsId(isExpanded ? null : m.id)}
                    className="inline-flex items-center gap-1 hover:underline font-semibold text-[#635BFF]"
                  >
                    <UserCheck size={13} />
                    {participants.length} attendance {participants.length === 1 ? 'log' : 'logs'}
                  </button>
                </div>

                {/* Expandable Participant Attendance Log */}
                {isExpanded && (
                  <div className={`rounded-xl p-3 text-xs space-y-2 ${isDark ? 'bg-black/25 border border-white/10' : 'bg-slate-50 border border-slate-200'}`}>
                    {participants.length === 0 ? (
                      <p className={mutedText}>No participants have joined this room yet.</p>
                    ) : (
                      participants.map((p) => (
                        <div key={p.id} className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-semibold truncate">{p.participantName}</p>
                            {p.participantEmail && (
                              <p className={`text-[11px] truncate ${mutedText}`}>{p.participantEmail}</p>
                            )}
                          </div>
                          <div className={`text-right text-[11px] shrink-0 ${mutedText}`}>
                            <div>In: {p.joinedAt ? new Date(p.joinedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '-'}</div>
                            <div>Out: {p.leftAt ? new Date(p.leftAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'In call'}</div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {/* Actions */}
                <div className="flex items-center gap-2 pt-1 flex-wrap">
                  {!isEnded && (
                    <button
                      type="button"
                      onClick={() => onJoinMeeting?.(m)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-[#635BFF] hover:bg-[#5249f5] text-white transition"
                    >
                      <Video size={14} />
                      Join Call
                    </button>
                  )}

                  <a
                    href={`/join/${encodeURIComponent(m.roomName)}`}
                    target="_blank"
                    rel="noreferrer"
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition ${
                      isDark ? 'border-white/10 hover:bg-white/10 text-white/80' : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <ExternalLink size={13} />
                    Guest Link
                  </a>

                  {canManage && !isEnded && (
                    <button
                      type="button"
                      onClick={() => onEndMeeting?.(m.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-rose-500/15 hover:bg-rose-500/25 text-rose-400 transition ml-auto"
                    >
                      <PhoneOff size={13} />
                      End Call
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Schedule Meeting Modal */}
      {showModal && createPortal(
        <div className="fixed inset-0 z-[100] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className={`w-full max-w-lg rounded-2xl border p-6 space-y-5 max-h-[90vh] overflow-y-auto ${cardBg}`}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#635BFF]/20 text-[#635BFF] flex items-center justify-center">
                  <Plus size={18} />
                </div>
                <div>
                  <h2 className="text-base font-bold">
                    {mode === 'instant' ? 'Start Instant Video Call' : 'Schedule Video Meeting'}
                  </h2>
                  <p className={`text-xs ${mutedText}`}>Creates a room & notifies invited participants</p>
                </div>
              </div>
              <button type="button" onClick={() => setShowModal(false)} className="p-1.5 rounded-lg hover:bg-white/10">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Mode Switch */}
              <div className={`grid grid-cols-2 gap-2 p-1 rounded-xl ${isDark ? 'bg-white/5' : 'bg-slate-100'}`}>
                <button
                  type="button"
                  onClick={() => setMode('instant')}
                  className={`py-2 rounded-lg text-xs font-bold transition ${
                    mode === 'instant' ? 'bg-[#635BFF] text-white' : mutedText
                  }`}
                >
                  Instant Call
                </button>
                <button
                  type="button"
                  onClick={() => setMode('scheduled')}
                  className={`py-2 rounded-lg text-xs font-bold transition ${
                    mode === 'scheduled' ? 'bg-[#635BFF] text-white' : mutedText
                  }`}
                >
                  Schedule Later
                </button>
              </div>

              <div>
                <label className="block text-xs font-bold mb-1.5">Meeting Title (optional)</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Weekly Marketing Sync"
                  className={inputCls}
                />
              </div>

              {mode === 'scheduled' && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold mb-1.5 flex items-center gap-1">
                      <Calendar size={12} /> Date
                    </label>
                    <input
                      type="date"
                      required
                      value={schedDate}
                      onChange={(e) => setSchedDate(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1.5 flex items-center gap-1">
                      <Clock size={12} /> Time
                    </label>
                    <input
                      type="time"
                      required
                      value={schedTime}
                      onChange={(e) => setSchedTime(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                </div>
              )}

              {/* Internal Employees */}
              <div>
                <label className="block text-xs font-bold mb-1.5 flex items-center gap-1.5">
                  <Users size={13} /> Invite Team Members (In-App Notification)
                </label>
                {internalPeople.length === 0 ? (
                  <p className={`text-xs ${mutedText}`}>No team emails found in directory.</p>
                ) : (
                  <div className="flex flex-wrap gap-2 max-h-36 overflow-y-auto p-1">
                    {internalPeople.map((person) => {
                      const active = selectedEmails.includes(person.email);
                      return (
                        <button
                          key={person.email}
                          type="button"
                          onClick={() => toggleInternalEmail(person.email)}
                          className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
                            active
                              ? 'bg-[#635BFF] border-[#635BFF] text-white'
                              : isDark
                              ? 'bg-white/5 border-white/10 text-white/75 hover:bg-white/10'
                              : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          {person.name}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* External Guest Emails */}
              <div>
                <label className="block text-xs font-bold mb-1.5 flex items-center gap-1.5">
                  <Mail size={13} /> External Guest Emails (Optional)
                </label>
                <textarea
                  rows={2}
                  value={externalEmailsText}
                  onChange={(e) => setExternalEmailsText(e.target.value)}
                  placeholder="client@example.com, guest@agency.com"
                  className={inputCls}
                />
                <p className={`text-[11px] mt-1 ${mutedText}`}>
                  External guests receive an email invite with the /join link (when SMTP/Resend is configured).
                </p>
              </div>

              {errorMsg && (
                <div className="rounded-xl bg-rose-500/15 border border-rose-500/30 px-3.5 py-2.5 text-xs font-semibold text-rose-400">
                  {errorMsg}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className={`px-4 py-2 rounded-xl text-xs font-bold ${
                    isDark ? 'bg-white/5 hover:bg-white/10 text-white/75' : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                  }`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl text-xs font-bold bg-[#635BFF] hover:bg-[#5249f5] text-white disabled:opacity-50 transition"
                >
                  {submitting
                    ? 'Creating...'
                    : mode === 'instant'
                    ? 'Launch Video Room'
                    : 'Schedule & Notify'}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
