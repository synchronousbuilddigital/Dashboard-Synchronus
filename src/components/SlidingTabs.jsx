import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';

/**
 * Shared-element sliding pill tab control.
 * One indicator physically glides & morphs width to the active tab (Linear / Arc style).
 */
export default function SlidingTabs({
  tabs = [],
  activeId,
  onChange,
  isDark = true,
  pillClassName = '',
  containerClassName = '',
  size = 'md'
}) {
  const containerRef = useRef(null);
  const btnRefs = useRef(new Map());
  const [indicator, setIndicator] = useState({ left: 0, width: 0, ready: false });

  const measure = () => {
    const container = containerRef.current;
    const btn = btnRefs.current.get(activeId);
    if (!container || !btn) return;
    setIndicator({
      left: btn.offsetLeft,
      width: btn.offsetWidth,
      ready: true
    });
  };

  useLayoutEffect(() => {
    measure();
  }, [activeId, tabs.length]);

  useEffect(() => {
    const onResize = () => measure();
    window.addEventListener('resize', onResize);
    const id = setTimeout(measure, 60);
    return () => {
      window.removeEventListener('resize', onResize);
      clearTimeout(id);
    };
  }, [activeId, tabs]);

  const padCls = size === 'sm' ? 'px-3 py-1 text-[11px]' : 'px-3.5 py-1.5 text-xs';

  return (
    <div
      ref={containerRef}
      className={`relative inline-flex items-center p-1 rounded-full border ${
        isDark ? 'bg-[#181924] border-white/10' : 'bg-white border-zinc-200'
      } ${containerClassName}`}
    >
      {/* Gliding shared-element pill */}
      <span
        aria-hidden="true"
        style={{
          transform: `translate3d(${indicator.left}px, 0, 0)`,
          width: `${indicator.width}px`,
          opacity: indicator.ready ? 1 : 0,
          transition:
            'transform 280ms cubic-bezier(0.22, 1, 0.36, 1), width 280ms cubic-bezier(0.22, 1, 0.36, 1), opacity 160ms ease'
        }}
        className={`absolute top-1 bottom-1 left-0 rounded-full shadow-sm pointer-events-none ${
          pillClassName || (isDark ? 'bg-indigo-600' : 'bg-zinc-900')
        }`}
      />

      {tabs.map((tab) => {
        const isActive = tab.id === activeId;
        const Icon = tab.icon;
        return (
          <button
            key={tab.id}
            ref={(el) => {
              if (el) btnRefs.current.set(tab.id, el);
              else btnRefs.current.delete(tab.id);
            }}
            type="button"
            onClick={() => onChange(tab.id)}
            className={`relative z-10 inline-flex items-center gap-1.5 rounded-full font-bold whitespace-nowrap transition-colors duration-200 ${padCls} ${
              isActive
                ? tab.activeTextClass || 'text-white'
                : isDark
                ? 'text-zinc-400 hover:text-zinc-200'
                : 'text-zinc-500 hover:text-zinc-800'
            }`}
          >
            {Icon && <Icon className="w-3.5 h-3.5 shrink-0" />}
            <span>{tab.label}</span>
            {tab.badge !== undefined && (
              <span className={`text-[10px] ${isActive ? 'opacity-85' : 'opacity-55'}`}>
                ({tab.badge})
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
