import React, { useState, useRef, useEffect } from 'react';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

export function getLocalIsoDate(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export default function DatePickerField({ value, onChange, placeholder = 'Select date' }) {
  const { themeMode, isDark } = useTheme();
  const isEmber = themeMode === 'ember';
  const darkSurface = isEmber || isDark;

  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  const todayIso = getLocalIsoDate();
  const activeIso = value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : todayIso;
  const [initY, initM] = activeIso.split('-').map(Number);

  const [viewYear, setViewYear] = useState(initY || new Date().getFullYear());
  const [viewMonth, setViewMonth] = useState((initM ? initM - 1 : new Date().getMonth()));

  useEffect(() => {
    if (value && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
      const [y, m] = value.split('-').map(Number);
      setViewYear(y);
      setViewMonth(m - 1);
    }
  }, [value, open]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    if (open) document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [open]);

  const firstDay = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const monthLabel = new Date(viewYear, viewMonth, 1).toLocaleString('en-US', {
    month: 'long',
    year: 'numeric'
  });

  const cells = [];
  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push(`${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`);
  }

  const handlePrev = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNext = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const displayDate = value
    ? (() => {
        const [y, m, d] = value.split('-');
        if (y && m && d) {
          return `${d}-${m}-${y}`;
        }
        return value;
      })()
    : placeholder;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className={`w-full p-3 rounded-2xl border outline-none font-semibold text-xs flex items-center justify-between transition-all ${
          darkSurface
            ? 'bg-zinc-900 border-zinc-800 text-white hover:border-white/20'
            : 'bg-zinc-50 border-zinc-200 text-zinc-900 hover:border-zinc-300'
        }`}
      >
        <span>{displayDate}</span>
        <Calendar className={`w-3.5 h-3.5 ${isEmber ? 'text-[#ff5722]' : 'text-indigo-400'}`} />
      </button>

      {open && (
        <div className={`absolute left-0 top-full mt-2 w-72 rounded-3xl border shadow-2xl p-4 z-[80] animate-in fade-in-50 zoom-in-95 ${
          isEmber
            ? 'bg-[#14151b] border-[#ff5722]/30 text-white'
            : darkSurface
              ? 'bg-[#1d1c2c] border-white/10 text-white'
              : 'bg-white border-zinc-200 text-zinc-900'
        }`}>
          {/* Header */}
          <div className="flex items-center justify-between mb-3">
            <button
              type="button"
              onClick={handlePrev}
              className={`w-7 h-7 rounded-full flex items-center justify-center border ${
                darkSurface ? 'border-white/10 hover:bg-white/10' : 'border-zinc-200 hover:bg-zinc-100'
              }`}
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="text-xs font-extrabold">{monthLabel}</span>
            <button
              type="button"
              onClick={handleNext}
              className={`w-7 h-7 rounded-full flex items-center justify-center border ${
                darkSurface ? 'border-white/10 hover:bg-white/10' : 'border-zinc-200 hover:bg-zinc-100'
              }`}
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Weekdays */}
          <div className="grid grid-cols-7 gap-1 text-center mb-1.5">
            {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((w) => (
              <span key={w} className="text-[10px] font-bold text-zinc-400 uppercase">
                {w}
              </span>
            ))}
          </div>

          {/* Days */}
          <div className="grid grid-cols-7 gap-1 text-center">
            {cells.map((iso, idx) => {
              if (!iso) return <div key={`e_${idx}`} className="h-8" />;
              const dayNum = Number(iso.split('-')[2]);
              const isSelected = iso === value;
              const isToday = iso === todayIso;

              return (
                <button
                  key={iso}
                  type="button"
                  onClick={() => {
                    onChange(iso);
                    setOpen(false);
                  }}
                  className={`h-8 w-8 mx-auto rounded-full text-xs font-bold flex items-center justify-center transition-all ${
                    isSelected
                      ? (isEmber ? 'bg-[#ff5722] text-white shadow-md' : 'bg-indigo-600 text-white shadow-md')
                      : isToday
                        ? (darkSurface ? 'ring-1 ring-white/40 text-white hover:bg-white/10' : 'ring-1 ring-zinc-900/30 hover:bg-zinc-100')
                        : (darkSurface ? 'text-zinc-300 hover:bg-white/10' : 'text-zinc-700 hover:bg-zinc-100')
                  }`}
                >
                  {dayNum}
                </button>
              );
            })}
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between pt-3 mt-3 border-t border-zinc-100 dark:border-white/5">
            <button
              type="button"
              onClick={() => {
                onChange(todayIso);
                setOpen(false);
              }}
              className={`text-[11px] font-bold ${isEmber ? 'text-[#ff5722]' : 'text-indigo-400'} hover:underline`}
            >
              Today ({todayIso})
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-[11px] font-bold text-zinc-400 hover:text-zinc-200"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
