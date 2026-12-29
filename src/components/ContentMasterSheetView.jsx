import React, { useState, useEffect, useCallback } from 'react';
import {
  Plus,
  Trash2,
  ExternalLink,
  Table2,
  Search,
  X,
  Link2,
  CalendarPlus
} from 'lucide-react';
import { api } from '../api/client';
import PaginationBar from './PaginationBar';
import ExcelFormatToolbar, { useExcelFormatting } from './ExcelFormatToolbar';
import GoogleSheetSyncButton from './GoogleSheetSyncButton';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function computeDayName(dateStr) {
  if (!dateStr) return '';
  const clean = String(dateStr).trim();
  let d, m, y;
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
    return '';
  }
  const dt = new Date(y, m - 1, d);
  if (Number.isNaN(dt.getTime())) return '';
  return WEEKDAYS[dt.getDay()];
}

function EditableCell({ value, onCommit, placeholder = '', disabled = false, className = '' }) {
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
      type="text"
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

const CONTENT_TYPES = ['Image', 'Video'];
const CONTENT_FOR_OPTIONS = ['Carousel', 'Static Post', 'AI-Reel/Short', 'UGC-Reel/Short', 'Reel', 'Story', 'YouTube Short'];
const REVIEW_STATUS_OPTIONS = ['Review Pending', 'Approved', 'Changes Suggested', 'Not Considered'];
const EDIT_STATUS_OPTIONS = ['In Queue', 'Editing in process', 'Completed', 'On Hold'];
const FINAL_APPROVAL_OPTIONS = ['Pending', 'Approved', 'Changes Needed', 'Rejected'];

export default function ContentMasterSheetView({
  contentMaster = [],
  canManage = false,
  isAdmin = false,
  isDark = false,
  brandFilter = 'ALL',
  onAddContent,
  onUpdateContent,
  onDeleteContent,
  onScheduleFromContent
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const excelFmt = useExcelFormatting('content_master_sheet');
  const [isAddingRow, setIsAddingRow] = useState(false);

  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);
  const [pagedRows, setPagedRows] = useState([]);
  const [totalRows, setTotalRows] = useState(contentMaster.length);
  const [totalPages, setTotalPages] = useState(1);
  const [loadingPage, setLoadingPage] = useState(false);

  const fetchPage = useCallback(async (targetPage = page, targetLimit = limit) => {
    setLoadingPage(true);
    try {
      const res = await api.getContentMasterPage({
        page: targetPage,
        limit: targetLimit,
        brand: brandFilter,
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
        const tp = Math.max(1, Math.ceil(res.length / targetLimit));
        const safeP = Math.min(targetPage, tp);
        setTotalRows(res.length);
        setTotalPages(tp);
        setPagedRows(res.slice((safeP - 1) * targetLimit, safeP * targetLimit));
      }
    } catch {
      const filtered = contentMaster.filter((item) => {
        if (brandFilter && brandFilter !== 'ALL' && brandFilter !== 'All' && String(item.brand || '').toLowerCase() !== brandFilter.toLowerCase()) {
          return false;
        }
        if (!searchQuery.trim()) return true;
        const q = searchQuery.toLowerCase();
        return (
          (item.brand || '').toLowerCase().includes(q) ||
          (item.contentId || '').toLowerCase().includes(q) ||
          (item.topic || '').toLowerCase().includes(q) ||
          (item.creatorName || '').toLowerCase().includes(q) ||
          (item.editorName || '').toLowerCase().includes(q) ||
          (item.reviewBy || '').toLowerCase().includes(q)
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
  }, [page, limit, brandFilter, searchQuery, contentMaster]);

  useEffect(() => {
    setPage(1);
  }, [brandFilter, searchQuery, limit]);

  useEffect(() => {
    fetchPage(page, limit);
  }, [page, limit, brandFilter, searchQuery, contentMaster, fetchPage]);

  const handleAddRow = async () => {
    if (!onAddContent || isAddingRow) return;
    setIsAddingRow(true);
    try {
      await onAddContent({
        id: `cm-${Date.now()}`,
        brand: brandFilter !== 'ALL' ? brandFilter : '',
        contentId: `SYN${Math.floor(100 + Math.random() * 900)}`,
        contentType: '',
        contentFor: '',
        creatorName: '',
        creationDate: '',
        day: '',
        topic: '',
        rawLink: '',
        firstEditDate: '',
        editorName: '',
        editorRemarks: '',
        editedLink: '',
        reviewDate: '',
        reviewStatus: 'Review Pending',
        reviewRemarks: '',
        reviewBy: '',
        instagram: false,
        fb: false,
        linkedin: false,
        firstEditStatus: '',
        finalApproval: 'Pending'
      });
    } finally {
      setIsAddingRow(false);
    }
  };

  const handleCreationDateChange = (row, val) => {
    const derivedDay = computeDayName(val);
    const updates = { creationDate: val };
    if (derivedDay) updates.day = derivedDay;
    onUpdateContent(row.id, updates);
  };

  const statusBadgeClass = (st) => {
    const s = String(st || '').toUpperCase();
    if (s === 'POSTED' || s === 'PUBLISHED' || s === 'APPROVED') return 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30';
    if (s === 'READY' || s === 'COMPLETED') return 'bg-indigo-500/15 text-indigo-400 border-indigo-500/30';
    if (s === 'IN PROGRESS' || s === 'REVIEW PENDING' || s === 'EDITING IN PROCESS') return 'bg-amber-500/15 text-amber-500 border-amber-500/30';
    if (s === 'DELAYED' || s === 'CANCELLED' || s === 'CHANGES SUGGESTED' || s === 'REJECTED' || s === 'NOT CONSIDERED') {
      return 'bg-rose-500/15 text-rose-500 border-rose-500/30';
    }
    if (s === 'SCHEDULED') return 'bg-sky-500/15 text-sky-500 border-sky-500/30';
    return 'bg-zinc-500/10 text-zinc-400 border-zinc-500/20';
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
          <div className="w-8 h-8 rounded-xl bg-indigo-500/15 text-indigo-400 flex items-center justify-center">
            <Table2 className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-extrabold tracking-tight">Content Master</h2>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                <Link2 className="w-3 h-3" /> Linked to Post Tracker
              </span>
            </div>
            <p className="text-[11px] text-zinc-400">
              {totalRows} item{totalRows === 1 ? '' : 's'}
              {' • '}
              {isAdmin ? 'Admin view (all content)' : 'Showing only content assigned to you'}
              {' • '}Posting Status &amp; Date auto-sync via Content ID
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
              placeholder="Search content master..."
              className="bg-transparent outline-none text-xs w-36 sm:w-48"
            />
            {searchQuery && (
              <button onClick={() => setSearchQuery('')} className="text-zinc-400 hover:text-zinc-600">
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          {canManage && (
            <>
              <GoogleSheetSyncButton sheetKey="content_master" isDark={isDark} />
              <button
                onClick={handleAddRow}
                disabled={isAddingRow}
                className="px-3.5 py-1.5 rounded-full text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white flex items-center gap-1.5 shadow-sm disabled:opacity-60"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isAddingRow ? 'Adding...' : 'Add Content'}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Excel Formatting Toolbar */}
      <ExcelFormatToolbar fmt={excelFmt} isDark={isDark} />

      {/* Spreadsheet Table (Creation Month intentionally omitted; derived from Creation Date) */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs min-w-[2350px]">
          <thead>
            <tr className={`border-b text-[10px] font-bold uppercase tracking-wider ${
              isDark ? 'bg-[#13141c]/60 border-white/5 text-zinc-400' : 'bg-zinc-50/80 border-zinc-200 text-zinc-500'
            }`}>
              <th className="py-3 px-3 w-10 text-center border-r border-zinc-200/40 dark:border-white/5">#</th>
              <th className="py-3 px-3 min-w-[120px] border-r border-zinc-200/40 dark:border-white/5">Brand / Client</th>
              <th className="py-3 px-3 min-w-[105px] border-r border-zinc-200/40 dark:border-white/5 text-indigo-400">Content ID</th>
              <th className="py-3 px-3 min-w-[100px] border-r border-zinc-200/40 dark:border-white/5">Content Type</th>
              <th className="py-3 px-3 min-w-[125px] border-r border-zinc-200/40 dark:border-white/5">Content For</th>
              <th className="py-3 px-3 min-w-[115px] border-r border-zinc-200/40 dark:border-white/5">Creator Name</th>
              <th className="py-3 px-3 min-w-[115px] border-r border-zinc-200/40 dark:border-white/5">Creation Date</th>
              <th className="py-3 px-3 min-w-[90px] border-r border-zinc-200/40 dark:border-white/5">Day</th>
              <th className="py-3 px-3 min-w-[180px] border-r border-zinc-200/40 dark:border-white/5">Topic</th>
              <th className="py-3 px-3 min-w-[155px] border-r border-zinc-200/40 dark:border-white/5">Raw / Ref Link</th>
              <th className="py-3 px-3 min-w-[110px] border-r border-zinc-200/40 dark:border-white/5">1st Edit Date</th>
              <th className="py-3 px-3 min-w-[110px] border-r border-zinc-200/40 dark:border-white/5">Editor Name</th>
              <th className="py-3 px-3 min-w-[140px] border-r border-zinc-200/40 dark:border-white/5">Editor Remarks</th>
              <th className="py-3 px-3 min-w-[155px] border-r border-zinc-200/40 dark:border-white/5">Edited Link</th>
              <th className="py-3 px-3 min-w-[110px] border-r border-zinc-200/40 dark:border-white/5">Review Date</th>
              <th className="py-3 px-3 min-w-[135px] border-r border-zinc-200/40 dark:border-white/5">Review Status</th>
              <th className="py-3 px-3 min-w-[140px] border-r border-zinc-200/40 dark:border-white/5">Review Remarks</th>
              <th className="py-3 px-3 min-w-[105px] border-r border-zinc-200/40 dark:border-white/5">Review By</th>
              <th className="py-3 px-2 w-14 text-center border-r border-zinc-200/40 dark:border-white/5">IG</th>
              <th className="py-3 px-2 w-14 text-center border-r border-zinc-200/40 dark:border-white/5">FB</th>
              <th className="py-3 px-2 w-14 text-center border-r border-zinc-200/40 dark:border-white/5">IN</th>
              <th className="py-3 px-3 min-w-[130px] border-r border-zinc-200/40 dark:border-white/5 text-emerald-400">
                <span className="inline-flex items-center gap-1"><Link2 className="w-3 h-3" /> Posting Status</span>
              </th>
              <th className="py-3 px-3 min-w-[115px] border-r border-zinc-200/40 dark:border-white/5 text-emerald-400">
                <span className="inline-flex items-center gap-1"><Link2 className="w-3 h-3" /> Posted Date</span>
              </th>
              <th className="py-3 px-3 min-w-[120px] border-r border-zinc-200/40 dark:border-white/5">1st Edit</th>
              <th className="py-3 px-3 min-w-[125px] border-r border-zinc-200/40 dark:border-white/5">Final Approval</th>
              {canManage && <th className="py-3 px-3 w-20 text-center">Actions</th>}
            </tr>
          </thead>

          <tbody className="divide-y divide-zinc-200/50 dark:divide-white/5">
            {pagedRows.length === 0 ? (
              <tr>
                <td colSpan={26} className="py-10 px-6 text-left text-xs text-zinc-400">
                  {isAdmin
                    ? 'No content items yet. Click + Add Content to start tracking.'
                    : 'No content items assigned to you yet.'}
                </td>
              </tr>
            ) : (
              pagedRows.map((row, idx) => {
                const rowSelected = excelFmt.isRowSelected(row.id);
                const dayDisplay = row.day || computeDayName(row.creationDate) || '-';
                return (
                  <tr
                    key={row.id}
                    style={excelFmt.getStyle(row.id, null)}
                    className={`hover:bg-zinc-50/80 dark:hover:bg-white/[0.02] transition-colors ${
                      rowSelected ? 'ring-2 ring-inset ring-indigo-500' : ''
                    }`}
                  >
                    <td
                      onClick={() => excelFmt.selectRow(row.id, `Row #${idx + 1}: ${row.contentId || row.brand}`)}
                      className={`py-1.5 px-3 text-center font-mono text-[11px] border-r border-zinc-200/40 dark:border-white/5 cursor-pointer font-bold ${
                        rowSelected ? 'bg-indigo-600 text-white' : 'text-zinc-400 hover:text-indigo-400'
                      }`}
                    >
                      {(page - 1) * limit + idx + 1}
                    </td>

                    <td className="py-1.5 px-1.5 border-r border-zinc-200/40 dark:border-white/5 font-bold">
                      <EditableCell value={row.brand} disabled={!canManage} placeholder="Brand" onCommit={(val) => onUpdateContent(row.id, { brand: val })} />
                    </td>

                    <td className="py-1.5 px-1.5 border-r border-zinc-200/40 dark:border-white/5 font-mono text-indigo-400 font-bold">
                      <EditableCell value={row.contentId} disabled={!canManage} placeholder="SYN100" onCommit={(val) => onUpdateContent(row.id, { contentId: val })} />
                    </td>

                    <td className="py-1.5 px-1.5 border-r border-zinc-200/40 dark:border-white/5">
                      <select
                        value={row.contentType || ''}
                        disabled={!canManage}
                        onChange={(e) => onUpdateContent(row.id, { contentType: e.target.value })}
                        className={`w-full px-2 py-1.5 rounded-lg text-[11px] font-semibold outline-none border border-transparent focus:border-indigo-500/60 ${
                          isDark ? 'bg-[#12131b] text-zinc-200' : 'bg-zinc-100 text-zinc-800'
                        }`}
                      >
                        <option value="">—</option>
                        {CONTENT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                      </select>
                    </td>

                    <td className="py-1.5 px-1.5 border-r border-zinc-200/40 dark:border-white/5">
                      <select
                        value={row.contentFor || ''}
                        disabled={!canManage}
                        onChange={(e) => onUpdateContent(row.id, { contentFor: e.target.value })}
                        className={`w-full px-2 py-1.5 rounded-lg text-[11px] font-semibold outline-none border border-transparent focus:border-indigo-500/60 ${
                          isDark ? 'bg-[#12131b] text-zinc-200' : 'bg-zinc-100 text-zinc-800'
                        }`}
                      >
                        <option value="">—</option>
                        {row.contentFor && !CONTENT_FOR_OPTIONS.includes(row.contentFor) && (
                          <option value={row.contentFor}>{row.contentFor}</option>
                        )}
                        {CONTENT_FOR_OPTIONS.map((opt) => <option key={opt} value={opt}>{opt}</option>)}
                      </select>
                    </td>

                    <td className="py-1.5 px-1.5 border-r border-zinc-200/40 dark:border-white/5">
                      <EditableCell value={row.creatorName} disabled={!canManage} placeholder="Creator" onCommit={(val) => onUpdateContent(row.id, { creatorName: val })} />
                    </td>

                    <td className="py-1.5 px-1.5 border-r border-zinc-200/40 dark:border-white/5 font-mono">
                      <EditableCell value={row.creationDate} disabled={!canManage} placeholder="dd-mm-yyyy" onCommit={(val) => handleCreationDateChange(row, val)} />
                    </td>

                    <td className="py-1.5 px-3 border-r border-zinc-200/40 dark:border-white/5 text-[11px] font-semibold text-zinc-400">
                      {dayDisplay}
                    </td>

                    <td className="py-1.5 px-1.5 border-r border-zinc-200/40 dark:border-white/5">
                      <EditableCell value={row.topic} disabled={!canManage} placeholder="Topic / concept" onCommit={(val) => onUpdateContent(row.id, { topic: val })} />
                    </td>

                    <td className="py-1.5 px-1.5 border-r border-zinc-200/40 dark:border-white/5">
                      <div className="flex items-center gap-1">
                        <EditableCell value={row.rawLink} disabled={!canManage} placeholder="https://..." onCommit={(val) => onUpdateContent(row.id, { rawLink: val })} />
                        {row.rawLink && (
                          <a href={row.rawLink} target="_blank" rel="noreferrer" title="Open Raw Link" className="p-1 text-indigo-400 hover:text-indigo-300 shrink-0">
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    </td>

                    <td className="py-1.5 px-1.5 border-r border-zinc-200/40 dark:border-white/5 font-mono">
                      <EditableCell value={row.firstEditDate} disabled={!canManage} placeholder="dd-mm-yyyy" onCommit={(val) => onUpdateContent(row.id, { firstEditDate: val })} />
                    </td>

                    <td className="py-1.5 px-1.5 border-r border-zinc-200/40 dark:border-white/5">
                      <EditableCell value={row.editorName} disabled={!canManage} placeholder="Editor" onCommit={(val) => onUpdateContent(row.id, { editorName: val })} />
                    </td>

                    <td className="py-1.5 px-1.5 border-r border-zinc-200/40 dark:border-white/5">
                      <EditableCell value={row.editorRemarks} disabled={!canManage} placeholder="Remarks" onCommit={(val) => onUpdateContent(row.id, { editorRemarks: val })} />
                    </td>

                    <td className="py-1.5 px-1.5 border-r border-zinc-200/40 dark:border-white/5">
                      <div className="flex items-center gap-1">
                        <EditableCell value={row.editedLink} disabled={!canManage} placeholder="https://..." onCommit={(val) => onUpdateContent(row.id, { editedLink: val })} />
                        {row.editedLink && (
                          <a href={row.editedLink} target="_blank" rel="noreferrer" title="Open Edited Link" className="p-1 text-emerald-400 hover:text-emerald-300 shrink-0">
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    </td>

                    <td className="py-1.5 px-1.5 border-r border-zinc-200/40 dark:border-white/5 font-mono">
                      <EditableCell value={row.reviewDate} disabled={!canManage} placeholder="dd-mm-yyyy" onCommit={(val) => onUpdateContent(row.id, { reviewDate: val })} />
                    </td>

                    <td className="py-1.5 px-1.5 border-r border-zinc-200/40 dark:border-white/5">
                      <select
                        value={row.reviewStatus || ''}
                        disabled={!canManage}
                        onChange={(e) => onUpdateContent(row.id, { reviewStatus: e.target.value })}
                        className={`w-full px-2 py-1 rounded-full text-[10px] font-bold uppercase border outline-none cursor-pointer ${
                          statusBadgeClass(row.reviewStatus)
                        }`}
                      >
                        <option value="">—</option>
                        {REVIEW_STATUS_OPTIONS.map((st) => (
                          <option key={st} value={st} className={isDark ? 'bg-[#181924] text-white' : 'bg-white text-zinc-900'}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </td>

                    <td className="py-1.5 px-1.5 border-r border-zinc-200/40 dark:border-white/5">
                      <EditableCell value={row.reviewRemarks} disabled={!canManage} placeholder="Review notes" onCommit={(val) => onUpdateContent(row.id, { reviewRemarks: val })} />
                    </td>

                    <td className="py-1.5 px-1.5 border-r border-zinc-200/40 dark:border-white/5">
                      <EditableCell value={row.reviewBy} disabled={!canManage} placeholder="Reviewer" onCommit={(val) => onUpdateContent(row.id, { reviewBy: val })} />
                    </td>

                    <td className="py-1.5 px-2 text-center border-r border-zinc-200/40 dark:border-white/5">
                      <input type="checkbox" checked={Boolean(row.instagram)} disabled={!canManage} onChange={(e) => onUpdateContent(row.id, { instagram: e.target.checked })} className="accent-indigo-500 cursor-pointer" />
                    </td>
                    <td className="py-1.5 px-2 text-center border-r border-zinc-200/40 dark:border-white/5">
                      <input type="checkbox" checked={Boolean(row.fb)} disabled={!canManage} onChange={(e) => onUpdateContent(row.id, { fb: e.target.checked })} className="accent-indigo-500 cursor-pointer" />
                    </td>
                    <td className="py-1.5 px-2 text-center border-r border-zinc-200/40 dark:border-white/5">
                      <input type="checkbox" checked={Boolean(row.linkedin)} disabled={!canManage} onChange={(e) => onUpdateContent(row.id, { linkedin: e.target.checked })} className="accent-indigo-500 cursor-pointer" />
                    </td>

                    {/* Live-Linked from Post Tracker via Content ID */}
                    <td
                      className="py-1.5 px-2.5 border-r border-zinc-200/40 dark:border-white/5"
                      title={row.linkedPostCount ? `Auto-linked from ${row.linkedPostCount} Post Tracker row(s) matching ${row.contentId}` : 'No matching Content ID in Post Tracker yet'}
                    >
                      {row.postingStatus ? (
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${statusBadgeClass(row.postingStatus)}`}>
                          <Link2 className="w-2.5 h-2.5" />
                          {row.postingStatus}
                        </span>
                      ) : (
                        <span className="text-[10px] text-zinc-500 italic">Not in tracker</span>
                      )}
                    </td>

                    <td
                      className="py-1.5 px-2.5 border-r border-zinc-200/40 dark:border-white/5 font-mono text-[11px]"
                      title="Auto-linked from Post Tracker"
                    >
                      {row.postedDate ? (
                        <span className="text-emerald-400 font-semibold">{row.postedDate}</span>
                      ) : (
                        <span className="text-zinc-500">—</span>
                      )}
                    </td>

                    <td className="py-1.5 px-1.5 border-r border-zinc-200/40 dark:border-white/5">
                      <select
                        value={row.firstEditStatus || ''}
                        disabled={!canManage}
                        onChange={(e) => onUpdateContent(row.id, { firstEditStatus: e.target.value })}
                        className={`w-full px-2 py-1 rounded-lg text-[10px] font-semibold outline-none border border-transparent ${
                          isDark ? 'bg-[#12131b] text-zinc-200' : 'bg-zinc-100 text-zinc-800'
                        }`}
                      >
                        <option value="">—</option>
                        {EDIT_STATUS_OPTIONS.map((st) => <option key={st} value={st}>{st}</option>)}
                      </select>
                    </td>

                    <td className="py-1.5 px-1.5 border-r border-zinc-200/40 dark:border-white/5">
                      <select
                        value={row.finalApproval || ''}
                        disabled={!canManage}
                        onChange={(e) => onUpdateContent(row.id, { finalApproval: e.target.value })}
                        className={`w-full px-2 py-1 rounded-full text-[10px] font-bold uppercase border outline-none cursor-pointer ${
                          statusBadgeClass(row.finalApproval)
                        }`}
                      >
                        <option value="">—</option>
                        {FINAL_APPROVAL_OPTIONS.map((st) => (
                          <option key={st} value={st} className={isDark ? 'bg-[#181924] text-white' : 'bg-white text-zinc-900'}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </td>

                    {canManage && (
                      <td className="py-1.5 px-2 text-center">
                        <div className="flex items-center justify-center gap-1">
                          {onScheduleFromContent && (
                            <button
                              onClick={() => onScheduleFromContent(row)}
                              title={`Send ${row.contentId} to Post Tracker`}
                              className="p-1.5 rounded-lg text-zinc-400 hover:text-emerald-400 hover:bg-emerald-500/10 transition-colors"
                            >
                              <CalendarPlus className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            onClick={() => onDeleteContent && onDeleteContent(row.id)}
                            title="Delete content row"
                            className="p-1.5 rounded-lg text-zinc-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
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
