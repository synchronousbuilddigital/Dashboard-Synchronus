import React, { useState, useEffect, useCallback } from 'react';
import { Plus, Trash2, ExternalLink, Columns, Table2, Search, X } from 'lucide-react';
import { api } from '../api/client';
import PaginationBar from './PaginationBar';
import ExcelFormatToolbar, { useExcelFormatting } from './ExcelFormatToolbar';
import GoogleSheetSyncButton from './GoogleSheetSyncButton';

const WEEKDAYS = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
const MONTHS_SHORT = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

function computeDateMeta(dateStr) {
  if (!dateStr) return null;
  const clean = String(dateStr).trim();
  let d, m, y;
  // Support dd-mm-yyyy or dd/mm/yyyy
  const dmy = clean.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  const ymd = clean.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (dmy) {
    d = Number(dmy[1]);
    m = Number(dmy[2]);
    y = Number(dmy[3]);
  } else if (ymd) {
    y = Number(ymd[1]);
    m = Number(ymd[2]);
    d = Number(ymd[3]);
  } else {
    return null;
  }
  const dt = new Date(y, m - 1, d);
  if (Number.isNaN(dt.getTime())) return null;
  const dd = String(d).padStart(2, '0');
  const mm = String(m).padStart(2, '0');
  const normalizedDate = `${dd}-${mm}-${y}`;
  const weekday = WEEKDAYS[dt.getDay()];
  const monthShort = MONTHS_SHORT[dt.getMonth()];
  const yy = String(y).slice(-2);
  return {
    date: normalizedDate,
    dayName: weekday.charAt(0) + weekday.slice(1).toLowerCase(),
    dayLabel: `${weekday}, ${normalizedDate}`,
    badge: `${monthShort}-${yy}`
  };
}

function getTodayDDMMYYYY() {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = now.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
}

function extractDayName(post) {
  const meta = computeDateMeta(post.date);
  if (meta) return meta.dayName;
  if (post.dayLabel && post.dayLabel.includes(',')) {
    const first = post.dayLabel.split(',')[0].trim();
    return first.charAt(0).toUpperCase() + first.slice(1).toLowerCase();
  }
  return '-';
}

function EditableCell({ value, onCommit, placeholder = '', disabled = false, className = '', type = 'text', list }) {
  const [draft, setDraft] = useState(value ?? '');

  useEffect(() => {
    setDraft(value ?? '');
  }, [value]);

  const commit = () => {
    const next = draft ?? '';
    if (String(next) !== String(value ?? '')) {
      onCommit(next);
    }
  };

  return (
    <input
      type={type}
      list={list}
      value={draft}
      disabled={disabled}
      placeholder={placeholder}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.currentTarget.blur();
        } else if (e.key === 'Escape') {
          setDraft(value ?? '');
          e.currentTarget.blur();
        }
      }}
      className={`w-full bg-transparent px-2 py-1.5 rounded-lg text-xs outline-none border border-transparent focus:border-indigo-500/60 focus:bg-indigo-500/5 transition-colors disabled:opacity-60 ${className}`}
    />
  );
}

const STATUS_OPTIONS = ['SCHEDULED', 'IN PROGRESS', 'READY', 'POSTED', 'DELAYED', 'CANCELLED'];
const TYPE_OPTIONS = ['REEL', 'CAROUSEL', 'STATIC POST', 'VIDEO', 'STORY', 'YOUTUBE SHORT'];

export default function PostTrackerSheetView({
  posts = [],
  contentMaster = [],
  postSheetColumns = [],
  canManage = false,
  isDark = false,
  brandFilter = 'All',
  onAddPost,
  onUpdatePost,
  onDeletePost,
  onAddColumn,
  onDeleteColumn
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const excelFmt = useExcelFormatting('post_tracker_sheet');
  const [isAddingCol, setIsAddingCol] = useState(false);
  const [newColLabel, setNewColLabel] = useState('');
  const [isAddingRow, setIsAddingRow] = useState(false);

  // Server-side API pagination state
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);
  const [pagedRows, setPagedRows] = useState([]);
  const [totalRows, setTotalRows] = useState(posts.length);
  const [totalPages, setTotalPages] = useState(1);
  const [loadingPage, setLoadingPage] = useState(false);

  const fetchPage = useCallback(async (targetPage = page, targetLimit = limit) => {
    setLoadingPage(true);
    try {
      const res = await api.getPostsPage({
        page: targetPage,
        limit: targetLimit,
        company: brandFilter,
        search: searchQuery.trim()
      });
      if (res && Array.isArray(res.items)) {
        setPagedRows(res.items);
        setTotalRows(res.total);
        setTotalPages(res.totalPages);
        if (targetPage > res.totalPages) {
          setPage(res.totalPages);
        }
      } else if (Array.isArray(res)) {
        const filtered = res.filter((p) => {
          if (brandFilter && brandFilter !== 'ALL' && brandFilter !== 'All' && String(p.company || '').toLowerCase() !== brandFilter.toLowerCase()) {
            return false;
          }
          if (!searchQuery.trim()) return true;
          const q = searchQuery.toLowerCase();
          return (
            (p.company || '').toLowerCase().includes(q) ||
            (p.contentId || '').toLowerCase().includes(q) ||
            (p.title || '').toLowerCase().includes(q) ||
            (p.assignedTo || '').toLowerCase().includes(q) ||
            (p.clientRemarks || '').toLowerCase().includes(q) ||
            (p.status || '').toLowerCase().includes(q)
          );
        });
        const tp = Math.max(1, Math.ceil(filtered.length / targetLimit));
        const safeP = Math.min(targetPage, tp);
        setTotalRows(filtered.length);
        setTotalPages(tp);
        setPagedRows(filtered.slice((safeP - 1) * targetLimit, safeP * targetLimit));
      }
    } catch {
      // Fallback to local slice if API is unreachable
      const filtered = posts.filter((p) => {
        if (!searchQuery.trim()) return true;
        const q = searchQuery.toLowerCase();
        return (
          (p.company || '').toLowerCase().includes(q) ||
          (p.contentId || '').toLowerCase().includes(q) ||
          (p.title || '').toLowerCase().includes(q) ||
          (p.assignedTo || '').toLowerCase().includes(q) ||
          (p.clientRemarks || '').toLowerCase().includes(q) ||
          (p.status || '').toLowerCase().includes(q)
        );
      });
      const tp = Math.max(1, Math.ceil(filtered.length / targetLimit));
      const safeP = Math.min(targetPage, tp);
      setTotalRows(filtered.length);
      setTotalPages(tp);
      setPagedRows(filtered.slice((safeP - 1) * targetLimit, safeP * targetLimit));
    } finally {
      setLoadingPage(false);
    }
  }, [page, limit, brandFilter, searchQuery, posts]);

  useEffect(() => {
    setPage(1);
  }, [brandFilter, searchQuery, limit]);

  useEffect(() => {
    fetchPage(page, limit);
  }, [page, limit, brandFilter, searchQuery, posts, fetchPage]);

  const visiblePosts = pagedRows;

  const handleAddRow = async () => {
    if (!onAddPost || isAddingRow) return;
    setIsAddingRow(true);
    try {
      await onAddPost({
        id: `p-${Date.now()}`,
        blank: true,
        date: '',
        dayLabel: '',
        badge: '',
        company: '',
        contentId: '',
        title: '',
        time: '',
        type: '',
        assignedTo: '',
        status: '',
        liveLink: '',
        postedLink: '',
        clientRemarks: '',
        extraCols: {}
      });
    } finally {
      setIsAddingRow(false);
    }
  };

  const handleCreateColumn = async (e) => {
    e.preventDefault();
    const clean = newColLabel.trim();
    if (!clean || !onAddColumn) return;
    await onAddColumn(clean);
    setNewColLabel('');
    setIsAddingCol(false);
  };

  const handleDateChange = (post, rawDate) => {
    const meta = computeDateMeta(rawDate);
    if (meta) {
      onUpdatePost(post.id, {
        date: meta.date,
        dayLabel: meta.dayLabel,
        badge: meta.badge
      });
    } else {
      onUpdatePost(post.id, { date: rawDate });
    }
  };

  const statusBadgeClass = (st) => {
    const s = String(st || '').toUpperCase();
    if (s === 'POSTED' || s === 'PUBLISHED') return 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30';
    if (s === 'READY') return 'bg-indigo-500/15 text-indigo-400 border-indigo-500/30';
    if (s === 'IN PROGRESS') return 'bg-amber-500/15 text-amber-500 border-amber-500/30';
    if (s === 'DELAYED' || s === 'CANCELLED') return 'bg-rose-500/15 text-rose-500 border-rose-500/30';
    return 'bg-sky-500/15 text-sky-500 border-sky-500/30';
  };

  return (
    <div className={`rounded-3xl border shadow-xl overflow-hidden ${
      isDark ? 'bg-[#181924] border-white/5' : 'bg-white border-black/5'
    }`}>
      {/* Sheet Toolbar */}
      <div className={`px-5 py-4 flex flex-wrap items-center justify-between gap-3 border-b ${
        isDark ? 'bg-[#13141c] border-white/5' : 'bg-zinc-50 border-zinc-200/70'
      }`}>
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center">
            <Table2 className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-extrabold tracking-tight">Post Tracker Sheet</h2>
            <p className="text-[11px] text-zinc-400">
              {visiblePosts.length} row{visiblePosts.length === 1 ? '' : 's'}
              {postSheetColumns.length > 0 ? ` • ${postSheetColumns.length} custom column${postSheetColumns.length === 1 ? '' : 's'}` : ''}
              {' • '}Changes sync live with Calendar Cards
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs ${
            isDark ? 'bg-[#181924] border-white/10 text-zinc-200' : 'bg-white border-zinc-200 text-zinc-800'
          }`}>
            <Search className="w-3.5 h-3.5 text-zinc-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search sheet..."
              className="bg-transparent outline-none text-xs w-32 sm:w-44"
            />
            {searchQuery && (
              <button onClick={() => setSearchQuery('')} className="text-zinc-400 hover:text-zinc-600">
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          {canManage && (
            <>
              <GoogleSheetSyncButton sheetKey="post_tracker" isDark={isDark} />
              {isAddingCol ? (
                <form onSubmit={handleCreateColumn} className="flex items-center gap-1.5">
                  <input
                    type="text"
                    autoFocus
                    value={newColLabel}
                    onChange={(e) => setNewColLabel(e.target.value)}
                    placeholder="Column name..."
                    className={`px-3 py-1.5 rounded-full text-xs border outline-none w-36 ${
                      isDark ? 'bg-[#181924] border-indigo-500/50 text-white' : 'bg-white border-indigo-400 text-zinc-900'
                    }`}
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 rounded-full text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white"
                  >
                    Add
                  </button>
                  <button
                    type="button"
                    onClick={() => { setIsAddingCol(false); setNewColLabel(''); }}
                    className="p-1.5 rounded-full text-zinc-400 hover:text-zinc-600"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </form>
              ) : (
                <button
                  onClick={() => setIsAddingCol(true)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold border flex items-center gap-1.5 transition-colors ${
                    isDark
                      ? 'bg-white/5 hover:bg-white/10 border-white/10 text-zinc-200'
                      : 'bg-white hover:bg-zinc-100 border-zinc-200 text-zinc-700'
                  }`}
                >
                  <Columns className="w-3.5 h-3.5 text-indigo-400" />
                  <span>Add Column</span>
                </button>
              )}

              <button
                onClick={handleAddRow}
                disabled={isAddingRow}
                className="px-3.5 py-1.5 rounded-full text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1.5 shadow-sm disabled:opacity-60"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isAddingRow ? 'Adding...' : 'Add Row'}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Excel Formatting Toolbar */}
      <ExcelFormatToolbar fmt={excelFmt} isDark={isDark} />

      <datalist id="cm-content-ids">
        {contentMaster.map((cm) => (
          <option key={cm.id} value={cm.contentId}>
            {cm.brand ? `${cm.brand} — ` : ''}{cm.topic || cm.contentFor || ''}
          </option>
        ))}
      </datalist>

      {/* Spreadsheet Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs min-w-[1380px]">
          <thead>
            <tr className={`border-b text-[10px] font-bold uppercase tracking-wider ${
              isDark ? 'bg-[#13141c]/60 border-white/5 text-zinc-400' : 'bg-zinc-50/80 border-zinc-200 text-zinc-500'
            }`}>
              <th className="py-3 px-3 w-10 text-center border-r border-zinc-200/40 dark:border-white/5">#</th>
              {[
                { key: 'company', label: 'Company Name', cls: 'min-w-[130px]' },
                { key: 'contentId', label: 'Content ID', cls: 'min-w-[100px]' },
                { key: 'title', label: 'Title / Caption', cls: 'min-w-[170px]' },
                { key: 'date', label: 'Scheduled Date', cls: 'min-w-[115px]' },
                { key: 'day', label: 'Day', cls: 'min-w-[95px]' },
                { key: 'month', label: 'Month', cls: 'min-w-[90px]' },
                { key: 'postType', label: 'Post Type', cls: 'min-w-[115px]' },
                { key: 'postingTime', label: 'Posting Time', cls: 'min-w-[95px]' },
                { key: 'assignedTo', label: 'Assigned To', cls: 'min-w-[105px]' },
                { key: 'finalLink', label: 'Final Link', cls: 'min-w-[140px]' },
                { key: 'status', label: 'Status', cls: 'min-w-[125px]' },
                { key: 'postedLink', label: 'Posted Link', cls: 'min-w-[140px]' },
                { key: 'remarks', label: 'Client Remarks', cls: 'min-w-[170px]' }
              ].map((col) => (
                <th
                  key={col.key}
                  onClick={() => excelFmt.selectCol(col.key, `Column: ${col.label}`)}
                  style={excelFmt.getStyle(null, col.key)}
                  title={`Click to select column "${col.label}"`}
                  className={`py-3 px-3 ${col.cls} border-r border-zinc-200/40 dark:border-white/5 cursor-pointer ${
                    excelFmt.isColSelected(col.key) ? 'ring-2 ring-inset ring-indigo-500' : ''
                  }`}
                >
                  {col.label}
                </th>
              ))}
              {postSheetColumns.map((col) => (
                <th
                  key={col.id}
                  className="py-3 px-3 min-w-[135px] border-r border-zinc-200/40 dark:border-white/5 group"
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="truncate text-indigo-400">{col.label}</span>
                    {canManage && onDeleteColumn && (
                      <button
                        onClick={() => onDeleteColumn(col.id)}
                        title={`Delete column "${col.label}"`}
                        className="opacity-60 hover:opacity-100 text-zinc-400 hover:text-rose-500 p-0.5 rounded"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </th>
              ))}
              {canManage && (
                <th className="py-3 px-3 w-14 text-center">Del</th>
              )}
            </tr>
          </thead>

          <tbody className="divide-y divide-zinc-200/50 dark:divide-white/5">
            {visiblePosts.length === 0 ? (
              <tr>
                <td
                  colSpan={14 + postSheetColumns.length + (canManage ? 1 : 0)}
                  className="py-10 text-center text-xs text-zinc-400"
                >
                  No rows match this view. Click <strong>+ Add Row</strong> to create one.
                </td>
              </tr>
            ) : (
              visiblePosts.map((post, idx) => {
                const rowSelected = excelFmt.isRowSelected(post.id);
                return (
                <tr
                  key={post.id}
                  style={excelFmt.getStyle(post.id, null)}
                  className={`hover:bg-zinc-50/80 dark:hover:bg-white/[0.02] transition-colors ${
                    rowSelected ? 'ring-2 ring-inset ring-indigo-500' : ''
                  }`}
                >
                  <td
                    onClick={() => excelFmt.selectRow(post.id, `Row #${idx + 1}: ${post.contentId || post.company || 'Post'}`)}
                    title="Click to select whole row"
                    className={`py-1.5 px-3 text-center font-mono text-[11px] border-r border-zinc-200/40 dark:border-white/5 cursor-pointer font-bold ${
                      rowSelected ? 'bg-indigo-600 text-white' : 'text-zinc-400 hover:text-indigo-400'
                    }`}
                  >
                    {idx + 1}
                  </td>

                  <td style={excelFmt.getStyle(post.id, 'company')} className="py-1.5 px-1.5 border-r border-zinc-200/40 dark:border-white/5 font-bold">
                    <EditableCell
                      value={post.company}
                      disabled={!canManage}
                      placeholder="Company"
                      onCommit={(val) => onUpdatePost(post.id, { company: val })}
                    />
                  </td>

                  <td className="py-1.5 px-1.5 border-r border-zinc-200/40 dark:border-white/5 font-mono text-indigo-400 font-bold">
                    <EditableCell
                      value={post.contentId}
                      list="cm-content-ids"
                      disabled={!canManage}
                      placeholder="SYN50"
                      onCommit={(val) => onUpdatePost(post.id, { contentId: val })}
                    />
                  </td>

                  <td className="py-1.5 px-1.5 border-r border-zinc-200/40 dark:border-white/5">
                    <EditableCell
                      value={post.title}
                      disabled={!canManage}
                      placeholder="Post title / caption"
                      onCommit={(val) => onUpdatePost(post.id, { title: val })}
                    />
                  </td>

                  <td className="py-1.5 px-1.5 border-r border-zinc-200/40 dark:border-white/5 font-mono">
                    <EditableCell
                      value={post.date}
                      disabled={!canManage}
                      placeholder="dd-mm-yyyy"
                      onCommit={(val) => handleDateChange(post, val)}
                    />
                  </td>

                  <td className="py-1.5 px-3 border-r border-zinc-200/40 dark:border-white/5 text-[11px] font-semibold text-zinc-400">
                    {extractDayName(post)}
                  </td>

                  <td className="py-1.5 px-1.5 border-r border-zinc-200/40 dark:border-white/5 font-mono">
                    <EditableCell
                      value={post.badge}
                      disabled={!canManage}
                      placeholder="DEC-26"
                      onCommit={(val) => onUpdatePost(post.id, { badge: val })}
                    />
                  </td>

                  <td className="py-1.5 px-1.5 border-r border-zinc-200/40 dark:border-white/5">
                    <select
                      value={post.type ? (TYPE_OPTIONS.includes(String(post.type).toUpperCase()) ? String(post.type).toUpperCase() : post.type) : ''}
                      disabled={!canManage}
                      onChange={(e) => onUpdatePost(post.id, { type: e.target.value })}
                      className={`w-full px-2 py-1.5 rounded-lg text-[11px] font-bold uppercase outline-none border border-transparent focus:border-indigo-500/60 ${
                        isDark ? 'bg-[#12131b] text-zinc-200' : 'bg-zinc-100 text-zinc-800'
                      }`}
                    >
                      <option value="">—</option>
                      {!TYPE_OPTIONS.includes(String(post.type || '').toUpperCase()) && post.type && (
                        <option value={post.type}>{post.type}</option>
                      )}
                      {TYPE_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>{opt}</option>
                      ))}
                    </select>
                  </td>

                  <td className="py-1.5 px-1.5 border-r border-zinc-200/40 dark:border-white/5 font-mono">
                    <EditableCell
                      value={post.time}
                      disabled={!canManage}
                      placeholder="11:00 AM"
                      onCommit={(val) => onUpdatePost(post.id, { time: val })}
                    />
                  </td>

                  <td className="py-1.5 px-1.5 border-r border-zinc-200/40 dark:border-white/5">
                    <EditableCell
                      value={post.assignedTo}
                      disabled={!canManage}
                      placeholder="Assignee"
                      onCommit={(val) => onUpdatePost(post.id, { assignedTo: val })}
                    />
                  </td>

                  <td
                    className="py-1.5 px-1.5 border-r border-zinc-200/40 dark:border-white/5"
                    title={post.isLinkFromContentMaster ? 'Final Link auto-linked from Content Master via Content ID' : 'Manual Final Link (or link via Content ID)'}
                  >
                    <div className="flex items-center gap-1">
                      {post.isLinkFromContentMaster && (
                        <span className="text-[10px] font-bold text-indigo-400 shrink-0" title="Auto-linked from Content Master">
                          🔗
                        </span>
                      )}
                      <EditableCell
                        value={post.liveLink}
                        disabled={!canManage}
                        placeholder="https://..."
                        onCommit={(val) => onUpdatePost(post.id, { liveLink: val })}
                      />
                      {post.liveLink && (
                        <a
                          href={post.liveLink}
                          target="_blank"
                          rel="noreferrer"
                          title="Open Final Link"
                          className="p-1 text-indigo-400 hover:text-indigo-300 shrink-0"
                        >
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  </td>

                  <td className="py-1.5 px-1.5 border-r border-zinc-200/40 dark:border-white/5">
                    <select
                      value={post.status ? String(post.status).toUpperCase() : ''}
                      disabled={!canManage}
                      onChange={(e) => onUpdatePost(post.id, { status: e.target.value })}
                      className={`w-full px-2 py-1 rounded-full text-[10px] font-bold uppercase border outline-none cursor-pointer ${
                        post.status ? statusBadgeClass(post.status) : (isDark ? 'bg-[#12131b] text-zinc-400 border-white/10' : 'bg-zinc-100 text-zinc-500 border-zinc-200')
                      }`}
                    >
                      <option value="">—</option>
                      {!STATUS_OPTIONS.includes(String(post.status || '').toUpperCase()) && post.status && (
                        <option value={post.status}>{post.status}</option>
                      )}
                      {STATUS_OPTIONS.map((st) => (
                        <option key={st} value={st} className={isDark ? 'bg-[#181924] text-white' : 'bg-white text-zinc-900'}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </td>

                  <td className="py-1.5 px-1.5 border-r border-zinc-200/40 dark:border-white/5">
                    <div className="flex items-center gap-1">
                      <EditableCell
                        value={post.postedLink}
                        disabled={!canManage}
                        placeholder="https://..."
                        onCommit={(val) => onUpdatePost(post.id, { postedLink: val })}
                      />
                      {post.postedLink && (
                        <a
                          href={post.postedLink}
                          target="_blank"
                          rel="noreferrer"
                          title="Open Posted Link"
                          className="p-1 text-emerald-400 hover:text-emerald-300 shrink-0"
                        >
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  </td>

                  <td className="py-1.5 px-1.5 border-r border-zinc-200/40 dark:border-white/5">
                    <EditableCell
                      value={post.clientRemarks}
                      disabled={!canManage}
                      placeholder="Add remarks..."
                      onCommit={(val) => onUpdatePost(post.id, { clientRemarks: val })}
                    />
                  </td>

                  {postSheetColumns.map((col) => (
                    <td key={col.id} className="py-1.5 px-1.5 border-r border-zinc-200/40 dark:border-white/5">
                      <EditableCell
                        value={post.extraCols?.[col.id] ?? ''}
                        disabled={!canManage}
                        placeholder="—"
                        onCommit={(val) =>
                          onUpdatePost(post.id, {
                            extraCols: { ...(post.extraCols || {}), [col.id]: val }
                          })
                        }
                      />
                    </td>
                  ))}

                  {canManage && (
                    <td className="py-1.5 px-2 text-center">
                      <button
                        onClick={() => onDeletePost && onDeletePost(post.id)}
                        title="Delete row"
                        className="p-1.5 rounded-lg text-zinc-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  )}
                </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <PaginationBar
        page={page}
        totalPages={totalPages}
        total={totalRows}
        limit={limit}
        loading={loadingPage}
        isDark={isDark}
        onPageChange={(nextPage) => setPage(nextPage)}
        onLimitChange={(nextLimit) => {
          setLimit(nextLimit);
          setPage(1);
        }}
      />
    </div>
  );
}
