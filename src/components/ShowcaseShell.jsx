import React from 'react';
import { useTheme } from '../context/ThemeContext';

export default function ShowcaseShell({ children }) {
  const { fluentaTheme, themeTemplate } = useTheme();
  const isDark = fluentaTheme === 'dark';
  const isIosGlass = themeTemplate === 'ios-glass';
  const isNotes = themeTemplate === 'notes';
  const isPaper = themeTemplate === 'paper-planner';

  const outerBackground = isIosGlass
    ? 'bg-[#02040a] bg-[radial-gradient(circle_at_14%_18%,rgba(10,132,255,0.28),transparent_42%),radial-gradient(circle_at_84%_22%,rgba(100,210,255,0.18),transparent_40%),radial-gradient(circle_at_72%_88%,rgba(94,92,230,0.20),transparent_46%),radial-gradient(circle_at_28%_86%,rgba(48,209,88,0.12),transparent_40%)]'
    : isDark
    ? 'bg-[#070707] bg-[radial-gradient(ellipse_at_50%_0%,rgba(224,79,38,0.045),transparent_50%)]'
    : isNotes
    ? 'bg-[#d8cfc2] bg-[radial-gradient(circle_at_20%_20%,#e5ddd0_0%,transparent_55%),radial-gradient(circle_at_80%_85%,#c5b9a8_0%,transparent_55%)]'
    : isPaper
    ? 'bg-[#ded7c6] bg-[radial-gradient(circle_at_15%_15%,#e9e2d3_0%,transparent_55%),radial-gradient(circle_at_85%_85%,#d4cbb7_0%,transparent_55%)]'
    : 'bg-[#e6e4f8] bg-[radial-gradient(circle_at_10%_90%,#f2d9e8_0%,transparent_55%),radial-gradient(circle_at_90%_10%,#c7c1ed_0%,transparent_55%)]';

  return (
    <div
      className={`workspace-frame relative h-screen h-dvh w-full text-white flex flex-col items-center justify-center p-0 sm:p-3 lg:p-4 xl:p-5 select-none overflow-hidden transition-colors duration-500 ${outerBackground}`}
    >
      {/* Main Rounded Fluenta App Window (Fixed viewport height; right pane scrolls) */}
      <div
        className={`relative w-full max-w-[1520px] h-full rounded-none sm:rounded-[26px] overflow-hidden transition-all duration-300 border-0 sm:border ${
          isIosGlass
            ? 'bg-white/[0.035] border-white/[0.16] ring-1 ring-inset ring-white/[0.1] shadow-[0_32px_90px_-12px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.22)]'
            : isDark
            ? 'bg-[#0C0C0C] border-[#262626] ring-1 ring-inset ring-white/[0.04] shadow-[0_32px_90px_-15px_rgba(0,0,0,0.9)]'
            : isNotes
            ? 'bg-[#ebe4d8] border-[#c8bca9] shadow-[0_24px_60px_rgba(43,29,23,0.22)]'
            : isPaper
            ? 'bg-[#f4efe6] border-[#cfc5b1] shadow-[0_18px_45px_rgba(31,27,22,0.12)]'
            : 'bg-[#f5f6fb] border-white/90 shadow-[0_24px_70px_-12px_rgba(30,27,75,0.16)]'
        }`}
      >
        {children}
      </div>
    </div>
  );
}
