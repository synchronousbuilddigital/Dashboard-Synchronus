import React from 'react';
import { useTheme } from '../context/ThemeContext';

export default function ShowcaseShell({ children }) {
  const { fluentaTheme, themeTemplate } = useTheme();
  const isDark = fluentaTheme === 'dark';
  const isNotes = themeTemplate === 'notes';
  const isPaper = themeTemplate === 'paper-planner';

  const outerBackground = isDark
    ? 'bg-[#090712] bg-[radial-gradient(circle_at_15%_90%,rgba(63,19,54,0.65),transparent_50%),radial-gradient(circle_at_85%_10%,rgba(28,32,68,0.4),transparent_50%)]'
    : isNotes
    ? 'bg-[#d8cfc2] bg-[radial-gradient(circle_at_20%_20%,#e5ddd0_0%,transparent_55%),radial-gradient(circle_at_80%_85%,#c5b9a8_0%,transparent_55%)]'
    : isPaper
    ? 'bg-[#eae5dc]'
    : 'bg-[#e3e0f8] bg-[radial-gradient(circle_at_10%_90%,#f2d9e8_0%,transparent_55%),radial-gradient(circle_at_90%_10%,#c7c1ed_0%,transparent_55%)]';

  return (
    <div
      className={`relative h-screen w-full text-white flex flex-col items-center justify-center p-2 sm:p-4 lg:p-6 select-none overflow-hidden transition-colors duration-500 ${outerBackground}`}
    >
      {/* Main Rounded Fluenta App Window (Fixed viewport height; right pane scrolls) */}
      <div
        className={`relative w-full max-w-[1440px] h-full rounded-[32px] overflow-hidden shadow-2xl transition-all duration-300 border ${
          isDark
            ? 'bg-[#100e1b] border-white/10'
            : isNotes
            ? 'bg-[#ebe4d8] border-[#c8bca9] shadow-[0_24px_60px_rgba(43,29,23,0.22)]'
            : isPaper
            ? 'bg-[#f6f4ef] border-[#e4dfd5]'
            : 'bg-[#f4f5fa] border-white/80'
        }`}
      >
        {children}
      </div>
    </div>
  );
}
