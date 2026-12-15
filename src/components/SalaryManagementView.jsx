import React, { useState, useEffect, useCallback } from 'react';
import { Wallet, CheckCircle2, Clock, Search, IndianRupee, Calendar } from 'lucide-react';
import { api } from '../api/client';

function getCurrentMonthKey() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function formatCurrency(val) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0
  }).format(Number(val || 0));
}

function SalaryAmountInput({ value, onCommit, isDark }) {
  const [draft, setDraft] = useState(String(value ?? 0));

  useEffect(() => {
    setDraft(String(value ?? 0));
  }, [value]);

  const commit = () => {
    const num = Math.max(0, Number(draft || 0));
    if (num !== Number(value || 0)) {
      onCommit(num);
    }
  };

  return (
    <div className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border transition-colors focus-within:border-indigo-500/70 ${
      isDark ? 'bg-[#12131d] border-white/10 text-white' : 'bg-zinc-50 border-zinc-200 text-zinc-900'
    }`}>
      <IndianRupee className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
      <input
        type="number"
        min="0"
        step="100"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
          if (e.key === 'Escape') {
            setDraft(String(value ?? 0));
            e.currentTarget.blur();
          }
        }}
        className="w-24 bg-transparent outline-none font-mono text-xs font-extrabold"
      />
    </div>
  );
}

function SalaryNotesInput({ value, onCommit, isDark }) {
  const [draft, setDraft] = useState(value ?? '');

  useEffect(() => {
    setDraft(value ?? '');
  }, [value]);

  const commit = () => {
    if (String(draft) !== String(value ?? '')) {
      onCommit(draft);
    }
  };

  return (
    <input
      type="text"
      value={draft}
      placeholder="Add payout note / ref..."
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur();
        if (e.key === 'Escape') {
          setDraft(value ?? '');
          e.currentTarget.blur();
        }
      }}
      className={`w-full min-w-[160px] px-2.5 py-1.5 rounded-xl border text-xs outline-none transition-colors focus:border-indigo-500/70 ${
        isDark ? 'bg-[#12131d] border-white/10 text-zinc-200 placeholder:text-zinc-600' : 'bg-zinc-50 border-zinc-200 text-zinc-800'
      }`}
    />
  );
}

export default function SalaryManagementView({
  salaries = [],
  isDark = true,
  searchQuery = '',
  onUpsertSalary
}) {
  const [monthKey, setMonthKey] = useState(getCurrentMonthKey);
  const [rows, setRows] = useState(salaries);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [localSearch, setLocalSearch] = useState('');
  const [loading, setLoading] = useState(false);

  const fetchMonthSalaries = useCallback(async (targetMonth) => {
    setLoading(true);
    try {
      const res = await api.getSalaries(targetMonth);
      if (res && Array.isArray(res.items)) {
        setRows(res.items);
      }
    } catch {
      if (targetMonth === getCurrentMonthKey()) {
        setRows(salaries);
      }
    } finally {
      setLoading(false);
    }
  }, [salaries]);

  useEffect(() => {
    if (monthKey === getCurrentMonthKey() && salaries.length > 0) {
      setRows(salaries);
    }
    fetchMonthSalaries(monthKey);
  }, [monthKey, salaries, fetchMonthSalaries]);

  const handleSave = async (row, patch) => {
    const payload = {
      id: row.id,
      userId: row.userId,
      memberName: row.memberName,
      role: row.role,
      department: row.department,
      monthKey,
      amount: patch.amount !== undefined ? patch.amount : row.amount,
      status: patch.status !== undefined ? patch.status : row.status,
      notes: patch.notes !== undefined ? patch.notes : row.notes
    };

    setRows((prev) =>
      prev.map((r) =>
        r.id === row.id || (r.userId && r.userId === row.userId)
          ? {
              ...r,
              ...payload,
              paidAt: payload.status === 'PAID' ? (r.paidAt || new Date().toISOString()) : ''
            }
          : r
      )
    );

    if (onUpsertSalary) {
      await onUpsertSalary(payload);
    } else {
      await api.upsertSalary(payload);
    }
  };

  const q = (localSearch || searchQuery).trim().toLowerCase();
  const filteredRows = rows.filter((r) => {
    if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
    if (!q) return true;
    return (
      String(r.memberName || '').toLowerCase().includes(q) ||
      String(r.department || '').toLowerCase().includes(q) ||
      String(r.role || '').toLowerCase().includes(q) ||
      String(r.notes || '').toLowerCase().includes(q)
    );
  });

  const totalPayroll = rows.reduce((sum, r) => sum + Number(r.amount || 0), 0);
  const totalPaid = rows.filter((r) => r.status === 'PAID').reduce((sum, r) => sum + Number(r.amount || 0), 0);
  const totalUnpaid = Math.max(0, totalPayroll - totalPaid);
  const paidCount = rows.filter((r) => r.status === 'PAID').length;

  return (
    <div className="space-y-6 animate-in fade-in-50 duration-300">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-[-0.025em] flex items-center gap-2.5">
            <Wallet className="w-7 h-7 text-emerald-400" />
            <span>Payroll &amp; Salary</span>
          </h1>
          <p className="text-xs text-zinc-400 mt-1">
            Admin-only real-time salary tracker • Edit assigned amounts &amp; toggle Paid / Unpaid person-wise
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className={`flex items-center gap-2 px-3.5 py-2 rounded-full border text-xs font-bold ${
            isDark ? 'bg-white/[0.04] border-white/10 text-zinc-200' : 'bg-white border-zinc-200 text-zinc-800 shadow-sm'
          }`}>
            <Calendar className="w-3.5 h-3.5 text-indigo-400" />
            <input
              type="month"
              value={monthKey}
              onChange={(e) => setMonthKey(e.target.value || getCurrentMonthKey())}
              className="bg-transparent outline-none font-mono text-xs font-bold cursor-pointer"
            />
          </div>

          <div className={`flex items-center p-1 rounded-full border ${
            isDark ? 'bg-white/[0.04] border-white/[0.08]' : 'bg-white border-zinc-200 shadow-sm'
          }`}>
            {['ALL', 'PAID', 'UNPAID'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3.5 py-1.5 rounded-full text-[11px] font-bold transition-all ${
                  statusFilter === st
                    ? (isDark ? 'bg-white text-zinc-950 shadow-sm' : 'bg-zinc-900 text-white shadow-sm')
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className={`p-5 rounded-3xl border ${isDark ? 'saas-card-dark border-white/[0.08]' : 'saas-card-light border-black/[0.06]'}`}>
          <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">Total Assigned ({monthKey})</span>
          <span className="text-2xl font-black mt-1 block">{formatCurrency(totalPayroll)}</span>
        </div>
        <div className={`p-5 rounded-3xl border ${isDark ? 'saas-card-dark border-white/[0.08]' : 'saas-card-light border-black/[0.06]'}`}>
          <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">Total Paid</span>
          <span className="text-2xl font-black mt-1 block text-emerald-400">{formatCurrency(totalPaid)}</span>
        </div>
        <div className={`p-5 rounded-3xl border ${isDark ? 'saas-card-dark border-white/[0.08]' : 'saas-card-light border-black/[0.06]'}`}>
          <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">Pending Payout</span>
          <span className="text-2xl font-black mt-1 block text-amber-400">{formatCurrency(totalUnpaid)}</span>
        </div>
        <div className={`p-5 rounded-3xl border ${isDark ? 'saas-card-dark border-white/[0.08]' : 'saas-card-light border-black/[0.06]'}`}>
          <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">Paid Employees</span>
          <span className="text-2xl font-black mt-1 block text-indigo-400">
            {paidCount} <span className="text-sm font-bold text-zinc-400">/ {rows.length}</span>
          </span>
        </div>
      </div>

      {/* Person-wise Salary Table */}
      <div className={`rounded-3xl border overflow-hidden ${isDark ? 'saas-card-dark border-white/[0.08]' : 'saas-card-light border-black/[0.06]'}`}>
        <div className={`px-6 py-4 border-b flex flex-wrap items-center justify-between gap-3 ${
          isDark ? 'border-white/[0.06] bg-white/[0.02]' : 'border-zinc-200/70 bg-zinc-50/70'
        }`}>
          <div className="flex items-center gap-2 text-xs font-extrabold">
            <span>Person-wise Salary Ledger</span>
            {loading && <span className="text-[11px] font-semibold text-indigo-400 animate-pulse">Syncing...</span>}
          </div>
          <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full border text-xs ${
            isDark ? 'bg-[#12131d] border-white/10 text-zinc-200' : 'bg-white border-zinc-200 text-zinc-800'
          }`}>
            <Search className="w-3.5 h-3.5 text-zinc-400" />
            <input
              type="text"
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder="Search employee..."
              className="bg-transparent outline-none text-xs w-40"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-zinc-200/60 dark:border-white/[0.06] text-[10px] text-zinc-400 font-bold uppercase tracking-wider">
                <th className="py-3.5 px-6">Employee / Intern</th>
                <th className="py-3.5 px-4">Role &amp; Dept</th>
                <th className="py-3.5 px-4">Assigned Salary (Editable)</th>
                <th className="py-3.5 px-4">Payment Status</th>
                <th className="py-3.5 px-6">Payout Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200/50 dark:divide-white/[0.05]">
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-xs text-zinc-400">
                    No matching team members found.
                  </td>
                </tr>
              ) : (
                filteredRows.map((row) => {
                  const isPaid = row.status === 'PAID';
                  return (
                    <tr key={row.id} className="hover:bg-black/[0.015] dark:hover:bg-white/[0.02] transition-colors">
                      <td className="py-3.5 px-6">
                        <div className="flex items-center gap-3">
                          <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-extrabold text-xs text-white shadow-sm ${row.avatarBg || 'bg-indigo-600'}`}>
                            {row.avatar}
                          </div>
                          <div>
                            <div className="font-extrabold text-[13px]">{row.memberName}</div>
                            {row.email && <div className="text-[11px] text-zinc-400">{row.email}</div>}
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/15 text-indigo-400 border border-indigo-500/20">
                            {row.role}
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-zinc-500/15 text-zinc-400 border border-zinc-500/20">
                            {row.department}
                          </span>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <SalaryAmountInput
                          value={row.amount}
                          isDark={isDark}
                          onCommit={(val) => handleSave(row, { amount: val })}
                        />
                      </td>

                      <td className="py-3.5 px-4">
                        <button
                          type="button"
                          onClick={() => handleSave(row, { status: isPaid ? 'UNPAID' : 'PAID' })}
                          className={`px-3.5 py-1.5 rounded-full text-[11px] font-extrabold border inline-flex items-center gap-1.5 transition-all active:scale-95 ${
                            isPaid
                              ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/25'
                              : 'bg-amber-500/15 text-amber-400 border-amber-500/30 hover:bg-amber-500/25'
                          }`}
                          title="Click to toggle Paid / Unpaid"
                        >
                          {isPaid ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Clock className="w-3.5 h-3.5" />}
                          <span>{isPaid ? 'PAID' : 'UNPAID'}</span>
                        </button>
                        {isPaid && row.paidAt && (
                          <div className="text-[10px] text-zinc-400 font-mono mt-1">
                            {String(row.paidAt).slice(0, 10)}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-6">
                        <SalaryNotesInput
                          value={row.notes}
                          isDark={isDark}
                          onCommit={(val) => handleSave(row, { notes: val })}
                        />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
