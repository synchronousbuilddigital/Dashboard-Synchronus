import React from 'react';
import { useTheme } from '../context/ThemeContext';

export default function ShowcaseShell({ children }) {
  const { fluentaTheme, themeTemplate } = useTheme();
  const isDark = fluentaTheme === 'dark';
  const isNotes = themeTemplate === 'notes';
  const isPaper = themeTemplate === 'paper-planner';

  const outerBackground = isDark
    ? 'bg-[#07060d] bg-[radial-gradient(ellipse_at_15%_15%,rgba(99,102,241,0.18),transparent_45%),radial-gradient(ellipse_at_85%_85%,rgba(168,85,247,0.16),transparent_45%),radial-gradient(circle_at_50%_0%,rgba(56,189,248,0.08),transparent_40%)]'
    : isNotes
    ? 'bg-[#d8cfc2] bg-[radial-gradient(circle_at_20%_20%,#e5ddd0_0%,transparent_55%),radial-gradient(circle_at_80%_85%,#c5b9a8_0%,transparent_55%)]'
    : isPaper
    ? 'bg-[#eae5dc]'
    : 'bg-[#e6e4f8] bg-[radial-gradient(circle_at_10%_90%,#f2d9e8_0%,transparent_55%),radial-gradient(circle_at_90%_10%,#c7c1ed_0%,transparent_55%)]';

  return (
    <div
      className={`relative h-screen w-full text-white flex flex-col items-center justify-center p-0 sm:p-4 lg:p-5 select-none overflow-hidden transition-colors duration-500 ${outerBackground}`}
    >
      {/* Main Rounded Fluenta App Window (Fixed viewport height; right pane scrolls) */}
      <div
        className={`relative w-full max-w-[1480px] h-full rounded-none sm:rounded-[28px] overflow-hidden transition-all duration-300 border-0 sm:border ${
          isDark
            ? 'bg-[#0e0d18]/95 border-white/[0.08] ring-1 ring-inset ring-white/[0.05] shadow-[0_32px_90px_-15px_rgba(0,0,0,0.75)]'
            : isNotes
            ? 'bg-[#ebe4d8] border-[#c8bca9] shadow-[0_24px_60px_rgba(43,29,23,0.22)]'
            : isPaper
            ? 'bg-[#f6f4ef] border-[#e4dfd5] shadow-[0_20px_50px_rgba(0,0,0,0.08)]'
            : 'bg-[#f5f6fb] border-white/90 shadow-[0_24px_70px_-12px_rgba(30,27,75,0.16)]'
        }`}
      >
        {children}
      </div>
    </div>
  );
}
