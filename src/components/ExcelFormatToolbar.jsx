import React, { useCallback, useEffect, useRef, useState } from 'react';
import { api, getToken } from '../api/client';
import {
  Bold,
  Italic,
  Underline,
  Strikethrough,
  AlignLeft,
  AlignCenter,
  AlignRight,
  PaintBucket,
  Type,
  Eraser
} from 'lucide-react';

const FILL_PRESETS = [
  '#fef08a', // Yellow
  '#bbf7d0', // Green
  '#bfdbfe', // Blue
  '#fecaca', // Red
  '#e9d5ff', // Purple
  '#fed7aa', // Orange
  '#a5f3fc', // Cyan
  '#e2e8f0'  // Slate
];

const TEXT_PRESETS = [
  '#ffffff',
  '#111827',
  '#ef4444',
  '#22c55e',
  '#3b82f6',
  '#f59e0b'
];

const EMPTY_FMT = { rows: {}, cols: {}, cells: {} };

/**
 * Reusable Excel-like formatting state for rows, columns, and cells.
 * Click a row number (#) to select the whole row, or a column header to select the whole column.
 */
export function useExcelFormatting(sheetKey) {
  const [formats, setFormats] = useState(EMPTY_FMT);
  // { type: 'row' | 'col' | 'cell', key: string, label: string }
  const [selection, setSelection] = useState(null);
  const saveTimerRef = useRef(null);
  const skipNextFetchRef = useRef(false);

  const loadFromServer = useCallback(async () => {
    if (!sheetKey) return;
    try {
      const data = await api.getSheetFormats(sheetKey);
      setFormats({
        rows: data?.rows || {},
        cols: data?.cols || {},
        cells: data?.cells || {}
      });
    } catch {
      // ignore if offline
    }
  }, [sheetKey]);

  useEffect(() => {
    setSelection(null);
    loadFromServer();
  }, [sheetKey, loadFromServer]);

  // Listen for live SSE updates from other team members
  useEffect(() => {
    const token = getToken();
    if (!token || !sheetKey) return undefined;
    const es = new EventSource(`/api/events?token=${encodeURIComponent(token)}`);
    es.addEventListener('sheet_format_changed', (ev) => {
      try {
        const msg = JSON.parse(ev.data || '{}');
        if (msg.sheetKey === sheetKey) {
          if (skipNextFetchRef.current) {
            skipNextFetchRef.current = false;
            return;
          }
          loadFromServer();
        }
      } catch {
        // ignore
      }
    });
    return () => es.close();
  }, [sheetKey, loadFromServer]);

  const persistFormats = useCallback(
    (nextFormats) => {
      if (!sheetKey) return;
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(() => {
        skipNextFetchRef.current = true;
        api.saveSheetFormats(sheetKey, nextFormats).catch(() => {
          skipNextFetchRef.current = false;
        });
      }, 160);
    },
    [sheetKey]
  );

  useEffect(() => () => {
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
  }, []);

  const selectRow = useCallback((rowKey, label) => {
    setSelection((prev) =>
      prev && prev.type === 'row' && prev.key === String(rowKey)
        ? null
        : { type: 'row', key: String(rowKey), label: label || `Row ${rowKey}` }
    );
  }, []);

  const selectCol = useCallback((colKey, label) => {
    setSelection((prev) =>
      prev && prev.type === 'col' && prev.key === String(colKey)
        ? null
        : { type: 'col', key: String(colKey), label: label || `Col ${colKey}` }
    );
  }, []);

  const selectCell = useCallback((rowKey, colKey, label) => {
    const key = `${rowKey}__${colKey}`;
    setSelection({ type: 'cell', key, label: label || `Cell` });
  }, []);

  const getActiveStyle = useCallback(() => {
    if (!selection) return {};
    const bucket = selection.type === 'row' ? 'rows' : selection.type === 'col' ? 'cols' : 'cells';
    return formats[bucket]?.[selection.key] || {};
  }, [formats, selection]);

  const applyFormat = useCallback(
    (patch) => {
      if (!selection) return;
      const bucket = selection.type === 'row' ? 'rows' : selection.type === 'col' ? 'cols' : 'cells';
      setFormats((prev) => {
        const nextBucket = { ...prev[bucket] };
        const existing = nextBucket[selection.key] || {};
        nextBucket[selection.key] = { ...existing, ...patch };
        const next = { ...prev, [bucket]: nextBucket };
        persistFormats(next);
        return next;
      });
    },
    [selection, persistFormats]
  );

  const toggleFormat = useCallback(
    (prop) => {
      if (!selection) return;
      const bucket = selection.type === 'row' ? 'rows' : selection.type === 'col' ? 'cols' : 'cells';
      setFormats((prev) => {
        const nextBucket = { ...prev[bucket] };
        const existing = nextBucket[selection.key] || {};
        nextBucket[selection.key] = { ...existing, [prop]: !existing[prop] };
        const next = { ...prev, [bucket]: nextBucket };
        persistFormats(next);
        return next;
      });
    },
    [selection, persistFormats]
  );

  const clearSelectionFormat = useCallback(() => {
    if (!selection) return;
    const bucket = selection.type === 'row' ? 'rows' : selection.type === 'col' ? 'cols' : 'cells';
    setFormats((prev) => {
      const nextBucket = { ...prev[bucket] };
      delete nextBucket[selection.key];
      const next = { ...prev, [bucket]: nextBucket };
      persistFormats(next);
      return next;
    });
  }, [selection, persistFormats]);

  const clearAllFormats = useCallback(() => {
    setFormats(EMPTY_FMT);
    setSelection(null);
    persistFormats(EMPTY_FMT);
  }, [persistFormats]);

  // Merge row -> col -> cell inline CSS styles
  const getStyle = useCallback(
    (rowKey, colKey) => {
      const r = rowKey != null ? formats.rows[String(rowKey)] || {} : {};
      const c = colKey != null ? formats.cols[String(colKey)] || {} : {};
      const cell = rowKey != null && colKey != null ? formats.cells[`${rowKey}__${colKey}`] || {} : {};
      const merged = { ...c, ...r, ...cell };
      const style = {};
      if (merged.bg) {
        style.backgroundColor = merged.bg;
      }
      if (merged.color) {
        style.color = merged.color;
      } else if (merged.bg) {
        // Auto-contrast dark text on bright pastel fills unless user picked a text color
        style.color = isLightHex(merged.bg) ? '#111827' : '#ffffff';
      }
      if (merged.bold) style.fontWeight = 800;
      if (merged.italic) style.fontStyle = 'italic';
      const dec = [];
      if (merged.underline) dec.push('underline');
      if (merged.strike) dec.push('line-through');
      if (dec.length) style.textDecoration = dec.join(' ');
      if (merged.align) style.textAlign = merged.align;
      return style;
    },
    [formats]
  );

  const isRowSelected = useCallback(
    (rowKey) => Boolean(selection && selection.type === 'row' && selection.key === String(rowKey)),
    [selection]
  );

  const isColSelected = useCallback(
    (colKey) => Boolean(selection && selection.type === 'col' && selection.key === String(colKey)),
    [selection]
  );

  return {
    selection,
    selectRow,
    selectCol,
    selectCell,
    activeStyle: getActiveStyle(),
    applyFormat,
    toggleFormat,
    clearSelectionFormat,
    clearAllFormats,
    getStyle,
    isRowSelected,
    isColSelected
  };
}

function isLightHex(hex) {
  const clean = String(hex || '').replace('#', '');
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 > 145;
}

export default function ExcelFormatToolbar({
  fmt,
  isDark = true
}) {
  const {
    selection,
    activeStyle,
    applyFormat,
    toggleFormat,
    clearSelectionFormat,
    clearAllFormats
  } = fmt;

  const hasSelection = Boolean(selection);
  const btnBase = `p-1.5 rounded-lg border transition disabled:opacity-35 disabled:cursor-not-allowed`;
  const btnIdle = isDark
    ? 'border-white/10 bg-white/[0.04] hover:bg-white/10 text-zinc-200'
    : 'border-zinc-200 bg-white hover:bg-zinc-100 text-zinc-700';
  const btnActive = 'border-indigo-500 bg-indigo-600 text-white';

  return (
    <div
      className={`px-4 py-2 border-b flex flex-wrap items-center gap-2 text-[11px] ${
        isDark ? 'bg-[#11131a] border-white/10 text-zinc-300' : 'bg-zinc-50 border-zinc-200 text-zinc-700'
      }`}
    >
      {/* Active Selection Badge */}
      <span
        className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border ${
          hasSelection
            ? 'bg-indigo-500/15 border-indigo-500/35 text-indigo-400'
            : isDark
            ? 'bg-white/[0.03] border-white/10 text-zinc-400'
            : 'bg-white border-zinc-200 text-zinc-500'
        }`}
      >
        {hasSelection ? `Selected: ${selection.label}` : 'Click a row # or column header to format'}
      </span>

      <div className={`w-px h-5 mx-0.5 ${isDark ? 'bg-white/10' : 'bg-zinc-300'}`} />

      {/* Bold / Italic / Underline / Strikethrough */}
      <div className="flex items-center gap-1">
        <button
          type="button"
          disabled={!hasSelection}
          onClick={() => toggleFormat('bold')}
          title="Bold"
          className={`${btnBase} ${activeStyle.bold ? btnActive : btnIdle}`}
        >
          <Bold className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          disabled={!hasSelection}
          onClick={() => toggleFormat('italic')}
          title="Italic"
          className={`${btnBase} ${activeStyle.italic ? btnActive : btnIdle}`}
        >
          <Italic className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          disabled={!hasSelection}
          onClick={() => toggleFormat('underline')}
          title="Underline"
          className={`${btnBase} ${activeStyle.underline ? btnActive : btnIdle}`}
        >
          <Underline className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          disabled={!hasSelection}
          onClick={() => toggleFormat('strike')}
          title="Strikethrough"
          className={`${btnBase} ${activeStyle.strike ? btnActive : btnIdle}`}
        >
          <Strikethrough className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className={`w-px h-5 mx-0.5 ${isDark ? 'bg-white/10' : 'bg-zinc-300'}`} />

      {/* Alignment */}
      <div className="flex items-center gap-1">
        {[
          { key: 'left', icon: AlignLeft, label: 'Align Left' },
          { key: 'center', icon: AlignCenter, label: 'Align Center' },
          { key: 'right', icon: AlignRight, label: 'Align Right' }
        ].map(({ key, icon: Icon, label }) => (
          <button
            key={key}
            type="button"
            disabled={!hasSelection}
            onClick={() => applyFormat({ align: key })}
            title={label}
            className={`${btnBase} ${activeStyle.align === key ? btnActive : btnIdle}`}
          >
            <Icon className="w-3.5 h-3.5" />
          </button>
        ))}
      </div>

      <div className={`w-px h-5 mx-0.5 ${isDark ? 'bg-white/10' : 'bg-zinc-300'}`} />

      {/* Fill Color Picker + Presets */}
      <div className="flex items-center gap-1.5">
        <label
          title="Choose Fill Color"
          className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border cursor-pointer ${
            !hasSelection ? 'opacity-35 pointer-events-none' : ''
          } ${btnIdle}`}
        >
          <PaintBucket className="w-3.5 h-3.5" />
          <input
            type="color"
            disabled={!hasSelection}
            value={activeStyle.bg || '#fef08a'}
            onChange={(e) => applyFormat({ bg: e.target.value })}
            className="w-4 h-4 p-0 border-0 bg-transparent cursor-pointer"
          />
        </label>
        <div className="hidden sm:flex items-center gap-1">
          {FILL_PRESETS.map((hex) => (
            <button
              key={hex}
              type="button"
              disabled={!hasSelection}
              onClick={() => applyFormat({ bg: hex })}
              title={`Fill ${hex}`}
              style={{ backgroundColor: hex }}
              className="w-4 h-4 rounded border border-black/20 hover:scale-110 transition disabled:opacity-30 disabled:cursor-not-allowed"
            />
          ))}
        </div>
      </div>

      <div className={`w-px h-5 mx-0.5 ${isDark ? 'bg-white/10' : 'bg-zinc-300'}`} />

      {/* Text Color Picker + Presets */}
      <div className="flex items-center gap-1.5">
        <label
          title="Choose Text Color"
          className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border cursor-pointer ${
            !hasSelection ? 'opacity-35 pointer-events-none' : ''
          } ${btnIdle}`}
        >
          <Type className="w-3.5 h-3.5" />
          <input
            type="color"
            disabled={!hasSelection}
            value={activeStyle.color || (isDark ? '#ffffff' : '#111827')}
            onChange={(e) => applyFormat({ color: e.target.value })}
            className="w-4 h-4 p-0 border-0 bg-transparent cursor-pointer"
          />
        </label>
        <div className="hidden md:flex items-center gap-1">
          {TEXT_PRESETS.map((hex) => (
            <button
              key={hex}
              type="button"
              disabled={!hasSelection}
              onClick={() => applyFormat({ color: hex })}
              title={`Text ${hex}`}
              style={{ backgroundColor: hex }}
              className="w-3.5 h-3.5 rounded-full border border-white/30 hover:scale-110 transition disabled:opacity-30 disabled:cursor-not-allowed"
            />
          ))}
        </div>
      </div>

      {/* Clear Controls */}
      <div className="flex items-center gap-1.5 ml-auto">
        <button
          type="button"
          disabled={!hasSelection}
          onClick={clearSelectionFormat}
          title="Clear formatting on selected row/column"
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border font-semibold ${btnBase} ${btnIdle}`}
        >
          <Eraser className="w-3.5 h-3.5" />
          <span>Clear</span>
        </button>
        <button
          type="button"
          onClick={clearAllFormats}
          title="Reset all colors and formatting in this sheet"
          className={`px-2 py-1 rounded-lg border text-[10px] font-semibold ${btnBase} ${btnIdle}`}
        >
          Reset All
        </button>
      </div>
    </div>
  );
}
