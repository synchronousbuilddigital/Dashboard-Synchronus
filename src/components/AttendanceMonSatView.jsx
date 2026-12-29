import React, { useState, useMemo } from 'react';
import {
  Check,
  Coffee,
  X,
  ChevronLeft,
  ChevronRight,
  Calendar as CalendarIcon,
  Table2,
  Users,
  CheckCheck,
  LogIn,
  LogOut,
  FileSpreadsheet,
  Download
} from 'lucide-react';
import { getLocalIsoDate } from './DatePickerField';
import ExcelFormatToolbar, { useExcelFormatting } from './ExcelFormatToolbar';
import GoogleSheetSyncButton from './GoogleSheetSyncButton';

function getIstHour() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    hour12: false
  }).formatToParts(new Date());
  const h = parts.find((p) => p.type === 'hour')?.value || '0';
  return Number(h === '24' ? 0 : h);
}

function getMondayOfWeek(dateIso) {
  const d = new Date(`${dateIso}T12:00:00`);
  const day = d.getDay(); // 0=Sun, 1=Mon...6=Sat
  const diff = day === 0 ? -6 : 1 - day; // If Sunday, show the Mon-Sat week just completed
  d.setDate(d.getDate() + diff);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const dt = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${dt}`;
}

function addDaysIso(dateIso, days) {
  const d = new Date(`${dateIso}T12:00:00`);
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const dt = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${dt}`;
}

export default function AttendanceMonSatView({
  attendance = [],
  attendanceLogs = [],
  timeOffList = [],
  isDark = true,
  searchQuery = '',
  canManageAttendance = false,
  currentUserName = '',
  onMarkDailyAttendance
}) {
  const todayIso = getLocalIsoDate();
  const istHour = getIstHour();
  const isBeforePunchInOpen = istHour < 8;
  const todayObj = new Date(`${todayIso}T12:00:00`);
  const isTodaySunday = todayObj.getDay() === 0;

  const [weekMonday, setWeekMonday] = useState(() => getMondayOfWeek(todayIso));
  const [selectedDate, setSelectedDate] = useState(() =>
    isTodaySunday ? addDaysIso(getMondayOfWeek(todayIso), 5) : todayIso
  );
  const [viewMode, setViewMode] = useState('daily'); // 'daily' | 'weekly' | 'excel'
  const [excelMonth, setExcelMonth] = useState(() => todayObj.getMonth()); // 0..11

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  // Build Monday..Saturday (6 working days)
  const weekDays = useMemo(() => {
    const names = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    return names.map((short, idx) => {
      const iso = addDaysIso(weekMonday, idx);
      const d = new Date(`${iso}T12:00:00`);
      return {
        short,
        label: d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }),
        dayNum: d.getDate(),
        monthShort: d.toLocaleDateString('en-US', { month: 'short' }),
        year: d.getFullYear(),
        iso
      };
    });
  }, [weekMonday]);

  const logLookup = useMemo(() => {
    const map = new Map();
    attendanceLogs.forEach((l) => {
      map.set(`${String(l.name).toLowerCase()}__${l.date}`, l);
    });
    return map;
  }, [attendanceLogs]);

  const isOnApprovedLeave = (memberName, dateIso) => {
    const target = String(memberName || '').trim().toLowerCase();
    if (!target || !dateIso) return false;
    return timeOffList.some(
      (t) =>
        String(t.status || '').toUpperCase() === 'APPROVED' &&
        String(t.user || '').trim().toLowerCase() === target &&
        t.from <= dateIso &&
        dateIso <= t.to
    );
  };

  const getStatusFor = (row, dateIso) => {
    const logged = logLookup.get(`${String(row.name).toLowerCase()}__${dateIso}`);
    if (logged) return { status: logged.status, checkIn: logged.checkIn || '-', checkOut: logged.checkOut || '-' };
    if (isOnApprovedLeave(row.name, dateIso)) return { status: 'ON LEAVE', checkIn: '-', checkOut: '-' };
    if (dateIso === todayIso) return { status: row.status, checkIn: row.checkIn || '-', checkOut: row.checkOut || '-' };
    return { status: 'ABSENT', checkIn: '-', checkOut: '-' };
  };

  const q = searchQuery.toLowerCase().trim();
  const filteredRoster = useMemo(() => {
    const me = String(currentUserName || '').trim().toLowerCase();
    return attendance.filter((r) => {
      if (!canManageAttendance && me && String(r.name || '').trim().toLowerCase() !== me) {
        return false;
      }
      return !q || r.name.toLowerCase().includes(q) || r.department.toLowerCase().includes(q);
    });
  }, [attendance, q, canManageAttendance, currentUserName]);

  const dailyRoster = useMemo(() => {
    return filteredRoster.map((row) => {
      const rec = getStatusFor(row, selectedDate);
      return { ...row, dayStatus: rec.status, dayCheckIn: rec.checkIn, dayCheckOut: rec.checkOut };
    });
  }, [filteredRoster, selectedDate, logLookup, todayIso, timeOffList]);

  const presentCount = dailyRoster.filter((r) => r.dayStatus === 'PRESENT').length;
  const leaveCount = dailyRoster.filter((r) => r.dayStatus === 'ON LEAVE').length;
  const absentCount = dailyRoster.filter((r) => r.dayStatus === 'ABSENT').length;

  const handleMarkAllPresent = () => {
    if (!onMarkDailyAttendance) return;
    dailyRoster.forEach((row) => {
      onMarkDailyAttendance({
        attendanceId: row.id,
        name: row.name,
        department: row.department,
        date: selectedDate,
        status: 'PRESENT'
      });
    });
  };

  const cycleStatus = (row, dateIso) => {
    if (!onMarkDailyAttendance) return;
    if (!canManageAttendance && (dateIso !== todayIso || isOnApprovedLeave(row.name, dateIso) || getStatusFor(row, dateIso).status === 'ON LEAVE')) return;
    const cur = getStatusFor(row, dateIso).status;
    const next = cur === 'ABSENT' ? 'PRESENT' : cur === 'PRESENT' ? 'ON LEAVE' : 'ABSENT';
    onMarkDailyAttendance({
      attendanceId: row.id,
      name: row.name,
      department: row.department,
      date: dateIso,
      status: next
    });
  };

  const selectedYear = Number(selectedDate.slice(0, 4)) || todayObj.getFullYear();
  const excelFmt = useExcelFormatting(`attendance_${selectedYear}_${excelMonth}`);

  // Build every day in the selected month/year for Excel View
  const monthDays = useMemo(() => {
    const daysInMonth = new Date(selectedYear, excelMonth + 1, 0).getDate();
    const list = [];
    for (let day = 1; day <= daysInMonth; day += 1) {
      const d = new Date(selectedYear, excelMonth, day, 12, 0, 0);
      const dow = d.getDay();
      const iso = `${selectedYear}-${String(excelMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      list.push({
        day,
        iso,
        shortDow: ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'][dow],
        isSunday: dow === 0
      });
    }
    return list;
  }, [selectedYear, excelMonth]);

  const exportMonthlyCsv = () => {
    const workingDays = monthDays.filter((d) => !d.isSunday);
    const header = [
      '#',
      'Employee',
      'Department',
      ...monthDays.map((d) => `${d.day}-${d.shortDow}`),
      'Present',
      'Leave',
      'Absent',
      'Attendance %'
    ];
    const rows = filteredRoster.map((row, idx) => {
      let p = 0;
      let l = 0;
      let a = 0;
      const cells = monthDays.map((d) => {
        if (d.isSunday) return 'OFF';
        const st = getStatusFor(row, d.iso).status;
        if (st === 'PRESENT') { p += 1; return 'P'; }
        if (st === 'ON LEAVE') { l += 1; return 'L'; }
        a += 1;
        return 'A';
      });
      const pct = workingDays.length > 0 ? Math.round((p / workingDays.length) * 100) : 0;
      return [idx + 1, row.name, row.department, ...cells, p, l, a, `${pct}%`];
    });
    const escapeCsv = (val) => `"${String(val).replace(/"/g, '""')}"`;
    const csv = [header, ...rows].map((r) => r.map(escapeCsv).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Attendance_${monthNames[excelMonth]}_${selectedYear}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };
  const availableYears = useMemo(() => {
    const base = todayObj.getFullYear();
    return [base - 1, base, base + 1, base + 2];
  }, []);

  const handleYearChange = (nextYear) => {
    const rest = selectedDate.slice(4); // -MM-DD
    const targetIso = `${nextYear}${rest}`;
    const d = new Date(`${targetIso}T12:00:00`);
    const mon = getMondayOfWeek(targetIso);
    setWeekMonday(mon);
    setSelectedDate(d.getDay() === 0 ? addDaysIso(mon, 5) : targetIso);
  };

  const cardSurface = isDark ? 'bg-[#181924] border-white/5' : 'bg-white border-black/5';
  const pillSurface = isDark ? 'bg-[#13141c] border-white/10' : 'bg-white border-zinc-200';
  const activePill = isDark ? 'bg-white text-zinc-950 font-bold' : 'bg-[#19181d] text-white font-bold';

  return (
    <div className="space-y-6 animate-in fade-in-50 duration-300">
      {/* Header + View Switcher + Week Navigator */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">Attendance HQ (Mon–Sat)</h1>
          <p className="text-xs text-zinc-400 mt-1">
            Daily attendance taken Monday through Saturday • Sundays are off
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedYear}
            onChange={(e) => handleYearChange(Number(e.target.value))}
            aria-label="Select Year"
            className={`px-3 py-1.5 rounded-full text-xs font-bold border outline-none cursor-pointer ${
              isDark ? 'bg-[#13141c] border-white/10 text-white' : 'bg-white border-zinc-200 text-zinc-900'
            }`}
          >
            {availableYears.map((yr) => (
              <option key={yr} value={yr}>{yr}</option>
            ))}
          </select>

          <div className={`flex items-center p-1 rounded-full border ${pillSurface}`}>
            <button
              type="button"
              onClick={() => setViewMode('daily')}
              className={`px-3 py-1.5 rounded-full text-xs flex items-center gap-1.5 transition-all ${
                viewMode === 'daily' ? activePill : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Daily Roster</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('weekly')}
              className={`px-3 py-1.5 rounded-full text-xs flex items-center gap-1.5 transition-all ${
                viewMode === 'weekly' ? activePill : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Table2 className="w-3.5 h-3.5" />
              <span>Mon–Sat Sheet</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('excel')}
              className={`px-3 py-1.5 rounded-full text-xs flex items-center gap-1.5 transition-all ${
                viewMode === 'excel' ? activePill : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Excel View</span>
            </button>
          </div>

          <div className={`flex items-center gap-1 p-1 rounded-full border ${pillSurface}`}>
            <button
              type="button"
              onClick={() => {
                const prevMon = addDaysIso(weekMonday, -7);
                setWeekMonday(prevMon);
                setSelectedDate(prevMon);
              }}
              className="p-1.5 rounded-full hover:bg-white/10 text-zinc-400 hover:text-white"
              title="Previous Week"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                const thisMon = getMondayOfWeek(todayIso);
                setWeekMonday(thisMon);
                setSelectedDate(isTodaySunday ? addDaysIso(thisMon, 5) : todayIso);
              }}
              className="px-3 py-1 rounded-full text-xs font-bold hover:bg-white/10"
            >
              This Week
            </button>
            <button
              type="button"
              onClick={() => {
                const nextMon = addDaysIso(weekMonday, 7);
                setWeekMonday(nextMon);
                setSelectedDate(nextMon);
              }}
              className="p-1.5 rounded-full hover:bg-white/10 text-zinc-400 hover:text-white"
              title="Next Week"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Sunday Off Notice if today is Sunday */}
      {isTodaySunday && (
        <div className="px-4 py-3 rounded-2xl border border-amber-500/25 bg-amber-500/10 text-amber-400 text-xs font-bold flex items-center gap-2">
          <CalendarIcon className="w-4 h-4 shrink-0" />
          <span>Today is Sunday (Non-working day). Showing Monday–Saturday attendance schedule.</span>
        </div>
      )}

      {/* Monday–Saturday 6-Day Selector Strip */}
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
        {weekDays.map((wd) => {
          const isSelected = selectedDate === wd.iso;
          const isToday = wd.iso === todayIso;
          const dayPresent = filteredRoster.filter((r) => getStatusFor(r, wd.iso).status === 'PRESENT').length;
          return (
            <button
              key={wd.iso}
              type="button"
              onClick={() => setSelectedDate(wd.iso)}
              className={`p-3 rounded-2xl border text-left transition-all ${
                isSelected
                  ? 'bg-indigo-600 border-indigo-500 text-white shadow-lg'
                  : isDark
                  ? 'bg-[#181924] border-white/10 hover:border-indigo-400/40 text-zinc-200'
                  : 'bg-white border-zinc-200 hover:border-indigo-400 text-zinc-900'
              }`}
            >
              <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider">
                <span>{wd.short}</span>
                {isToday && (
                  <span className={`px-1.5 py-0.5 rounded-full text-[9px] ${
                    isSelected ? 'bg-white/20 text-white' : 'bg-emerald-500/15 text-emerald-400'
                  }`}>
                    Today
                  </span>
                )}
              </div>
              <div className="text-base font-black mt-0.5">
                {wd.dayNum} <span className="text-xs font-semibold opacity-75">{wd.monthShort} {wd.year}</span>
              </div>
              <div className={`text-[10px] mt-1 font-mono ${isSelected ? 'text-indigo-100' : 'text-zinc-400'}`}>
                {dayPresent}/{filteredRoster.length} present
              </div>
            </button>
          );
        })}
      </div>

      {/* KPI Cards for Selected Date (Admin / Higher Authority Only) */}
      {canManageAttendance && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className={`p-5 rounded-3xl border shadow-md ${cardSurface}`}>
            <span className="text-[10px] font-bold text-zinc-400 uppercase block">Total Team</span>
            <span className="text-3xl font-black">{dailyRoster.length}</span>
          </div>
          <div className={`p-5 rounded-3xl border shadow-md ${cardSurface}`}>
            <span className="text-[10px] font-bold text-zinc-400 uppercase block">Present ({selectedDate})</span>
            <span className="text-3xl font-black text-emerald-500">{presentCount}</span>
          </div>
          <div className={`p-5 rounded-3xl border shadow-md ${cardSurface}`}>
            <span className="text-[10px] font-bold text-zinc-400 uppercase block">On Leave</span>
            <span className="text-3xl font-black text-blue-500">{leaveCount}</span>
          </div>
          <div className={`p-5 rounded-3xl border shadow-md ${cardSurface}`}>
            <span className="text-[10px] font-bold text-zinc-400 uppercase block">Absent</span>
            <span className="text-3xl font-black text-rose-500">{absentCount}</span>
          </div>
        </div>
      )}

      {/* Quick Punch In / Punch Out Card for Current User (Today) */}
      {selectedDate === todayIso && (() => {
        const me = String(currentUserName || '').trim().toLowerCase();
        const myRow = dailyRoster.find((r) => String(r.name || '').trim().toLowerCase() === me);
        if (!myRow) return null;
        const leaveLocked = isOnApprovedLeave(myRow.name, todayIso) || myRow.dayStatus === 'ON LEAVE';
        const isPunchedIn = myRow.dayStatus === 'PRESENT' && myRow.dayCheckIn && myRow.dayCheckIn !== '-';
        const isPunchedOut = myRow.dayCheckOut && myRow.dayCheckOut !== '-';
        return (
          <div className={`p-5 rounded-3xl border shadow-lg flex flex-wrap items-center justify-between gap-4 ${cardSurface}`}>
            <div className="space-y-1">
              <div className="text-xs font-extrabold uppercase tracking-wider text-indigo-400">
                Today&apos;s Shift • {todayIso}
              </div>
              <div className="text-sm font-bold">
                {myRow.name} —{' '}
                <span className="font-mono text-xs text-zinc-400">
                  Punch In: <strong className="text-emerald-400">{myRow.dayCheckIn}</strong> • Punch Out:{' '}
                  <strong className="text-amber-400">{myRow.dayCheckOut}</strong>
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {leaveLocked && !canManageAttendance ? (
                <span className="px-3.5 py-2 rounded-full text-xs font-bold bg-blue-500/15 text-blue-400 border border-blue-500/25">
                  On Approved Leave (Locked)
                </span>
              ) : !isPunchedIn ? (
                !canManageAttendance && isBeforePunchInOpen ? (
                  <span className="px-3.5 py-2 rounded-full text-xs font-bold bg-zinc-500/15 text-zinc-400 border border-white/10">
                    Punch In opens at 8:00 AM
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => onMarkDailyAttendance({ attendanceId: myRow.id, name: myRow.name, department: myRow.department, date: todayIso, status: 'PRESENT', action: 'PUNCH_IN' })}
                    className="px-4 py-2 rounded-full text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-md flex items-center gap-1.5"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>Punch In</span>
                  </button>
                )
              ) : !isPunchedOut ? (
                <button
                  type="button"
                  onClick={() => onMarkDailyAttendance({ attendanceId: myRow.id, name: myRow.name, department: myRow.department, date: todayIso, status: 'PRESENT', action: 'PUNCH_OUT' })}
                  className="px-4 py-2 rounded-full text-xs font-bold bg-amber-500 hover:bg-amber-600 text-white shadow-md flex items-center gap-1.5"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Punch Out</span>
                </button>
              ) : (
                <span className="px-3.5 py-2 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/25 flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5" />
                  <span>Shift Completed ({myRow.dayCheckIn} – {myRow.dayCheckOut})</span>
                </span>
              )}
            </div>
          </div>
        );
      })()}

      {/* VIEW 1: DAILY ROSTER FOR SELECTED MON–SAT DATE */}
      {viewMode === 'daily' && (
        <div className={`rounded-3xl border shadow-xl overflow-hidden ${cardSurface}`}>
          <div className="px-6 py-4 border-b border-zinc-100 dark:border-white/5 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs font-extrabold">
              {canManageAttendance ? 'Marking Attendance for ' : 'Your Attendance for '}
              <span className="text-indigo-400 font-mono">{selectedDate}</span>
            </div>
            {canManageAttendance && (
              <button
                type="button"
                onClick={handleMarkAllPresent}
                className="px-3.5 py-1.5 rounded-full text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1.5 shadow-sm"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>Mark All Present</span>
              </button>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-zinc-100 dark:border-white/5 text-[10px] text-zinc-400 font-bold uppercase tracking-wider">
                  <th className="py-4 px-6">Name</th>
                  <th className="py-4 px-6">Department</th>
                  <th className="py-4 px-6">Punch In</th>
                  <th className="py-4 px-6">Punch Out</th>
                  <th className="py-4 px-6">Status</th>
                  <th className="py-4 px-6 text-right">Mark / Punch</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-white/5 font-medium">
                {dailyRoster.map((row) => (
                  <tr key={row.id} className="hover:bg-zinc-50 dark:hover:bg-white/[0.02] transition-colors">
                    <td className="py-4 px-6 font-bold">{row.name}</td>
                    <td className="py-4 px-6 text-zinc-400">{row.department}</td>
                    <td className="py-4 px-6 font-mono text-emerald-400">{row.dayCheckIn}</td>
                    <td className="py-4 px-6 font-mono text-amber-400">{row.dayCheckOut}</td>
                    <td className="py-4 px-6">
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                        row.dayStatus === 'PRESENT'
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                          : row.dayStatus === 'ON LEAVE'
                          ? 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300'
                          : 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                      }`}>
                        {row.dayStatus}
                      </span>
                    </td>
                    <td className="py-4 px-6 text-right">
                      {(() => {
                        const leaveLocked = !canManageAttendance && (isOnApprovedLeave(row.name, selectedDate) || row.dayStatus === 'ON LEAVE');
                        const isPunchedIn = row.dayStatus === 'PRESENT' && row.dayCheckIn && row.dayCheckIn !== '-';
                        const isPunchedOut = row.dayCheckOut && row.dayCheckOut !== '-';
                        if (leaveLocked) {
                          return (
                            <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-blue-500/15 text-blue-400 border border-blue-500/25">
                              On Leave (Locked)
                            </span>
                          );
                        }
                        if (canManageAttendance) {
                          return (
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                disabled={isPunchedIn}
                                onClick={() => onMarkDailyAttendance({ attendanceId: row.id, name: row.name, department: row.department, date: selectedDate, status: 'PRESENT', action: 'PUNCH_IN' })}
                                className={`p-1.5 rounded-xl text-xs font-bold disabled:cursor-default ${row.dayStatus === 'PRESENT' ? 'bg-emerald-600 text-white' : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-400 hover:text-emerald-400'}`}
                                title={isPunchedIn ? 'Already Punched In' : 'Punch In / Mark Present'}
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              {isPunchedIn && !isPunchedOut && (
                                <button
                                  type="button"
                                  onClick={() => onMarkDailyAttendance({ attendanceId: row.id, name: row.name, department: row.department, date: selectedDate, status: 'PRESENT', action: 'PUNCH_OUT' })}
                                  className="px-2 py-1 rounded-xl text-[10px] font-bold bg-amber-500/20 text-amber-400 border border-amber-500/30 hover:bg-amber-500 hover:text-white inline-flex items-center gap-1"
                                  title="Punch Out"
                                >
                                  <LogOut className="w-3 h-3" />
                                  <span>Out</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => onMarkDailyAttendance({ attendanceId: row.id, name: row.name, department: row.department, date: selectedDate, status: 'ON LEAVE' })}
                                className={`p-1.5 rounded-xl text-xs font-bold ${row.dayStatus === 'ON LEAVE' ? 'bg-blue-600 text-white' : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-400 hover:text-blue-400'}`}
                                title="Mark On Leave"
                              >
                                <Coffee className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onMarkDailyAttendance({ attendanceId: row.id, name: row.name, department: row.department, date: selectedDate, status: 'ABSENT' })}
                                className={`p-1.5 rounded-xl text-xs font-bold ${row.dayStatus === 'ABSENT' ? 'bg-rose-600 text-white' : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-400 hover:text-rose-400'}`}
                                title="Mark Absent"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          );
                        }
                        if (selectedDate === todayIso) {
                          if (!isPunchedIn) {
                            if (isBeforePunchInOpen) {
                              return (
                                <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-zinc-500/15 text-zinc-400 border border-white/10">
                                  Opens at 8:00 AM
                                </span>
                              );
                            }
                            return (
                              <button
                                type="button"
                                onClick={() => onMarkDailyAttendance({ attendanceId: row.id, name: row.name, department: row.department, date: selectedDate, status: 'PRESENT', action: 'PUNCH_IN' })}
                                className="px-3 py-1.5 rounded-full text-[11px] font-bold bg-emerald-600 hover:bg-emerald-700 text-white inline-flex items-center gap-1"
                              >
                                <LogIn className="w-3 h-3" />
                                <span>Punch In</span>
                              </button>
                            );
                          }
                          if (!isPunchedOut) {
                            return (
                              <button
                                type="button"
                                onClick={() => onMarkDailyAttendance({ attendanceId: row.id, name: row.name, department: row.department, date: selectedDate, status: 'PRESENT', action: 'PUNCH_OUT' })}
                                className="px-3 py-1.5 rounded-full text-[11px] font-bold bg-amber-500 hover:bg-amber-600 text-white inline-flex items-center gap-1"
                              >
                                <LogOut className="w-3 h-3" />
                                <span>Punch Out</span>
                              </button>
                            );
                          }
                          return (
                            <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/25">
                              Punched Out ✓
                            </span>
                          );
                        }
                        return <span className="text-[11px] text-zinc-400 italic">View only</span>;
                      })()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* VIEW 2: MONDAY TO SATURDAY WEEKLY SHEET */}
      {viewMode === 'weekly' && (
        <div className={`rounded-3xl border shadow-xl overflow-hidden ${cardSurface}`}>
          <div className="px-6 py-4 border-b border-zinc-100 dark:border-white/5 flex items-center justify-between text-xs">
            <span className="font-extrabold">Weekly Mon–Sat Sheet (Click any cell to toggle Present / On Leave / Absent)</span>
            <span className="text-zinc-400 font-mono">{weekDays[0]?.iso} → {weekDays[5]?.iso}</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-zinc-100 dark:border-white/5 text-[10px] text-zinc-400 font-bold uppercase tracking-wider">
                  <th className="py-3.5 px-5">Member</th>
                  {weekDays.map((wd) => (
                    <th key={wd.iso} className="py-3.5 px-3 text-center">
                      <div>{wd.short}</div>
                      <div className="text-[9px] font-mono opacity-75">{wd.dayNum} {wd.monthShort} {wd.year}</div>
                    </th>
                  ))}
                  <th className="py-3.5 px-5 text-right">Weekly Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-white/5 font-medium">
                {filteredRoster.map((row) => {
                  const weekStatuses = weekDays.map((wd) => ({
                    iso: wd.iso,
                    ...getStatusFor(row, wd.iso)
                  }));
                  const presentDays = weekStatuses.filter((s) => s.status === 'PRESENT').length;
                  return (
                    <tr key={row.id} className="hover:bg-zinc-50 dark:hover:bg-white/[0.02]">
                      <td className="py-3.5 px-5">
                        <div className="font-bold">{row.name}</div>
                        <div className="text-[10px] text-zinc-400">{row.department}</div>
                      </td>
                      {weekStatuses.map((ws) => (
                        <td key={ws.iso} className="py-3.5 px-3 text-center">
                          <button
                            type="button"
                            disabled={!canManageAttendance && (ws.iso !== todayIso || isOnApprovedLeave(row.name, ws.iso) || ws.status === 'ON LEAVE')}
                            onClick={() => cycleStatus(row, ws.iso)}
                            title={
                              !canManageAttendance && (isOnApprovedLeave(row.name, ws.iso) || ws.status === 'ON LEAVE')
                                ? `${row.name} on ${ws.iso}: On Leave (Locked)`
                                : canManageAttendance || ws.iso === todayIso
                                ? `${row.name} on ${ws.iso}: ${ws.status} (click to change)`
                                : `${row.name} on ${ws.iso}: ${ws.status} (Admin edit only)`
                            }
                            className={`w-10 py-1.5 rounded-xl text-[10px] font-extrabold transition-all disabled:opacity-75 disabled:cursor-default ${
                              ws.status === 'PRESENT'
                                ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/30'
                                : ws.status === 'ON LEAVE'
                                ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30 hover:bg-blue-500/30'
                                : 'bg-rose-500/15 text-rose-400 border border-rose-500/25 hover:bg-rose-500/25'
                            }`}
                          >
                            {ws.status === 'PRESENT' ? 'P' : ws.status === 'ON LEAVE' ? 'L' : 'A'}
                          </button>
                        </td>
                      ))}
                      <td className="py-3.5 px-5 text-right font-mono font-bold text-emerald-400">
                        {presentDays}/6 ({Math.round((presentDays / 6) * 100)}%)
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* =================================================== */}
      {/* VIEW 3: MONTHLY EXCEL SPREADSHEET VIEW              */}
      {/* =================================================== */}
      {viewMode === 'excel' && (
        <div className={`rounded-3xl border overflow-hidden ${cardSurface}`}>
          <div className={`px-5 py-3.5 border-b flex flex-wrap items-center justify-between gap-3 ${
            isDark ? 'border-white/10 bg-white/[0.02]' : 'border-zinc-200 bg-zinc-50'
          }`}>
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center">
                <FileSpreadsheet className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-extrabold">
                  Attendance Register — {monthNames[excelMonth]} {selectedYear}
                </h2>
                <p className="text-[11px] text-zinc-400">
                  Excel grid view • P = Present, L = Leave, A = Absent, OFF = Sunday{canManageAttendance ? ' • Click any cell to toggle' : ''}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <select
                value={excelMonth}
                onChange={(e) => setExcelMonth(Number(e.target.value))}
                aria-label="Select Month"
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border outline-none cursor-pointer ${
                  isDark ? 'bg-[#13141c] border-white/10 text-white' : 'bg-white border-zinc-200 text-zinc-900'
                }`}
              >
                {monthNames.map((mn, i) => (
                  <option key={mn} value={i}>{mn}</option>
                ))}
              </select>

              {canManageAttendance && (
                <GoogleSheetSyncButton
                  sheetKey="attendance"
                  extraPayload={{ year: selectedYear, month: excelMonth }}
                  isDark={isDark}
                />
              )}

              <button
                type="button"
                onClick={exportMonthlyCsv}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white transition"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export Excel (.csv)</span>
              </button>
            </div>
          </div>

          <ExcelFormatToolbar fmt={excelFmt} isDark={isDark} />

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-[11px] font-mono">
              <thead>
                <tr className={isDark ? 'bg-[#11131a] text-zinc-300' : 'bg-zinc-100 text-zinc-700'}>
                  <th className={`sticky left-0 z-20 px-2.5 py-2 border-b border-r text-center w-9 ${isDark ? 'bg-[#11131a] border-white/10' : 'bg-zinc-100 border-zinc-300'}`}>#</th>
                  <th
                    onClick={() => excelFmt.selectCol('employee', 'Column: Employee')}
                    style={excelFmt.getStyle(null, 'employee')}
                    title="Click to select Employee column"
                    className={`sticky left-9 z-20 px-3 py-2 border-b border-r text-left min-w-[140px] font-sans cursor-pointer ${isDark ? 'bg-[#11131a] border-white/10' : 'bg-zinc-100 border-zinc-300'} ${excelFmt.isColSelected('employee') ? 'ring-2 ring-inset ring-indigo-500' : ''}`}
                  >
                    Employee
                  </th>
                  {monthDays.map((d) => (
                    <th
                      key={d.iso}
                      onClick={() => excelFmt.selectCol(d.iso, `Column: ${d.day} ${d.shortDow}`)}
                      style={excelFmt.getStyle(null, d.iso)}
                      title={`Click to select column ${d.day} ${d.shortDow}`}
                      className={`px-1 py-1.5 border-b border-r text-center min-w-[30px] cursor-pointer ${
                        isDark ? 'border-white/10' : 'border-zinc-300'
                      } ${
                        d.isSunday
                          ? isDark ? 'bg-white/[0.04] text-zinc-500' : 'bg-zinc-200/70 text-zinc-500'
                          : d.iso === todayIso
                          ? 'bg-indigo-600 text-white'
                          : ''
                      } ${excelFmt.isColSelected(d.iso) ? 'ring-2 ring-inset ring-indigo-500' : ''}`}
                    >
                      <div className="font-black leading-none">{d.day}</div>
                      <div className="text-[9px] opacity-75 mt-0.5">{d.shortDow}</div>
                    </th>
                  ))}
                  <th
                    onClick={() => excelFmt.selectCol('sum_p', 'Column: Present')}
                    style={excelFmt.getStyle(null, 'sum_p')}
                    className={`px-2.5 py-2 border-b border-r text-center text-emerald-400 cursor-pointer ${isDark ? 'border-white/10' : 'border-zinc-300'} ${excelFmt.isColSelected('sum_p') ? 'ring-2 ring-inset ring-indigo-500' : ''}`}
                  >P</th>
                  <th
                    onClick={() => excelFmt.selectCol('sum_l', 'Column: Leave')}
                    style={excelFmt.getStyle(null, 'sum_l')}
                    className={`px-2.5 py-2 border-b border-r text-center text-blue-400 cursor-pointer ${isDark ? 'border-white/10' : 'border-zinc-300'} ${excelFmt.isColSelected('sum_l') ? 'ring-2 ring-inset ring-indigo-500' : ''}`}
                  >L</th>
                  <th
                    onClick={() => excelFmt.selectCol('sum_a', 'Column: Absent')}
                    style={excelFmt.getStyle(null, 'sum_a')}
                    className={`px-2.5 py-2 border-b border-r text-center text-rose-400 cursor-pointer ${isDark ? 'border-white/10' : 'border-zinc-300'} ${excelFmt.isColSelected('sum_a') ? 'ring-2 ring-inset ring-indigo-500' : ''}`}
                  >A</th>
                  <th
                    onClick={() => excelFmt.selectCol('sum_pct', 'Column: %')}
                    style={excelFmt.getStyle(null, 'sum_pct')}
                    className={`px-3 py-2 border-b text-right cursor-pointer ${isDark ? 'border-white/10' : 'border-zinc-300'} ${excelFmt.isColSelected('sum_pct') ? 'ring-2 ring-inset ring-indigo-500' : ''}`}
                  >%</th>
                </tr>
              </thead>
              <tbody>
                {filteredRoster.map((row, idx) => {
                  let pCount = 0;
                  let lCount = 0;
                  let aCount = 0;
                  const workingCount = monthDays.filter((d) => !d.isSunday).length;
                  const rowSelected = excelFmt.isRowSelected(row.id);

                  return (
                    <tr
                      key={row.id}
                      style={excelFmt.getStyle(row.id, null)}
                      className={`${isDark ? 'hover:bg-white/[0.03]' : 'hover:bg-zinc-50'} ${rowSelected ? 'ring-2 ring-inset ring-indigo-500' : ''}`}
                    >
                      <td
                        onClick={() => excelFmt.selectRow(row.id, `Row #${idx + 1}: ${row.name}`)}
                        style={excelFmt.getStyle(row.id, 'index')}
                        title="Click to select whole row"
                        className={`sticky left-0 z-10 px-2.5 py-2 border-b border-r text-center cursor-pointer font-bold ${isDark ? 'bg-[#14171d] border-white/10 text-zinc-400' : 'bg-white border-zinc-200 text-zinc-500'} ${rowSelected ? 'bg-indigo-600 text-white' : ''}`}
                      >
                        {idx + 1}
                      </td>
                      <td
                        style={excelFmt.getStyle(row.id, 'employee')}
                        className={`sticky left-9 z-10 px-3 py-2 border-b border-r font-sans ${isDark ? 'bg-[#14171d] border-white/10' : 'bg-white border-zinc-200'}`}
                      >
                        <div className="font-bold text-xs whitespace-nowrap">{row.name}</div>
                        <div className="text-[9px] opacity-65 truncate max-w-[125px]">{row.department}</div>
                      </td>

                      {monthDays.map((d) => {
                        if (d.isSunday) {
                          return (
                            <td
                              key={d.iso}
                              style={excelFmt.getStyle(row.id, d.iso)}
                              className={`border-b border-r text-center text-[8px] font-bold ${
                                isDark ? 'bg-white/[0.03] border-white/10 text-zinc-600' : 'bg-zinc-100 border-zinc-200 text-zinc-400'
                              }`}
                            >
                              -
                            </td>
                          );
                        }
                        const st = getStatusFor(row, d.iso).status;
                        if (st === 'PRESENT') pCount += 1;
                        else if (st === 'ON LEAVE') lCount += 1;
                        else aCount += 1;

                        const locked = !canManageAttendance && (d.iso !== todayIso || isOnApprovedLeave(row.name, d.iso) || st === 'ON LEAVE');
                        const cellStyle = excelFmt.getStyle(row.id, d.iso);
                        const hasCustomBg = Boolean(cellStyle.backgroundColor);

                        return (
                          <td
                            key={d.iso}
                            style={cellStyle}
                            className={`border-b border-r p-0 text-center ${isDark ? 'border-white/10' : 'border-zinc-200'}`}
                          >
                            <button
                              type="button"
                              disabled={locked}
                              onClick={() => cycleStatus(row, d.iso)}
                              title={`${row.name} (${d.iso}): ${st}${locked ? '' : ' — click to toggle'}`}
                              className={`w-full h-8 text-[10px] transition-colors disabled:cursor-default ${
                                hasCustomBg
                                  ? 'bg-transparent'
                                  : st === 'PRESENT'
                                  ? 'bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30 font-black'
                                  : st === 'ON LEAVE'
                                  ? 'bg-blue-500/20 text-blue-400 hover:bg-blue-500/30 font-black'
                                  : 'bg-rose-500/12 text-rose-400/90 hover:bg-rose-500/25 font-black'
                              }`}
                            >
                              {st === 'PRESENT' ? 'P' : st === 'ON LEAVE' ? 'L' : 'A'}
                            </button>
                          </td>
                        );
                      })}

                      <td style={excelFmt.getStyle(row.id, 'sum_p')} className={`px-2.5 py-2 border-b border-r text-center font-black text-emerald-400 ${isDark ? 'border-white/10' : 'border-zinc-200'}`}>{pCount}</td>
                      <td style={excelFmt.getStyle(row.id, 'sum_l')} className={`px-2.5 py-2 border-b border-r text-center font-black text-blue-400 ${isDark ? 'border-white/10' : 'border-zinc-200'}`}>{lCount}</td>
                      <td style={excelFmt.getStyle(row.id, 'sum_a')} className={`px-2.5 py-2 border-b border-r text-center font-black text-rose-400 ${isDark ? 'border-white/10' : 'border-zinc-200'}`}>{aCount}</td>
                      <td style={excelFmt.getStyle(row.id, 'sum_pct')} className={`px-3 py-2 border-b text-right font-black ${
                        workingCount > 0 && Math.round((pCount / workingCount) * 100) >= 75 ? 'text-emerald-400' : 'text-amber-400'
                      } ${isDark ? 'border-white/10' : 'border-zinc-200'}`}>
                        {workingCount > 0 ? Math.round((pCount / workingCount) * 100) : 0}%
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className={`font-bold ${isDark ? 'bg-[#11131a] text-zinc-300' : 'bg-zinc-100 text-zinc-700'}`}>
                  <td className={`sticky left-0 z-10 border-r px-2 py-2 ${isDark ? 'bg-[#11131a] border-white/10' : 'bg-zinc-100 border-zinc-300'}`} />
                  <td className={`sticky left-9 z-10 border-r px-3 py-2 font-sans text-[10px] uppercase tracking-wider ${isDark ? 'bg-[#11131a] border-white/10' : 'bg-zinc-100 border-zinc-300'}`}>
                    Daily Present
                  </td>
                  {monthDays.map((d) => {
                    if (d.isSunday) {
                      return (
                        <td key={d.iso} className={`border-r text-center text-[9px] text-zinc-500 ${isDark ? 'border-white/10' : 'border-zinc-300'}`}>
                          -
                        </td>
                      );
                    }
                    const pDay = filteredRoster.filter((r) => getStatusFor(r, d.iso).status === 'PRESENT').length;
                    return (
                      <td key={d.iso} className={`border-r text-center text-[10px] ${pDay > 0 ? 'text-emerald-400 font-black' : 'text-zinc-500'} ${isDark ? 'border-white/10' : 'border-zinc-300'}`}>
                        {pDay}
                      </td>
                    );
                  })}
                  <td colSpan={4} className="px-3 py-2 text-right text-[10px] text-zinc-400">
                    {filteredRoster.length} staff • {monthDays.filter((d) => !d.isSunday).length} working days
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
