import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export default function PaginationBar({
  page = 1,
  totalPages = 1,
  total = 0,
  limit = 15,
  loading = false,
  isDark = true,
  onPageChange,
  onLimitChange,
  pageSizeOptions = [10, 15, 25, 50]
}) {
  const safeTotal = Number(total || 0);
  const safePage = Math.max(1, Number(page || 1));
  const safeLimit = Math.max(1, Number(limit || 15));
  const safeTotalPages = Math.max(1, Number(totalPages || 1));

  const startIdx = safeTotal === 0 ? 0 : (safePage - 1) * safeLimit + 1;
  const endIdx = Math.min(safeTotal, safePage * safeLimit);

  return (
    <div className={`px-5 py-3 flex flex-wrap items-center justify-between gap-3 border-t text-xs ${
      isDark ? 'border-white/5 bg-[#13141c]/60 text-zinc-400' : 'border-zinc-200/70 bg-zinc-50/70 text-zinc-600'
    }`}>
      <div className="flex items-center gap-3">
        <span>
          Showing <strong className={isDark ? 'text-white' : 'text-zinc-900'}>{startIdx}–{endIdx}</strong> of{' '}
          <strong className={isDark ? 'text-white' : 'text-zinc-900'}>{safeTotal}</strong>
        </span>
        {onLimitChange && (
          <label className="flex items-center gap-1.5">
            <span>Rows:</span>
            <select
              value={safeLimit}
              onChange={(e) => onLimitChange(Number(e.target.value))}
              className={`px-2 py-1 rounded-lg border text-[11px] font-bold outline-none ${
                isDark ? 'bg-[#181924] border-white/10 text-zinc-200' : 'bg-white border-zinc-200 text-zinc-800'
              }`}
            >
              {pageSizeOptions.map((opt) => (
                <option key={opt} value={opt}>{opt}</option>
              ))}
            </select>
          </label>
        )}
      </div>

      <div className="flex items-center gap-2">
        {loading && (
          <span className="text-[11px] font-semibold text-indigo-400 animate-pulse mr-1">
            Loading...
          </span>
        )}
        <button
          type="button"
          disabled={loading || safePage <= 1}
          onClick={() => onPageChange && onPageChange(safePage - 1)}
          className={`px-3 py-1.5 rounded-full text-[11px] font-bold border flex items-center gap-1 transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
            isDark
              ? 'bg-white/5 hover:bg-white/10 border-white/10 text-zinc-200'
              : 'bg-white hover:bg-zinc-100 border-zinc-200 text-zinc-800'
          }`}
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          <span>Prev</span>
        </button>

        <span className="px-2 font-mono text-[11px] font-bold">
          Page <span className={isDark ? 'text-white' : 'text-zinc-900'}>{safePage}</span> / {safeTotalPages}
        </span>

        <button
          type="button"
          disabled={loading || safePage >= safeTotalPages}
          onClick={() => onPageChange && onPageChange(safePage + 1)}
          className={`px-3 py-1.5 rounded-full text-[11px] font-bold border flex items-center gap-1 transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
            isDark
              ? 'bg-white/5 hover:bg-white/10 border-white/10 text-zinc-200'
              : 'bg-white hover:bg-zinc-100 border-zinc-200 text-zinc-800'
          }`}
        >
          <span>Next</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
