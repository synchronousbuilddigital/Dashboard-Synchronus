import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Sparkles, X, Plus, Trash2, Loader2, KeyRound, Check } from 'lucide-react';
import { api } from '../api/client';

export default function AIRoadmapModal({
  isOpen,
  project = null,
  isDark = true,
  onClose,
  onApplyRoadmap
}) {
  const [brief, setBrief] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [provider, setProvider] = useState('auto');
  const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null); // { summary, techStack, provider, milestones: [] }

  useEffect(() => {
    if (isOpen) {
      setError('');
      setResult(null);
      setBrief('');
      setApiKey('');
      setProvider('auto');
      setStartDate(new Date().toISOString().slice(0, 10));
    }
  }, [isOpen, project?.id]);

  if (!isOpen || !project) return null;

  const handleGenerate = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const data = await api.generateDevRoadmap({
        projectName: project.projectName,
        brand: project.brand,
        brief,
        apiKey,
        provider,
        startDate
      });
      setResult(data);
    } catch (err) {
      setError(err.message || 'Failed to generate roadmap');
    } finally {
      setLoading(false);
    }
  };

  const updateMilestone = (idx, patch) => {
    setResult((prev) => {
      if (!prev) return prev;
      const next = [...prev.milestones];
      next[idx] = { ...next[idx], ...patch };
      return { ...prev, milestones: next };
    });
  };

  const addMilestone = () => {
    setResult((prev) => {
      if (!prev) return prev;
      const lastEnd = prev.milestones[prev.milestones.length - 1]?.endDate || startDate;
      return {
        ...prev,
        milestones: [
          ...prev.milestones,
          {
            id: `m-ai-custom-${Date.now()}`,
            label: 'New Milestone',
            days: 3,
            startDate: lastEnd,
            endDate: lastEnd,
            done: false,
            status: 'todo'
          }
        ]
      };
    });
  };

  const removeMilestone = (idx) => {
    setResult((prev) => {
      if (!prev) return prev;
      return { ...prev, milestones: prev.milestones.filter((_, i) => i !== idx) };
    });
  };

  const handleAccept = async () => {
    if (!result?.milestones?.length) return;
    await onApplyRoadmap?.(project, {
      milestones: result.milestones,
      techStack: result.techStack || project.techStack,
      targetDate: result.milestones[result.milestones.length - 1]?.endDate || project.targetDate
    });
    onClose?.();
  };

  const cardBg = isDark
    ? 'bg-[#14151f] border-white/10 text-white'
    : 'bg-white border-zinc-200 text-zinc-900';
  const inputCls = isDark
    ? 'w-full rounded-xl bg-white/5 border border-white/10 px-3 py-2 text-xs text-white placeholder-white/35 focus:outline-none focus:border-indigo-500'
    : 'w-full rounded-xl bg-zinc-50 border border-zinc-200 px-3 py-2 text-xs text-zinc-900 placeholder-zinc-400 focus:outline-none focus:border-indigo-500';

  return createPortal(
    <div className="fixed inset-0 z-[120] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className={`w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl border p-6 space-y-5 shadow-2xl ${cardBg}`}>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-500/20 text-indigo-400 flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold">AI Project Roadmap</h2>
              <p className="text-[11px] text-zinc-400">
                {project.brand} — {project.projectName}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-xl hover:bg-white/10 text-zinc-400">
            <X className="w-4 h-4" />
          </button>
        </div>

        {!result ? (
          <form onSubmit={handleGenerate} className="space-y-4">
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1">
                Project Brief *
              </label>
              <textarea
                rows={4}
                required
                value={brief}
                onChange={(e) => setBrief(e.target.value)}
                placeholder="Describe what you're building, key features, integrations, goals, or client requirements..."
                className={inputCls}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1 flex items-center gap-1">
                  <KeyRound className="w-3 h-3" /> LLM API Key (Gemini / OpenAI / Groq)
                </label>
                <input
                  type="password"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder="AIza... / sk-... / gsk_... (not saved)"
                  className={inputCls}
                />
                <p className="text-[10px] text-zinc-500 mt-1">
                  Sent directly to backend for generation only — never stored in the browser or repo.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1">
                    Provider
                  </label>
                  <select
                    value={provider}
                    onChange={(e) => setProvider(e.target.value)}
                    className={inputCls}
                  >
                    <option value="auto">Auto-detect</option>
                    <option value="gemini">Gemini</option>
                    <option value="openai">OpenAI</option>
                    <option value="groq">Groq</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1">
                    Start Date
                  </label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className={inputCls}
                  />
                </div>
              </div>
            </div>

            {error && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/15 px-3 py-2 text-xs text-rose-300 font-semibold">
                {error}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className={`px-4 py-2 rounded-xl text-xs font-bold ${isDark ? 'bg-white/5 hover:bg-white/10' : 'bg-zinc-100 hover:bg-zinc-200'}`}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-50"
              >
                {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                <span>{loading ? 'Generating Roadmap...' : 'Generate Roadmap'}</span>
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-4">
            <div className={`rounded-2xl border p-3.5 text-xs space-y-1 ${isDark ? 'bg-indigo-500/10 border-indigo-500/25' : 'bg-indigo-50 border-indigo-200'}`}>
              <div className="flex items-center justify-between gap-2">
                <span className="font-extrabold text-indigo-400 uppercase text-[10px] tracking-wider">
                  Generated via {result.provider} — Review &amp; Edit Before Accepting
                </span>
                <button
                  type="button"
                  onClick={() => setResult(null)}
                  className="text-[10px] font-bold text-indigo-400 hover:underline"
                >
                  Regenerate
                </button>
              </div>
              {result.summary && <p className="text-zinc-300">{result.summary}</p>}
              {result.techStack && (
                <p className="text-[11px] text-zinc-400">
                  <strong>Suggested Stack:</strong> {result.techStack}
                </p>
              )}
            </div>

            <div className="space-y-2">
              {result.milestones.map((m, idx) => (
                <div
                  key={m.id}
                  className={`grid grid-cols-1 sm:grid-cols-[1fr_125px_125px_32px] gap-2 items-center p-2.5 rounded-xl border ${
                    isDark ? 'bg-white/[0.03] border-white/10' : 'bg-zinc-50 border-zinc-200'
                  }`}
                >
                  <input
                    type="text"
                    value={m.label}
                    onChange={(e) => updateMilestone(idx, { label: e.target.value })}
                    className={inputCls}
                  />
                  <input
                    type="date"
                    value={m.startDate}
                    onChange={(e) => updateMilestone(idx, { startDate: e.target.value })}
                    className={inputCls}
                  />
                  <input
                    type="date"
                    value={m.endDate}
                    onChange={(e) => updateMilestone(idx, { endDate: e.target.value })}
                    className={inputCls}
                  />
                  <button
                    type="button"
                    onClick={() => removeMilestone(idx)}
                    title="Remove milestone"
                    className="p-2 rounded-lg text-zinc-400 hover:text-rose-400 hover:bg-rose-500/10 flex items-center justify-center"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={addMilestone}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold ${
                isDark ? 'border-white/10 hover:bg-white/10 text-zinc-300' : 'border-zinc-200 hover:bg-zinc-100 text-zinc-700'
              }`}
            >
              <Plus className="w-3.5 h-3.5" /> Add Milestone
            </button>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/10">
              <button
                type="button"
                onClick={onClose}
                className={`px-4 py-2 rounded-xl text-xs font-bold ${isDark ? 'bg-white/5 hover:bg-white/10' : 'bg-zinc-100 hover:bg-zinc-200'}`}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleAccept}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white"
              >
                <Check className="w-4 h-4" />
                <span>Accept &amp; Apply to Timeline</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
