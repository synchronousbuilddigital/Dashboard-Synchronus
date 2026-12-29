import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  FileSpreadsheet,
  Upload,
  Download,
  Copy,
  Check,
  X,
  Link2,
  AlertCircle,
  Loader2
} from 'lucide-react';
import { api } from '../api/client';

const SHEET_LABELS = {
  attendance: 'Attendance Register',
  post_tracker: 'Post Tracker Sheet',
  content_master: 'Content Master Sheet',
  campaigns: 'Campaigns / Ads Report'
};

export default function GoogleSheetSyncButton({
  sheetKey,
  extraPayload = {},
  isDark = true
}) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(''); // '' | 'push' | 'pull' | 'save'
  const [status, setStatus] = useState({ configured: false, serviceAccountEmail: '', links: {} });
  const [sheetUrl, setSheetUrl] = useState('');
  const [sheetTab, setSheetTab] = useState('Sheet1');
  const [copied, setCopied] = useState(false);
  const [msg, setMsg] = useState({ type: '', text: '' });

  const loadStatus = async () => {
    setLoading(true);
    try {
      const data = await api.getGoogleSheetsStatus();
      setStatus(data);
      const link = data?.links?.[sheetKey];
      if (link) {
        setSheetUrl(link.spreadsheetId || '');
        setSheetTab(link.sheetTab || 'Sheet1');
      }
    } catch (err) {
      setMsg({ type: 'error', text: err.message || 'Failed to load Google Sheets status' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) {
      setMsg({ type: '', text: '' });
      loadStatus();
    }
  }, [open, sheetKey]);

  const currentLink = status?.links?.[sheetKey];

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(status.serviceAccountEmail);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleSaveLink = async (e) => {
    e.preventDefault();
    setSyncing('save');
    setMsg({ type: '', text: '' });
    try {
      await api.linkGoogleSheet(sheetKey, { spreadsheetUrlOrId: sheetUrl, sheetTab });
      setMsg({ type: 'ok', text: 'Google Sheet linked! You can now Push or Pull.' });
      await loadStatus();
    } catch (err) {
      setMsg({ type: 'error', text: err.message || 'Failed to save link' });
    } finally {
      setSyncing('');
    }
  };

  const handleSync = async (direction) => {
    setSyncing(direction);
    setMsg({ type: '', text: '' });
    try {
      const res = await api.syncGoogleSheet(sheetKey, { direction, ...extraPayload });
      setMsg({
        type: 'ok',
        text: direction === 'push'
          ? `Pushed ${res.rowCount} rows to Google Sheet.`
          : `Pulled ${res.rowCount} rows from Google Sheet into Dashboard (synced live for everyone).`
      });
      await loadStatus();
    } catch (err) {
      setMsg({ type: 'error', text: err.message || 'Sync failed' });
    } finally {
      setSyncing('');
    }
  };

  const cardBg = isDark
    ? 'bg-[#14151f] border-white/10 text-white'
    : 'bg-white border-zinc-200 text-zinc-900';
  const inputCls = isDark
    ? 'w-full rounded-xl bg-white/5 border border-white/10 px-3 py-2 text-xs text-white placeholder-white/35 focus:outline-none focus:border-emerald-500'
    : 'w-full rounded-xl bg-zinc-50 border border-zinc-200 px-3 py-2 text-xs text-zinc-900 placeholder-zinc-400 focus:outline-none focus:border-emerald-600';

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
          isDark
            ? 'bg-emerald-500/15 hover:bg-emerald-500/25 border-emerald-500/30 text-emerald-300'
            : 'bg-emerald-50 hover:bg-emerald-100 border-emerald-200 text-emerald-700'
        }`}
        title="2-Way Google Sheets Sync"
      >
        <FileSpreadsheet className="w-3.5 h-3.5" />
        <span>Google Sheet Sync</span>
      </button>

      {open &&
        createPortal(
          <div className="fixed inset-0 z-[110] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
            <div className={`w-full max-w-lg rounded-3xl border p-6 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto ${cardBg}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
                    <FileSpreadsheet className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-extrabold">Google Sheets 2-Way Sync</h2>
                    <p className="text-[11px] text-zinc-400">{SHEET_LABELS[sheetKey] || sheetKey}</p>
                  </div>
                </div>
                <button type="button" onClick={() => setOpen(false)} className="p-1.5 rounded-xl hover:bg-white/10 text-zinc-400">
                  <X className="w-4 h-4" />
                </button>
              </div>

              {loading ? (
                <div className="py-8 flex items-center justify-center text-xs text-zinc-400 gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" /> Loading status...
                </div>
              ) : (
                <>
                  {/* Config Status Banner */}
                  {!status.configured ? (
                    <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-[11px] text-amber-200 space-y-1.5">
                      <div className="flex items-center gap-1.5 font-bold text-amber-300">
                        <AlertCircle className="w-4 h-4" />
                        <span>Add 2 env vars in .env &amp; Vercel to activate:</span>
                      </div>
                      <div className="font-mono text-[10px] bg-black/30 rounded-lg p-2 space-y-0.5">
                        <div>GOOGLE_SHEETS_CLIENT_EMAIL=...</div>
                        <div>GOOGLE_SHEETS_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n..."</div>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/10 p-3 text-[11px] space-y-1.5">
                      <div className="font-bold text-emerald-300">Connected — Share your Google Sheet (as Editor) with:</div>
                      <div className="flex items-center justify-between gap-2 bg-black/30 rounded-lg px-2.5 py-1.5">
                        <span className="font-mono text-[10px] truncate">{status.serviceAccountEmail}</span>
                        <button
                          type="button"
                          onClick={handleCopyEmail}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-bold shrink-0"
                        >
                          {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                          {copied ? 'Copied' : 'Copy'}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Link Form */}
                  <form onSubmit={handleSaveLink} className="space-y-2.5">
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1">
                        Google Sheet URL or Spreadsheet ID
                      </label>
                      <input
                        type="text"
                        required
                        value={sheetUrl}
                        onChange={(e) => setSheetUrl(e.target.value)}
                        placeholder="https://docs.google.com/spreadsheets/d/..."
                        className={inputCls}
                      />
                    </div>
                    <div className="flex items-end gap-2">
                      <div className="flex-1">
                        <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1">
                          Sheet Tab Name
                        </label>
                        <input
                          type="text"
                          value={sheetTab}
                          onChange={(e) => setSheetTab(e.target.value)}
                          placeholder="Sheet1"
                          className={inputCls}
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={Boolean(syncing)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-50"
                      >
                        <Link2 className="w-3.5 h-3.5" />
                        <span>{syncing === 'save' ? 'Saving...' : 'Save Link'}</span>
                      </button>
                    </div>
                  </form>

                  {/* Push / Pull Actions */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                    <button
                      type="button"
                      disabled={!status.configured || !currentLink || Boolean(syncing)}
                      onClick={() => handleSync('push')}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white disabled:opacity-40 transition"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>{syncing === 'push' ? 'Pushing...' : 'Push Dashboard → Sheet'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={!status.configured || !currentLink || Boolean(syncing)}
                      onClick={() => handleSync('pull')}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-500 text-white disabled:opacity-40 transition"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{syncing === 'pull' ? 'Pulling...' : 'Pull Sheet → Dashboard'}</span>
                    </button>
                  </div>

                  {currentLink?.lastSyncedAt && (
                    <div className="text-[10px] text-zinc-400 text-center">
                      Last synced ({currentLink.lastDirection?.toUpperCase()}):{' '}
                      {new Date(currentLink.lastSyncedAt).toLocaleString()}
                    </div>
                  )}

                  {msg.text && (
                    <div
                      className={`rounded-xl px-3 py-2 text-xs font-semibold border ${
                        msg.type === 'ok'
                          ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                          : 'bg-rose-500/15 border-rose-500/30 text-rose-300'
                      }`}
                    >
                      {msg.text}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
