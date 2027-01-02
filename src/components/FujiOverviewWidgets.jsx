import React, { useEffect, useMemo, useState } from 'react';
import { Flame, CheckCircle2 } from 'lucide-react';
import AnimatedNumber from './AnimatedNumber';

function getTimePalette() {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) {
    return {
      greeting: 'Good morning',
      skyFrom: '#2d2458',
      skyMid: '#7c4d7e',
      skyTo: '#f4a28c',
      orb: '#ffe7b3',
      orbGlow: 'rgba(255, 224, 150, 0.45)',
      mountainFar: '#46386e',
      mountainNear: '#271e46',
      waterTop: '#4e3b6d',
      waterBottom: '#1c1836',
      snow: '#fff1eb'
    };
  }
  if (hour >= 12 && hour < 18) {
    return {
      greeting: 'Good afternoon',
      skyFrom: '#1b2652',
      skyMid: '#3c4c8f',
      skyTo: '#c4839f',
      orb: '#fff4d4',
      orbGlow: 'rgba(255, 240, 195, 0.4)',
      mountainFar: '#2c396e',
      mountainNear: '#192146',
      waterTop: '#2c3a72',
      waterBottom: '#141936',
      snow: '#f8fafc'
    };
  }
  return {
    greeting: 'Good evening',
    skyFrom: '#0c1028',
    skyMid: '#1c2452',
    skyTo: '#3a3470',
    orb: '#f5f2ff',
    orbGlow: 'rgba(216, 206, 255, 0.42)',
    mountainFar: '#1f2654',
    mountainNear: '#111532',
    waterTop: '#1b224c',
    waterBottom: '#0d1026',
    snow: '#eef0ff'
  };
}

const STARS = [
  { x: 10, y: 18, r: 1.2, d: '0s' },
  { x: 22, y: 12, r: 1.6, d: '0.7s' },
  { x: 35, y: 24, r: 1.1, d: '1.4s' },
  { x: 48, y: 14, r: 1.4, d: '2.1s' },
  { x: 60, y: 20, r: 1.0, d: '0.4s' },
  { x: 74, y: 11, r: 1.7, d: '1.1s' },
  { x: 86, y: 22, r: 1.2, d: '1.9s' },
  { x: 92, y: 14, r: 1.0, d: '2.5s' },
  { x: 16, y: 34, r: 0.9, d: '1.6s' },
  { x: 67, y: 32, r: 1.1, d: '0.9s' }
];

const PETALS = [
  { left: '12%', delay: '0s', dur: '10s' },
  { left: '28%', delay: '2.4s', dur: '9s' },
  { left: '46%', delay: '4.1s', dur: '11s' },
  { left: '66%', delay: '1.2s', dur: '9.5s' },
  { left: '81%', delay: '3.2s', dur: '10.5s' }
];

/**
 * Atmospheric living Mount Fuji / Sakura hero banner for the `fuji-night` theme.
 */
export function FujiHeroBanner({ userName = 'Team', dateLabel = '', rightSlot = null }) {
  const [hourTick, setHourTick] = useState(() => new Date().getHours());
  useEffect(() => {
    const id = setInterval(() => {
      const h = new Date().getHours();
      setHourTick((prev) => (prev === h ? prev : h));
    }, 60000);
    return () => clearInterval(id);
  }, []);
  const pal = useMemo(() => getTimePalette(), [hourTick]);
  const firstName = String(userName || 'Team').split(' ')[0];

  return (
    <div
      className="relative rounded-3xl border border-violet-200/15 overflow-hidden shadow-2xl min-h-[140px] sm:min-h-[164px] flex flex-col justify-between p-5 sm:p-7"
      style={{
        background: `linear-gradient(180deg, ${pal.skyFrom} 0%, ${pal.skyMid} 58%, ${pal.skyTo} 100%)`
      }}
    >
      {/* Crisp round twinkling stars (CSS dots so they never stretch on wide screens) */}
      <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
        {STARS.map((s, i) => (
          <span
            key={i}
            className="fuji-star absolute rounded-full bg-white"
            style={{
              left: `${s.x}%`,
              top: `${(s.y / 60) * 100}%`,
              width: `${Math.round(s.r * 2.2)}px`,
              height: `${Math.round(s.r * 2.2)}px`,
              animationDelay: s.d
            }}
          />
        ))}
      </div>

      {/* Glowing moon / sun */}
      <div
        aria-hidden="true"
        className="absolute right-8 sm:right-16 top-6 w-11 h-11 sm:w-14 sm:h-14 rounded-full pointer-events-none"
        style={{
          background: pal.orb,
          boxShadow: `0 0 36px 12px ${pal.orbGlow}, 0 0 90px 24px ${pal.orbGlow}`
        }}
      />

      {/* Mount Fuji silhouette + lake reflection */}
      <svg
        className="absolute inset-x-0 bottom-0 w-full h-[78%] pointer-events-none"
        viewBox="0 0 1200 220"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        {/* Distant hills */}
        <path
          d="M0,165 Q210,120 420,152 Q580,105 760,148 Q980,118 1200,158 L1200,220 L0,220 Z"
          fill={pal.mountainFar}
          opacity="0.72"
        />
        {/* Mt Fuji cone */}
        <path
          d="M415,175 Q520,115 582,42 Q600,32 618,42 Q680,115 785,175 Z"
          fill={pal.mountainNear}
        />
        {/* Snow cap */}
        <path
          d="M582,42 Q600,32 618,42 Q635,64 648,79 Q632,74 620,86 Q609,73 599,88 Q587,74 576,84 Q564,74 553,79 Q568,62 582,42 Z"
          fill={pal.snow}
          opacity="0.92"
        />
        {/* Foreground lake */}
        <rect x="0" y="170" width="1200" height="50" fill={pal.waterTop} opacity="0.65" />
        <rect x="0" y="192" width="1200" height="28" fill={pal.waterBottom} opacity="0.82" />
        {/* Tiny torii gate silhouette */}
        <g transform="translate(592,150)" fill="#18122b" opacity="0.88">
          <rect x="0" y="4" width="22" height="2.6" rx="1" />
          <rect x="3" y="8" width="16" height="1.8" rx="0.5" />
          <rect x="4" y="6" width="2.4" height="16" />
          <rect x="15.6" y="6" width="2.4" height="16" />
        </g>
        {/* Warm lantern glow dots on shoreline */}
        <circle cx="482" cy="168" r="2.6" fill="#fbbf24" opacity="0.85" />
        <circle cx="494" cy="169" r="2" fill="#fcd34d" opacity="0.7" />
        <circle cx="718" cy="168" r="2.4" fill="#fbbf24" opacity="0.8" />
        <circle cx="732" cy="169" r="2" fill="#fda4af" opacity="0.75" />
      </svg>

      {/* Subtle drifting sakura petals */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
        {PETALS.map((p, i) => (
          <span
            key={i}
            className="fuji-petal absolute top-0 w-2 h-1.5 rounded-full bg-pink-200/80"
            style={{
              left: p.left,
              animationDelay: p.delay,
              animationDuration: p.dur
            }}
          />
        ))}
      </div>

      {/* Foreground Greeting */}
      <div className="relative z-10 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white drop-shadow-sm">
            {pal.greeting}, {firstName}
          </h1>
          <p className="text-xs text-violet-100/80 mt-1 font-medium">
            {dateLabel}
          </p>
        </div>
        {rightSlot && <div className="relative z-10 flex items-center gap-2 flex-wrap">{rightSlot}</div>}
      </div>
    </div>
  );
}

function parseDateToIsoKey(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const s = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const dmy = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (dmy) {
    return `${dmy[3]}-${String(dmy[2]).padStart(2, '0')}-${String(dmy[1]).padStart(2, '0')}`;
  }
  const dt = new Date(s);
  if (Number.isNaN(dt.getTime())) return null;
  return dt.toISOString().slice(0, 10);
}

/**
 * Glowing warm amber/gold consistency heatmap built from live completed tasks & posted content.
 */
export function ConsistencyHeatmapCard({ tasks = [], posts = [], isDark = true }) {
  const [hovered, setHovered] = useState(null);
  const weeks = 20;

  const { grid, totalEvents, activeDays } = useMemo(() => {
    const counts = new Map();
    const bump = (raw) => {
      const key = parseDateToIsoKey(raw);
      if (!key) return;
      counts.set(key, (counts.get(key) || 0) + 1);
    };

    tasks.forEach((t) => {
      if (t.column === 'COMPLETED' || t.column === 'COMPLETE') {
        bump(t.endDate || t.scheduledDate || t.startDate);
      }
    });
    posts.forEach((p) => {
      if (String(p.status || '').toUpperCase() === 'POSTED') {
        bump(p.date);
      }
    });

    const today = new Date();
    today.setHours(12, 0, 0, 0);
    const totalCells = weeks * 7;
    const start = new Date(today);
    start.setDate(today.getDate() - (totalCells - 1));

    const cols = [];
    let total = 0;
    let days = 0;
    for (let w = 0; w < weeks; w += 1) {
      const col = [];
      for (let d = 0; d < 7; d += 1) {
        const cur = new Date(start);
        cur.setDate(start.getDate() + w * 7 + d);
        const key = cur.toISOString().slice(0, 10);
        const cnt = counts.get(key) || 0;
        total += cnt;
        if (cnt > 0) days += 1;
        col.push({
          key,
          label: cur.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
          count: cnt
        });
      }
      cols.push(col);
    }
    return { grid: cols, totalEvents: total, activeDays: days };
  }, [tasks, posts]);

  const cellColor = (cnt) => {
    if (cnt === 0) return isDark ? 'bg-white/[0.06]' : 'bg-zinc-200/70';
    if (cnt === 1) return 'bg-amber-500/40';
    if (cnt === 2) return 'bg-amber-400/70';
    if (cnt <= 4) return 'bg-amber-300 shadow-[0_0_8px_rgba(252,211,77,0.45)]';
    return 'bg-yellow-200 shadow-[0_0_12px_rgba(254,240,138,0.65)]';
  };

  return (
    <div className={`spotlight-card rounded-3xl border p-5 sm:p-6 shadow-xl flex flex-col justify-between gap-4 ${
      isDark ? 'bg-[#181924] border-white/[0.07]' : 'bg-white border-black/[0.06]'
    }`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-extrabold flex items-center gap-2">
            <Flame className="w-4 h-4 text-amber-400" />
            <span>Delivery Consistency</span>
          </h3>
          <p className="text-[11px] text-zinc-400 mt-0.5">
            Last {weeks} weeks · completed tasks &amp; published posts
          </p>
        </div>
        <div className="text-right">
          <div className="text-xs font-extrabold text-amber-400 tabular-nums">
            <AnimatedNumber value={totalEvents} /> delivered
          </div>
          <div className="text-[10px] text-zinc-400 tabular-nums">
            {hovered ? `${hovered.label}: ${hovered.count}` : `${activeDays} active days`}
          </div>
        </div>
      </div>

      <div className="overflow-x-auto no-scrollbar pb-1">
        <div className="flex gap-1.5 w-fit">
          {grid.map((col, wi) => (
            <div key={wi} className="flex flex-col gap-1.5">
              {col.map((cell) => (
                <button
                  key={cell.key}
                  type="button"
                  onMouseEnter={() => setHovered(cell)}
                  onMouseLeave={() => setHovered(null)}
                  title={`${cell.label}: ${cell.count} completed`}
                  className={`w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-[4px] transition-transform hover:scale-125 ${cellColor(cell.count)}`}
                />
              ))}
            </div>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-end gap-1.5 text-[10px] text-zinc-400">
        <span>Less</span>
        <span className={`w-2.5 h-2.5 rounded-[3px] ${isDark ? 'bg-white/[0.06]' : 'bg-zinc-200/70'}`} />
        <span className="w-2.5 h-2.5 rounded-[3px] bg-amber-500/40" />
        <span className="w-2.5 h-2.5 rounded-[3px] bg-amber-400/70" />
        <span className="w-2.5 h-2.5 rounded-[3px] bg-amber-300" />
        <span className="w-2.5 h-2.5 rounded-[3px] bg-yellow-200" />
        <span>More</span>
      </div>
    </div>
  );
}

/**
 * Animated frosted glass vessel fill card (adapted from the video's water glass widget)
 * tracking real task & post completion target progress.
 */
export function DailyTargetFillCard({ tasks = [], posts = [], isDark = true }) {
  const completedTasks = tasks.filter((t) => t.column === 'COMPLETED' || t.column === 'COMPLETE').length;
  const totalTasks = tasks.length;
  const postedCount = posts.filter((p) => String(p.status || '').toUpperCase() === 'POSTED').length;
  const totalPosts = posts.length;

  const doneTotal = completedTasks + postedCount;
  const goalTotal = Math.max(1, totalTasks + totalPosts);
  const pct = Math.min(100, Math.round((doneTotal / goalTotal) * 100));

  return (
    <div className={`spotlight-card rounded-3xl border p-5 sm:p-6 shadow-xl flex flex-col justify-between gap-4 ${
      isDark ? 'bg-[#181924] border-white/[0.07]' : 'bg-white border-black/[0.06]'
    }`}>
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-extrabold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-sky-400" />
            <span>Target Fill</span>
          </h3>
          <p className="text-[11px] text-zinc-400 mt-0.5">
            {doneTotal} of {totalTasks + totalPosts} completed
          </p>
        </div>
        <span className="text-lg font-black text-sky-400 tabular-nums">
          <AnimatedNumber value={pct} suffix="%" />
        </span>
      </div>

      {/* Frosted glass vessel */}
      <div className="flex items-center justify-center py-1">
        <div
          className={`relative w-32 h-36 rounded-b-[26px] rounded-t-xl border-2 overflow-hidden ${
            isDark
              ? 'border-white/20 bg-white/[0.03] shadow-[inset_0_0_24px_rgba(255,255,255,0.04)]'
              : 'border-sky-200 bg-sky-50/40'
          }`}
        >
          {/* Liquid fill */}
          <div
            className="absolute inset-x-0 bottom-0 transition-all duration-700 ease-out"
            style={{ height: `${Math.max(pct, 6)}%` }}
          >
            {/* Wave cap */}
            <svg
              className="fuji-wave-track absolute -top-3 left-0 w-[200%] h-4"
              viewBox="0 0 240 20"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path
                d="M0,10 Q30,2 60,10 T120,10 T180,10 T240,10 L240,20 L0,20 Z"
                fill="rgba(56, 189, 248, 0.72)"
              />
            </svg>
            <div className="w-full h-full bg-gradient-to-t from-indigo-600/80 via-sky-500/75 to-sky-400/70" />
          </div>

          {/* Glass specular highlight */}
          <div className="absolute left-2.5 top-3 bottom-4 w-2 rounded-full bg-white/15 blur-[1px] pointer-events-none" />

          {/* Center percentage */}
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
            <span className="text-2xl font-black text-white drop-shadow tabular-nums">
              {pct}%
            </span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 text-center text-[10px]">
        <div className={`rounded-xl py-1.5 border ${isDark ? 'bg-white/[0.03] border-white/[0.07]' : 'bg-zinc-50 border-zinc-200'}`}>
          <div className="font-extrabold text-xs tabular-nums">{completedTasks}/{totalTasks}</div>
          <div className="text-zinc-400">Tasks Done</div>
        </div>
        <div className={`rounded-xl py-1.5 border ${isDark ? 'bg-white/[0.03] border-white/[0.07]' : 'bg-zinc-50 border-zinc-200'}`}>
          <div className="font-extrabold text-xs tabular-nums">{postedCount}/{totalPosts}</div>
          <div className="text-zinc-400">Posts Live</div>
        </div>
      </div>
    </div>
  );
}
