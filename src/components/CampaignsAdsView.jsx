import React, { useState, useMemo, useRef } from 'react';
import {
  Plus,
  TrendingUp,
  MousePointerClick,
  Eye,
  Target,
  Trash2,
  Table2,
  Download,
  Upload,
  Check,
  ArrowLeft,
  ArrowUpRight,
  Building2,
  Globe,
  BarChart3,
  X
} from 'lucide-react';
import { getLocalIsoDate } from './DatePickerField';
import CampaignVisualCharts from './CampaignVisualCharts';
import ExcelFormatToolbar, { useExcelFormatting } from './ExcelFormatToolbar';
import GoogleSheetSyncButton from './GoogleSheetSyncButton';

function EditableCell({
  value,
  type = 'text',
  options = null,
  onCommit,
  isDark,
  align = 'left',
  mono = false
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value ?? '');

  React.useEffect(() => {
    setDraft(value ?? '');
  }, [value]);

  const commit = () => {
    setEditing(false);
    const next = type === 'number' ? Number(draft || 0) : draft;
    if (next !== value) {
      onCommit(next);
    }
  };

  if (options) {
    return (
      <select
        value={value ?? options[0]}
        onChange={(e) => onCommit(e.target.value)}
        className={`w-full h-full px-2 py-1.5 text-xs bg-transparent outline-none cursor-pointer font-semibold ${
          isDark ? 'text-white' : 'text-zinc-900'
        }`}
      >
        {options.map((opt) => (
          <option key={opt} value={opt} className={isDark ? 'bg-[#1d1c2c] text-white' : 'bg-white text-zinc-900'}>
            {opt}
          </option>
        ))}
      </select>
    );
  }

  if (editing) {
    return (
      <input
        autoFocus
        type={type}
        step={type === 'number' ? 'any' : undefined}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') commit();
          if (e.key === 'Escape') {
            setDraft(value ?? '');
            setEditing(false);
          }
        }}
        className={`w-full h-full px-2 py-1.5 text-xs outline-none ring-2 ring-indigo-500 rounded-sm ${
          isDark ? 'bg-[#13141c] text-white' : 'bg-indigo-50 text-zinc-900'
        } ${align === 'right' ? 'text-right' : 'text-left'} ${mono ? 'font-mono' : ''}`}
      />
    );
  }

  return (
    <div
      onClick={() => setEditing(true)}
      title="Click to edit cell"
      className={`w-full h-full px-2.5 py-2 text-xs cursor-cell truncate hover:bg-indigo-500/10 transition-colors ${
        align === 'right' ? 'text-right' : 'text-left'
      } ${mono ? 'font-mono' : ''}`}
    >
      {value !== '' && value !== null && value !== undefined ? String(value) : <span className="text-zinc-500 italic">—</span>}
    </div>
  );
}

export default function CampaignsAdsView({
  adCampaigns = [],
  adDailyLogs = [],
  adFunnelRows = [],
  appAcquisitionLogs = [],
  tasks = [],
  posts = [],
  reels = [],
  clients: brandSyncUnits = [],
  calendarEvents = [],
  initialSelectedView = null,
  onClearInitialView,
  onNavigateTab,
  isDark = true,
  searchQuery = '',
  onOpenCampaignModal,
  onSaveCampaign,
  onInlineUpdateCampaign,
  onDeleteCampaign,
  onAddDailyLog,
  onUpdateDailyLog,
  onDeleteDailyLog,
  onUpdateFunnelRow,
  onAddAcquisitionRow,
  onUpdateAcquisitionRow,
  onDeleteAcquisitionRow
}) {
  // 4 Excel Workbook Sheets matching the exact CSV structure
  const [activeSheet, setActiveSheet] = useState('campaigns'); // 'campaigns' | 'daily' | 'funnel' | 'acquisition'
  const excelFmt = useExcelFormatting(`campaigns_${activeSheet}`);
  const [selectedView, setSelectedView] = useState(null); // null | { type: 'platform' | 'company', key: string }

  React.useEffect(() => {
    if (initialSelectedView) {
      setSelectedView(initialSelectedView);
      setActiveSheet('campaigns');
      setDailyCampaignFilter('ALL');
      if (onClearInitialView) onClearInitialView();
    }
  }, [initialSelectedView]);
  const [clientFilter, setClientFilter] = useState('ALL');
  const [platformFilter, setPlatformFilter] = useState('ALL');
  const [dailyCampaignFilter, setDailyCampaignFilter] = useState('ALL');
  const [savedToast, setSavedToast] = useState('');
  const fileInputRef = useRef(null);

  const flashSaved = (msg = 'Saved to database') => {
    setSavedToast(msg);
    setTimeout(() => setSavedToast(''), 2000);
  };

  const openDrilldown = (type, key) => {
    setSelectedView({ type, key });
    setActiveSheet('campaigns');
    setDailyCampaignFilter('ALL');
  };

  const closeDrilldown = () => {
    setSelectedView(null);
    setActiveSheet('campaigns');
    setDailyCampaignFilter('ALL');
  };

  const clients = useMemo(
    () => ['ALL', ...Array.from(new Set(adCampaigns.map((c) => c.clientName).filter(Boolean)))],
    [adCampaigns]
  );

  const [entityModal, setEntityModal] = useState(null); // null | { mode: 'platform' | 'company', ...fields }

  const openCreateEntityModal = (mode) => {
    setEntityModal({
      mode,
      platform: mode === 'platform' ? '' : 'Meta',
      clientName: mode === 'company' ? '' : 'Bworth',
      campaignName: '',
      objective: 'Brand Promotion',
      startDate: getLocalIsoDate(),
      endDate: '',
      status: 'ACTIVE',
      dailyBudget: '500',
      spend: '0',
      impressions: '0',
      reach: '0',
      clicks: '0',
      conversions: '0',
      notes: '',
      openAfterSave: true
    });
  };

  const handleSaveEntityModal = async (e) => {
    e.preventDefault();
    if (!entityModal || !onSaveCampaign) return;
    const plat = entityModal.platform.trim();
    const client = entityModal.clientName.trim();
    const camp = entityModal.campaignName.trim() || `${client} ${plat} Campaign`;
    if (!plat || !client) return;

    await onSaveCampaign({
      id: `ad-${Date.now()}`,
      clientName: client,
      platform: plat,
      campaignName: camp,
      objective: entityModal.objective.trim() || 'Brand Promotion',
      startDate: entityModal.startDate || getLocalIsoDate(),
      endDate: entityModal.endDate || '',
      status: entityModal.status || 'ACTIVE',
      dailyBudget: Number(entityModal.dailyBudget || 0),
      spend: Number(entityModal.spend || 0),
      impressions: Number(entityModal.impressions || 0),
      reach: Number(entityModal.reach || 0),
      clicks: Number(entityModal.clicks || 0),
      conversions: Number(entityModal.conversions || 0),
      notes: entityModal.notes || ''
    });

    const targetType = entityModal.mode;
    const targetKey = targetType === 'platform' ? plat : client;
    const shouldOpen = entityModal.openAfterSave;
    setEntityModal(null);
    flashSaved(`Added ${targetType === 'platform' ? plat + ' Ads' : client}`);
    if (shouldOpen) {
      openDrilldown(targetType, targetKey);
    }
  };

  // Build summaries for Platform Cards (Meta, Google) and Company Cards (Bworth, SEEMEE, ...)
  const platformCards = useMemo(() => {
    const platforms = Array.from(new Set(['Meta', 'Google', ...adCampaigns.map((c) => c.platform).filter(Boolean)]));
    return platforms.map((plat) => {
      const items = adCampaigns.filter((c) => c.platform === plat);
      const spend = items.reduce((s, c) => s + Number(c.spend || 0), 0);
      const impressions = items.reduce((s, c) => s + Number(c.impressions || 0), 0);
      const reach = items.reduce((s, c) => s + Number(c.reach || 0), 0);
      const clicks = items.reduce((s, c) => s + Number(c.clicks || 0), 0);
      const conversions = items.reduce((s, c) => s + Number(c.conversions || 0), 0);
      const ctr = impressions > 0 ? ((clicks / impressions) * 100).toFixed(2) : '0.00';
      const activeCount = items.filter((c) => c.status === 'ACTIVE').length;
      const clientNames = Array.from(new Set(items.map((c) => c.clientName)));
      return { key: plat, count: items.length, activeCount, spend, impressions, reach, clicks, conversions, ctr, clientNames };
    });
  }, [adCampaigns]);

  const companyCards = useMemo(() => {
    const perfClients = (clients || [])
      .filter((c) => (Array.isArray(c.services) && c.services.includes('Performance Marketing')) || /performance\s*marketing/i.test(String(c.type || '')))
      .map((c) => String(c.name || c.brand || '').trim())
      .filter(Boolean);
    const companies = Array.from(new Set(['Bworth', 'SEEMEE', ...perfClients, ...adCampaigns.map((c) => c.clientName).filter(Boolean)]));
    return companies.map((comp) => {
      const items = adCampaigns.filter((c) => c.clientName === comp);
      const spend = items.reduce((s, c) => s + Number(c.spend || 0), 0);
      const impressions = items.reduce((s, c) => s + Number(c.impressions || 0), 0);
      const clicks = items.reduce((s, c) => s + Number(c.clicks || 0), 0);
      const conversions = items.reduce((s, c) => s + Number(c.conversions || 0), 0);
      const metaSpend = items.filter((c) => c.platform === 'Meta').reduce((s, c) => s + Number(c.spend || 0), 0);
      const googleSpend = items.filter((c) => c.platform === 'Google').reduce((s, c) => s + Number(c.spend || 0), 0);
      const ctr = impressions > 0 ? ((clicks / impressions) * 100).toFixed(2) : '0.00';
      const platforms = Array.from(new Set(items.map((c) => c.platform)));
      return { key: comp, count: items.length, spend, impressions, clicks, conversions, metaSpend, googleSpend, ctr, platforms };
    });
  }, [adCampaigns]);

  const allPlatforms = useMemo(
    () => ['ALL', ...platformCards.map((p) => p.key)],
    [platformCards]
  );

  const editablePlatformOptions = useMemo(
    () => Array.from(new Set(['Meta', 'Google', 'LinkedIn', 'YouTube', 'Instagram', 'TikTok', ...platformCards.map((p) => p.key)])),
    [platformCards]
  );

  const q = searchQuery.toLowerCase().trim();
  const filtered = useMemo(() => {
    return adCampaigns.filter((c) => {
      const matchesDrill =
        !selectedView ||
        (selectedView.type === 'platform' ? c.platform === selectedView.key : c.clientName === selectedView.key);
      const matchesClient = selectedView ? true : (clientFilter === 'ALL' || c.clientName === clientFilter);
      const matchesPlatform = selectedView ? true : (platformFilter === 'ALL' || c.platform === platformFilter);
      const matchesSearch = !q ||
        c.campaignName.toLowerCase().includes(q) ||
        c.clientName.toLowerCase().includes(q) ||
        c.objective.toLowerCase().includes(q) ||
        c.platform.toLowerCase().includes(q) ||
        (c.notes && c.notes.toLowerCase().includes(q));
      return matchesDrill && matchesClient && matchesPlatform && matchesSearch;
    });
  }, [adCampaigns, selectedView, clientFilter, platformFilter, q]);

  const scopedDailyLogs = useMemo(() => {
    if (!selectedView) return adDailyLogs;
    const campLookup = new Map(adCampaigns.map((c) => [c.campaignName.toLowerCase(), c]));
    return adDailyLogs.filter((d) => {
      const nameLower = String(d.campaignName || '').toLowerCase();
      const matchedCamp = campLookup.get(nameLower);
      if (selectedView.type === 'company') {
        if (matchedCamp) return matchedCamp.clientName === selectedView.key;
        return nameLower.includes(selectedView.key.toLowerCase());
      }
      if (matchedCamp) return matchedCamp.platform === selectedView.key;
      if (selectedView.key === 'Google') {
        return nameLower.includes('app-3') || nameLower.includes('performance max');
      }
      return !nameLower.includes('app-3') && !nameLower.includes('performance max');
    });
  }, [adDailyLogs, adCampaigns, selectedView]);

  const dailyCampaignNames = useMemo(
    () => ['ALL', ...Array.from(new Set(scopedDailyLogs.map((d) => d.campaignName)))],
    [scopedDailyLogs]
  );

  const filteredDaily = useMemo(() => {
    return scopedDailyLogs.filter((d) => {
      const matchesCamp = dailyCampaignFilter === 'ALL' || d.campaignName === dailyCampaignFilter;
      const matchesSearch = !q ||
        d.campaignName.toLowerCase().includes(q) ||
        d.date.toLowerCase().includes(q) ||
        (d.peakHours && d.peakHours.toLowerCase().includes(q));
      return matchesCamp && matchesSearch;
    });
  }, [scopedDailyLogs, dailyCampaignFilter, q]);

  const filteredAcq = useMemo(() => {
    return appAcquisitionLogs.filter((a) => {
      return !q || a.date.toLowerCase().includes(q) || (a.notes && a.notes.toLowerCase().includes(q));
    });
  }, [appAcquisitionLogs, q]);

  const metrics = useMemo(() => {
    const totalSpend = filtered.reduce((acc, c) => acc + Number(c.spend || 0), 0);
    const totalImpressions = filtered.reduce((acc, c) => acc + Number(c.impressions || 0), 0);
    const totalReach = filtered.reduce((acc, c) => acc + Number(c.reach || 0), 0);
    const totalClicks = filtered.reduce((acc, c) => acc + Number(c.clicks || 0), 0);
    const totalConversions = filtered.reduce((acc, c) => acc + Number(c.conversions || 0), 0);
    const avgCtr = totalImpressions > 0 ? ((totalClicks / totalImpressions) * 100).toFixed(2) : '0.00';
    const avgCpc = totalClicks > 0 ? (totalSpend / totalClicks).toFixed(2) : '0.00';
    return {
      totalSpend,
      totalImpressions,
      totalReach,
      totalClicks,
      totalConversions,
      avgCtr,
      avgCpc
    };
  }, [filtered]);

  const handleCellUpdate = (id, field, val) => {
    if (onInlineUpdateCampaign) {
      onInlineUpdateCampaign(id, { [field]: val });
      flashSaved(`Updated ${field}`);
    }
  };

  const handleAddQuickRow = () => {
    if (!onSaveCampaign) return;
    onSaveCampaign({
      id: `ad-${Date.now()}`,
      clientName: selectedView?.type === 'company' ? selectedView.key : (clientFilter !== 'ALL' ? clientFilter : 'Bworth'),
      platform: selectedView?.type === 'platform' ? selectedView.key : (platformFilter !== 'ALL' ? platformFilter : 'Meta'),
      campaignName: 'New Ad Campaign',
      objective: 'App Promotion',
      startDate: getLocalIsoDate(),
      endDate: '',
      status: 'ACTIVE',
      spend: 0,
      dailyBudget: 500,
      impressions: 0,
      reach: 0,
      clicks: 0,
      conversions: 0,
      notes: ''
    });
    flashSaved('Added new row');
  };

  const handleExportCsv = () => {
    const escape = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    let headers = [];
    let rows = [];

    if (activeSheet === 'campaigns') {
      headers = [
        'Client', 'Ad Platform', 'Campaign Name', 'Objective', 'Start Date', 'End Date',
        'Spend', 'Daily Budget', 'Impressions', 'Total Reach', 'Clicks', 'Conversions',
        'Conversion Rate', 'CTR', 'Cost / Conv.', 'Status'
      ];
      rows = filtered.map((c) => {
        const convRate = c.clicks > 0 ? ((c.conversions / c.clicks) * 100).toFixed(2) + '%' : '';
        return [
          c.clientName, c.platform, c.campaignName, c.objective, c.startDate, c.endDate,
          c.spend, c.dailyBudget, c.impressions, c.reach, c.clicks, c.conversions,
          convRate, `${c.ctr}%`, c.costPerConv, c.status
        ].map(escape).join(',');
      });
    } else if (activeSheet === 'daily') {
      headers = [
        'Campaign', 'Date', 'Day', 'Spend', 'Impressions', 'Total Reach', 'Clicks',
        'CTR', 'Conversions', 'Conv. Rate', 'Cost / Conv.', 'Avg. CPC', 'Peak Hours / Notes', 'Logins', 'Downloads'
      ];
      rows = filteredDaily.map((d) => [
        d.campaignName, d.date, d.day, d.spend, d.impressions, d.reach, d.clicks,
        d.ctr, d.conversions, d.convRate, d.costPerConv, d.avgCpc, d.peakHours, d.logins, d.downloads
      ].map(escape).join(','));
    } else if (activeSheet === 'funnel') {
      headers = ['Funnel Stage', 'Event Name', 'Event Count', 'Conversion Rate (vs Views)', 'Step-to-Step Rate'];
      rows = adFunnelRows.map((f) => [
        f.stage, f.eventName, f.eventCount, f.convRateViews, f.stepRate
      ].map(escape).join(','));
    } else {
      headers = ['Date', 'Device acquisition (All devices)', 'India', 'Nepal', 'Notes', 'Login Count'];
      rows = filteredAcq.map((a) => [
        a.date, a.allDevices, a.india, a.nepal, a.notes, a.loginCount
      ].map(escape).join(','));
    }

    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `synchronous-${activeSheet}-${getLocalIsoDate()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportCsv = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !onSaveCampaign) return;
    const text = await file.text();
    const lines = text.split(/\r?\n/).filter((l) => l.trim());
    if (lines.length < 2) return;

    const parseLine = (line) => {
      const out = [];
      let cur = '';
      let inQuotes = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') inQuotes = !inQuotes;
        else if (ch === ',' && !inQuotes) { out.push(cur.trim()); cur = ''; }
        else cur += ch;
      }
      out.push(cur.trim());
      return out;
    };

    const header = parseLine(lines[0]).map((h) => h.toLowerCase());
    const idx = (names) => header.findIndex((h) => names.some((n) => h.includes(n)));

    const iClient = idx(['client', 'brand']);
    const iPlatform = idx(['platform', 'plateform']);
    const iName = idx(['campaign']);
    const iObj = idx(['objective']);
    const iStart = idx(['start']);
    const iEnd = idx(['end']);
    const iBudget = idx(['budget']);
    const iSpend = idx(['spend']);
    const iImpr = idx(['impression']);
    const iReach = idx(['reach']);
    const iClicks = idx(['click']);
    const iConv = idx(['conv']);

    const cleanNum = (s) => Number(String(s || '0').replace(/[^0-9.-]/g, '')) || 0;

    let imported = 0;
    for (let r = 1; r < lines.length; r++) {
      const cols = parseLine(lines[r]);
      const campaignName = iName >= 0 ? cols[iName] : cols[1];
      if (!campaignName || campaignName.toLowerCase().includes('campaign name')) continue;
      await onSaveCampaign({
        id: `ad-csv-${Date.now()}-${r}`,
        clientName: (iClient >= 0 && cols[iClient]) ? cols[iClient] : (campaignName.toLowerCase().includes('seemee') ? 'SEEMEE' : 'Bworth'),
        platform: (iPlatform >= 0 && cols[iPlatform]) ? cols[iPlatform] : 'Meta',
        campaignName,
        objective: (iObj >= 0 && cols[iObj]) ? cols[iObj] : 'Brand Promotion',
        startDate: (iStart >= 0 && /^\d{4}-\d{2}-\d{2}$/.test(cols[iStart])) ? cols[iStart] : getLocalIsoDate(),
        endDate: (iEnd >= 0 && /^\d{4}-\d{2}-\d{2}$/.test(cols[iEnd])) ? cols[iEnd] : '',
        status: 'ACTIVE',
        dailyBudget: iBudget >= 0 ? cleanNum(cols[iBudget]) : 0,
        spend: iSpend >= 0 ? cleanNum(cols[iSpend]) : 0,
        impressions: iImpr >= 0 ? cleanNum(cols[iImpr]) : 0,
        reach: iReach >= 0 ? cleanNum(cols[iReach]) : 0,
        clicks: iClicks >= 0 ? cleanNum(cols[iClicks]) : 0,
        conversions: iConv >= 0 ? cleanNum(cols[iConv]) : 0,
        notes: 'Imported from CSV'
      });
      imported++;
    }
    e.target.value = '';
    flashSaved(`Imported ${imported} rows`);
  };

  const cardSurface = isDark ? 'bg-[#1d1c2c] border-white/5' : 'bg-white border-black/5';
  const pillSurface = isDark ? 'bg-[#13141c] border-white/5' : 'bg-white border-zinc-200';
  const activePill = isDark ? 'bg-white text-zinc-950 font-bold' : 'bg-[#19181d] text-white font-bold';
  const cellBorder = isDark ? 'border-white/10' : 'border-zinc-200';

  const availableSheets = useMemo(() => {
    const all = [
      { id: 'campaigns', sheet: 'campaigns', label: '1. Bworth & SEEMEE Report' },
      { id: 'funnel', sheet: 'funnel', label: '2. SEEMEE Funnel', company: 'SEEMEE', platform: 'Meta' },
      { id: 'daily-g3', sheet: 'daily', label: '3. Google - BWORTH App-3', campaignName: 'App promotion- BWORTH App-3', platform: 'Google', company: 'Bworth', objective: 'App installs', budget: '₹500.00', location: 'New Delhi' },
      { id: 'daily-msep', sheet: 'daily', label: '4. Meta - BWORTH App Promo Sep', campaignName: 'BWORTH App promotion september', platform: 'Meta', company: 'Bworth', objective: 'Brand Promotion', budget: '₹500.00', location: 'All India' },
      { id: 'daily-mbt', sheet: 'daily', label: '5. Meta - BWorth Sales Traffic', campaignName: 'BWORTH Traffic Campaign', platform: 'Meta', company: 'Bworth', objective: 'Brand Promotion', budget: '₹500.00', location: 'All India' },
      { id: 'daily-ss2', sheet: 'daily', label: '6. Meta - SEEMEE Sales 2', campaignName: 'SEEMEE sales 2', platform: 'Meta', company: 'SEEMEE', objective: 'Sales', budget: '₹500.00', location: 'All India' },
      { id: 'daily-gpmax', sheet: 'daily', label: '7. Google - SEEMEE Perf Max', campaignName: 'SEEMEE - Sales-Performance Max', platform: 'Google', company: 'SEEMEE', objective: 'Sales', budget: '₹500.00', location: 'All India' },
      { id: 'daily-soct', sheet: 'daily', label: '8. Meta - SEEMEE Sales Oct', campaignName: 'SEEMEE Sales Campaign october', platform: 'Meta', company: 'SEEMEE', objective: 'Brand Promotion', budget: '₹500.00', location: 'All India' },
      { id: 'acquisition', sheet: 'acquisition', label: '9. Act Down (Acquisition)', company: 'Bworth', platform: 'Google' }
    ];
    if (!selectedView) return all;
    return all.filter((sh) => {
      if (sh.id === 'campaigns') return true;
      if (selectedView.type === 'company') {
        return !sh.company || sh.company.toLowerCase() === selectedView.key.toLowerCase();
      }
      return !sh.platform || sh.platform.toLowerCase() === selectedView.key.toLowerCase();
    });
  }, [selectedView]);

  const activeTrackerMeta = useMemo(() => {
    if (activeSheet !== 'daily') return null;
    const match = availableSheets.find((s) => s.sheet === 'daily' && s.campaignName === dailyCampaignFilter);
    const rows = filteredDaily;
    const spend = rows.reduce((s, r) => s + Number(r.spend || 0), 0);
    const impressions = rows.reduce((s, r) => s + Number(r.impressions || 0), 0);
    const reach = rows.reduce((s, r) => s + Number(r.reach || 0), 0);
    const clicks = rows.reduce((s, r) => s + Number(r.clicks || 0), 0);
    const conversions = rows.reduce((s, r) => s + Number(r.conversions || 0), 0);
    const ctr = impressions > 0 ? ((clicks / impressions) * 100).toFixed(2) : '0.00';
    const cpc = clicks > 0 ? (spend / clicks).toFixed(2) : '0.00';
    return {
      title: match
        ? `${match.platform} Ads Campaign Tracker — ${match.campaignName}`
        : `Daily Campaign Trackers (${dailyCampaignFilter === 'ALL' ? 'All Campaigns' : dailyCampaignFilter})`,
      platform: match ? `${match.platform} Ads` : 'All Platforms',
      campaignName: match ? match.campaignName : (dailyCampaignFilter === 'ALL' ? 'All Tracked Campaigns' : dailyCampaignFilter),
      objective: match?.objective || 'Multi-Objective',
      budget: match?.budget || '₹500.00',
      location: match?.location || 'All India',
      spend,
      impressions,
      reach,
      clicks,
      conversions,
      ctr,
      cpc
    };
  }, [activeSheet, availableSheets, dailyCampaignFilter, filteredDaily]);

  return (
    <div className="space-y-6 animate-in fade-in-50 duration-300">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          {selectedView && (
            <button
              onClick={closeDrilldown}
              className={`mb-2 px-3 py-1.5 rounded-full text-xs font-bold border inline-flex items-center gap-1.5 transition-colors ${
                isDark ? 'bg-white/5 border-white/10 hover:bg-white/10 text-zinc-200' : 'bg-white border-zinc-200 hover:bg-zinc-100 text-zinc-800'
              }`}
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to All Platform &amp; Company Cards</span>
            </button>
          )}
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-3xl font-extrabold tracking-tight">
              {selectedView
                ? `${selectedView.key} ${selectedView.type === 'platform' ? 'Ads' : ''} — Analytics & Excel Data`
                : 'Campaigns & Ads Workbook'}
            </h1>
            {selectedView && (
              <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider border ${
                selectedView.type === 'platform'
                  ? 'bg-indigo-500/15 text-indigo-400 border-indigo-500/20'
                  : 'bg-purple-500/15 text-purple-400 border-purple-500/20'
              }`}>
                {selectedView.type === 'platform' ? 'Platform View' : 'Company View'}
              </span>
            )}
            {savedToast && (
              <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/20 flex items-center gap-1 animate-in fade-in-50">
                <Check className="w-3 h-3" />
                {savedToast}
              </span>
            )}
          </div>
          <p className="text-xs text-zinc-400 mt-1">
            {selectedView
              ? `Visualizing ${selectedView.key} performance graphs and editable Excel sheets`
              : 'Click any Platform or Company card below to open its dedicated graphs & Excel data, or edit the workbook directly'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv"
            onChange={handleImportCsv}
            className="hidden"
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            className={`px-3 py-2 rounded-full text-xs font-bold border flex items-center gap-1.5 ${
              isDark ? 'bg-white/5 border-white/10 hover:bg-white/10' : 'bg-white border-zinc-200 hover:bg-zinc-50'
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Import CSV</span>
          </button>
          <button
            onClick={handleExportCsv}
            className={`px-3 py-2 rounded-full text-xs font-bold border flex items-center gap-1.5 ${
              isDark ? 'bg-white/5 border-white/10 hover:bg-white/10' : 'bg-white border-zinc-200 hover:bg-zinc-50'
            }`}
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>

          <button
            onClick={() => onOpenCampaignModal()}
            className="px-4 py-2 rounded-full text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-md flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Campaign</span>
          </button>
        </div>
      </div>

      {/* Top 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className={`p-5 rounded-3xl border shadow-xl ${cardSurface}`}>
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">Total Ad Spend</span>
            <TrendingUp className="w-4 h-4 text-purple-500" />
          </div>
          <div className="text-2xl font-black font-mono">
            ₹{metrics.totalSpend.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
          </div>
          <p className="text-[11px] text-zinc-400 mt-1">{filtered.length} campaigns tracked</p>
        </div>

        <div className={`p-5 rounded-3xl border shadow-xl ${cardSurface}`}>
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">Impressions &amp; Reach</span>
            <Eye className="w-4 h-4 text-sky-400" />
          </div>
          <div className="text-2xl font-black font-mono">
            {metrics.totalImpressions.toLocaleString('en-IN')}
          </div>
          <p className="text-[11px] text-zinc-400 mt-1">
            Reach: {metrics.totalReach.toLocaleString('en-IN')}
          </p>
        </div>

        <div className={`p-5 rounded-3xl border shadow-xl ${cardSurface}`}>
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">Clicks &amp; Avg CTR</span>
            <MousePointerClick className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-2xl font-black font-mono">
            {metrics.totalClicks.toLocaleString('en-IN')}
          </div>
          <p className="text-[11px] text-emerald-500 font-bold mt-1">
            CTR: {metrics.avgCtr}% • Avg CPC: ₹{metrics.avgCpc}
          </p>
        </div>

        <div className={`p-5 rounded-3xl border shadow-xl ${cardSurface}`}>
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">Total Conversions</span>
            <Target className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-2xl font-black font-mono text-emerald-500">
            {metrics.totalConversions.toLocaleString('en-IN')}
          </div>
          <p className="text-[11px] text-zinc-400 mt-1">Installs, Leads &amp; Purchases</p>
        </div>
      </div>

      {/* HUB VIEW: Platform Cards (Meta, Google) & Company Cards (Bworth, SEEMEE) */}
      {!selectedView && (
        <div className="space-y-5">
          {/* Ad Platforms Section */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <Globe className="w-4 h-4 text-indigo-400" />
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-zinc-400">
                  Ad Platforms — Click to View Graphs &amp; Sheet
                </h2>
              </div>
              <button
                type="button"
                onClick={() => openCreateEntityModal('platform')}
                className="px-3 py-1.5 rounded-full text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Ad Platform</span>
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {platformCards.map((p) => {
                const isGoogle = p.key === 'Google';
                return (
                  <button
                    key={p.key}
                    type="button"
                    onClick={() => openDrilldown('platform', p.key)}
                    className={`group text-left p-5 rounded-3xl border shadow-xl transition-all hover:scale-[1.01] ${
                      isDark
                        ? 'bg-[#1d1c2c] border-white/10 hover:border-indigo-400/50'
                        : 'bg-white border-black/10 hover:border-indigo-500/50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3 mb-4">
                      <div className="flex items-center gap-3">
                        <div className={`w-11 h-11 rounded-2xl flex items-center justify-center font-black text-base ${
                          isGoogle
                            ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/20'
                            : 'bg-indigo-500/15 text-indigo-400 border border-indigo-500/20'
                        }`}>
                          {p.key[0]}
                        </div>
                        <div>
                          <div className="text-lg font-extrabold tracking-tight flex items-center gap-2">
                            <span>{p.key} Ads</span>
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/5 text-zinc-400">
                              {p.count} campaigns
                            </span>
                          </div>
                          <div className="text-[11px] text-zinc-400">
                            Clients: {p.clientNames.join(', ') || '—'}
                          </div>
                        </div>
                      </div>
                      <span className={`px-3 py-1.5 rounded-full text-[11px] font-bold flex items-center gap-1 transition-colors ${
                        isGoogle
                          ? 'bg-emerald-500/15 text-emerald-400 group-hover:bg-emerald-500 group-hover:text-white'
                          : 'bg-indigo-500/15 text-indigo-400 group-hover:bg-indigo-500 group-hover:text-white'
                      }`}>
                        <BarChart3 className="w-3.5 h-3.5" />
                        <span>Open Page</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </span>
                    </div>

                    <div className="grid grid-cols-4 gap-2 pt-3 border-t border-white/5">
                      <div>
                        <div className="text-[10px] uppercase text-zinc-400 font-bold">Spend</div>
                        <div className="text-sm font-black font-mono">
                          ₹{p.spend.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] uppercase text-zinc-400 font-bold">Impressions</div>
                        <div className="text-sm font-black font-mono">
                          {p.impressions.toLocaleString('en-IN')}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] uppercase text-zinc-400 font-bold">Clicks / CTR</div>
                        <div className="text-sm font-black font-mono">
                          {p.clicks.toLocaleString('en-IN')} <span className="text-[10px] text-emerald-400">({p.ctr}%)</span>
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] uppercase text-zinc-400 font-bold">Conversions</div>
                        <div className="text-sm font-black font-mono text-emerald-400">
                          {p.conversions.toLocaleString('en-IN')}
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Company / Brand Specific Cards Section */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <Building2 className="w-4 h-4 text-purple-400" />
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-zinc-400">
                  Company / Brand Cards — Click for Specific Data &amp; Graphs
                </h2>
              </div>
              <button
                type="button"
                onClick={() => openCreateEntityModal('company')}
                className="px-3 py-1.5 rounded-full text-xs font-bold bg-purple-600 hover:bg-purple-700 text-white shadow-sm flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Company</span>
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {companyCards.map((comp) => {
                const isBworth = comp.key.toLowerCase() === 'bworth';
                const totalSplit = Math.max(1, comp.metaSpend + comp.googleSpend);
                const metaPct = Math.round((comp.metaSpend / totalSplit) * 100);
                const googlePct = 100 - metaPct;
                return (
                  <button
                    key={comp.key}
                    type="button"
                    onClick={() => openDrilldown('company', comp.key)}
                    className={`group text-left p-5 rounded-3xl border shadow-xl transition-all hover:scale-[1.01] ${
                      isDark
                        ? 'bg-[#1d1c2c] border-white/10 hover:border-purple-400/50'
                        : 'bg-white border-black/10 hover:border-purple-500/50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2 mb-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                            isBworth ? 'bg-amber-500/15 text-amber-400' : 'bg-purple-500/15 text-purple-400'
                          }`}>
                            Company
                          </span>
                          <span className="text-[11px] text-zinc-400 font-semibold">{comp.count} campaigns</span>
                        </div>
                        <h3 className="text-xl font-black tracking-tight mt-1">{comp.key}</h3>
                      </div>
                      <span className="px-3 py-1.5 rounded-full text-[11px] font-bold bg-purple-500/15 text-purple-400 group-hover:bg-purple-500 group-hover:text-white flex items-center gap-1 transition-colors">
                        <span>Visuals</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 mb-3">
                      <div>
                        <div className="text-[10px] uppercase text-zinc-400 font-bold">Total Spend</div>
                        <div className="text-sm font-black font-mono">
                          ₹{comp.spend.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] uppercase text-zinc-400 font-bold">Clicks</div>
                        <div className="text-sm font-black font-mono">{comp.clicks.toLocaleString('en-IN')}</div>
                      </div>
                      <div>
                        <div className="text-[10px] uppercase text-zinc-400 font-bold">Conv.</div>
                        <div className="text-sm font-black font-mono text-emerald-400">
                          {comp.conversions.toLocaleString('en-IN')}
                        </div>
                      </div>
                    </div>

                    {/* Meta vs Google Mini Bar */}
                    <div className="space-y-1">
                      <div className="flex justify-between text-[10px] font-mono text-zinc-400">
                        <span className="text-indigo-400">Meta {metaPct}%</span>
                        <span className="text-emerald-400">Google {googlePct}%</span>
                      </div>
                      <div className="w-full h-2 rounded-full overflow-hidden flex bg-zinc-800/40">
                        <div className="bg-indigo-500 h-full" style={{ width: `${metaPct}%` }} />
                        <div className="bg-emerald-500 h-full" style={{ width: `${googlePct}%` }} />
                      </div>
                      <p className="text-[10px] text-zinc-400 pt-1">
                        {isBworth
                          ? 'Includes App Acquisition & Rollouts + Daily Trackers'
                          : comp.key.toUpperCase() === 'SEEMEE'
                          ? 'Includes SEEMEE Purchase Funnel + Daily Trackers'
                          : `Platforms: ${comp.platforms.join(', ') || '—'}`}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* DRILL-DOWN VIEW: Graphs & Visualizations for the Selected Card */}
      {selectedView && (
        <CampaignVisualCharts
          title={selectedView.key}
          campaigns={filtered}
          dailyLogs={scopedDailyLogs}
          funnelRows={adFunnelRows}
          acquisitionRows={appAcquisitionLogs}
          showFunnel={
            (selectedView.type === 'company' && selectedView.key.toUpperCase() === 'SEEMEE') ||
            (selectedView.type === 'platform' && selectedView.key === 'Meta')
          }
          showAcquisition={
            (selectedView.type === 'company' && selectedView.key.toLowerCase() === 'bworth') ||
            (selectedView.type === 'platform' && selectedView.key === 'Google')
          }
          isDark={isDark}
        />
      )}

      {/* VALID CROSS-TAB WORKSPACE LINKS FOR SELECTED COMPANY / PLATFORM */}
      {selectedView && onNavigateTab && (() => {
        const keyLower = selectedView.key.toLowerCase();
        const matchTokens = keyLower === 'seemee' ? ['seemee', 'seeme1'] : [keyLower];
        const hasMatch = (str) => matchTokens.some((tok) => String(str || '').toLowerCase().includes(tok));

        const linkedTasks = tasks.filter((t) => hasMatch(t.title) || hasMatch(t.adminNotes));
        const linkedPosts = posts.filter((p) => hasMatch(p.company) || hasMatch(p.title));
        const linkedReels = reels.filter((r) => hasMatch(r.title) || hasMatch(r.description));
        const linkedBrands = brandSyncUnits.filter((b) => hasMatch(b.name));
        const linkedEvents = calendarEvents.filter((ev) => hasMatch(ev.title) || hasMatch(ev.note));

        const totalLinked =
          linkedTasks.length + linkedPosts.length + linkedReels.length + linkedBrands.length + linkedEvents.length;
        if (totalLinked === 0) return null;

        return (
          <div className={`p-4 rounded-3xl border shadow-xl ${cardSurface}`}>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-zinc-400">
                Connected Across Dashboard for {selectedView.key}
              </span>
              <span className="text-[11px] text-zinc-400">Click any badge to jump directly to that tab</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {linkedTasks.length > 0 && (
                <button
                  type="button"
                  onClick={() => onNavigateTab('Tasks', { search: selectedView.key })}
                  className="px-3 py-1.5 rounded-full text-xs font-bold bg-sky-500/15 text-sky-400 border border-sky-500/20 hover:bg-sky-500/25 flex items-center gap-1.5"
                >
                  <span>{linkedTasks.length} Linked Task{linkedTasks.length > 1 ? 's' : ''}</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              )}
              {linkedPosts.length > 0 && (
                <button
                  type="button"
                  onClick={() => onNavigateTab('Post Tracker', { search: selectedView.key })}
                  className="px-3 py-1.5 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/20 hover:bg-emerald-500/25 flex items-center gap-1.5"
                >
                  <span>{linkedPosts.length} Social Post{linkedPosts.length > 1 ? 's' : ''}</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              )}
              {linkedBrands.length > 0 && (
                <button
                  type="button"
                  onClick={() => onNavigateTab('Brands', { search: linkedBrands[0].name })}
                  className="px-3 py-1.5 rounded-full text-xs font-bold bg-purple-500/15 text-purple-400 border border-purple-500/20 hover:bg-purple-500/25 flex items-center gap-1.5"
                >
                  <span>Brands: {linkedBrands[0].name} ({linkedBrands[0].executionLevel}%)</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              )}
              {linkedEvents.length > 0 && (
                <button
                  type="button"
                  onClick={() => onNavigateTab('Calendar', { search: selectedView.key })}
                  className="px-3 py-1.5 rounded-full text-xs font-bold bg-indigo-500/15 text-indigo-400 border border-indigo-500/20 hover:bg-indigo-500/25 flex items-center gap-1.5"
                >
                  <span>{linkedEvents.length} Calendar Event{linkedEvents.length > 1 ? 's' : ''}</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        );
      })()}

      {/* Excel Sheet Tabs + Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className={`flex items-center p-1 rounded-full border overflow-x-auto max-w-full ${pillSurface}`}>
          {availableSheets.map((sh) => {
            const isTabActive =
              sh.sheet === 'daily'
                ? activeSheet === 'daily' && dailyCampaignFilter === sh.campaignName
                : activeSheet === sh.sheet;
            return (
              <button
                key={sh.id}
                onClick={() => {
                  setActiveSheet(sh.sheet);
                  if (sh.sheet === 'daily' && sh.campaignName) {
                    setDailyCampaignFilter(sh.campaignName);
                  }
                }}
                className={`px-3.5 py-1.5 rounded-full text-xs flex items-center gap-1.5 whitespace-nowrap transition-all ${
                  isTabActive ? activePill : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Table2 className="w-3.5 h-3.5" />
                <span>{sh.label}</span>
              </button>
            );
          })}
        </div>

        {activeSheet === 'campaigns' && !selectedView && (
          <div className="flex flex-wrap items-center gap-2">
            <div className={`flex items-center p-1 rounded-full border ${pillSurface}`}>
              {clients.map((cl) => (
                <button
                  key={cl}
                  onClick={() => setClientFilter(cl)}
                  className={`px-3 py-1 rounded-full text-xs transition-all ${
                    clientFilter === cl ? activePill : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {cl}
                </button>
              ))}
            </div>
            <div className={`flex items-center p-1 rounded-full border ${pillSurface}`}>
              {allPlatforms.map((pl) => (
                <button
                  key={pl}
                  onClick={() => setPlatformFilter(pl)}
                  className={`px-3 py-1 rounded-full text-xs transition-all ${
                    platformFilter === pl ? activePill : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {pl}
                </button>
              ))}
            </div>
          </div>
        )}

        {activeSheet === 'daily' && (
          <select
            value={dailyCampaignFilter}
            onChange={(e) => setDailyCampaignFilter(e.target.value)}
            className={`px-4 py-2 rounded-full text-xs font-bold border outline-none ${
              isDark ? 'bg-[#13141c] border-white/10 text-white' : 'bg-white border-zinc-200 text-zinc-900'
            }`}
          >
            {dailyCampaignNames.map((n) => (
              <option key={n} value={n}>{n === 'ALL' ? 'All Campaign Trackers' : n}</option>
            ))}
          </select>
        )}
        {activeSheet === 'campaigns' && (
          <GoogleSheetSyncButton sheetKey="campaigns" isDark={isDark} />
        )}
      </div>

      {/* =================================================== */}
      {/* SHEET 1: AD CAMPAIGN PERFORMANCE REPORT (EXACT CSV) */}
      {/* =================================================== */}
      {activeSheet === 'campaigns' && (
        <div className={`rounded-3xl border shadow-xl overflow-hidden ${cardSurface}`}>
          <ExcelFormatToolbar fmt={excelFmt} isDark={isDark} />
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[1400px]">
              <thead>
                <tr className={`text-[10px] font-extrabold uppercase tracking-wider text-zinc-400 border-b ${cellBorder} ${
                  isDark ? 'bg-[#13141c]' : 'bg-zinc-100'
                }`}>
                  <th className={`py-3 px-3 text-center w-10 border-r ${cellBorder}`}>#</th>
                  {[
                    ['clientName', 'Client', 'w-24'],
                    ['platform', 'Ad Platform', 'w-24'],
                    ['campaignName', 'Campaign Name', 'min-w-[210px]'],
                    ['objective', 'Objective', 'w-32'],
                    ['startDate', 'Start Date', 'w-28'],
                    ['endDate', 'End Date', 'w-28'],
                    ['spend', 'Spend', 'w-28 text-right'],
                    ['dailyBudget', 'Daily Budget', 'w-24 text-right'],
                    ['impressions', 'Impressions', 'w-28 text-right'],
                    ['reach', 'Total Reach', 'w-28 text-right'],
                    ['clicks', 'Clicks', 'w-24 text-right'],
                    ['conversions', 'Conversions', 'w-24 text-right'],
                    ['convRate', 'Conv. Rate', 'w-24 text-right'],
                    ['ctr', 'CTR', 'w-20 text-right'],
                    ['costPerConv', 'Cost / Conv.', 'w-24 text-right'],
                    ['status', 'Status', 'w-28']
                  ].map(([k, lbl, cls]) => (
                    <th
                      key={k}
                      onClick={() => excelFmt.selectCol(k, `Column: ${lbl}`)}
                      style={excelFmt.getStyle(null, k)}
                      title={`Click to select column "${lbl}"`}
                      className={`py-3 px-2.5 ${cls} border-r ${cellBorder} cursor-pointer ${
                        excelFmt.isColSelected(k) ? 'ring-2 ring-inset ring-indigo-500' : ''
                      }`}
                    >
                      {lbl}
                    </th>
                  ))}
                  <th className="py-3 px-2.5 w-14 text-center">Del</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((c, idx) => {
                  const convRate = c.clicks > 0 && c.conversions > 0 ? `${((c.conversions / c.clicks) * 100).toFixed(2)}%` : '—';
                  const rowSelected = excelFmt.isRowSelected(c.id);
                  return (
                    <tr
                      key={c.id}
                      style={excelFmt.getStyle(c.id, null)}
                      className={`border-b ${cellBorder} hover:bg-white/[0.02] ${rowSelected ? 'ring-2 ring-inset ring-indigo-500' : ''}`}
                    >
                      <td
                        onClick={() => excelFmt.selectRow(c.id, `Row #${idx + 1}: ${c.campaignName || c.clientName}`)}
                        title="Click to select whole row"
                        className={`text-[11px] font-mono text-center border-r ${cellBorder} cursor-pointer font-bold ${
                          rowSelected ? 'bg-indigo-600 text-white' : 'text-zinc-500 hover:text-indigo-400'
                        }`}
                      >{idx + 1}</td>
                      <td style={excelFmt.getStyle(c.id, 'clientName')} className={`p-0 border-r ${cellBorder} font-bold`}>
                        <EditableCell value={c.clientName} onCommit={(v) => handleCellUpdate(c.id, 'clientName', v)} isDark={isDark} />
                      </td>
                      <td className={`p-0 border-r ${cellBorder}`}>
                        <EditableCell value={c.platform} options={editablePlatformOptions} onCommit={(v) => handleCellUpdate(c.id, 'platform', v)} isDark={isDark} />
                      </td>
                      <td className={`p-0 border-r ${cellBorder} font-semibold`}>
                        <EditableCell value={c.campaignName} onCommit={(v) => handleCellUpdate(c.id, 'campaignName', v)} isDark={isDark} />
                      </td>
                      <td className={`p-0 border-r ${cellBorder}`}>
                        <EditableCell value={c.objective} onCommit={(v) => handleCellUpdate(c.id, 'objective', v)} isDark={isDark} />
                      </td>
                      <td className={`p-0 border-r ${cellBorder}`}>
                        <EditableCell value={c.startDate} onCommit={(v) => handleCellUpdate(c.id, 'startDate', v)} isDark={isDark} mono />
                      </td>
                      <td className={`p-0 border-r ${cellBorder}`}>
                        <EditableCell value={c.endDate} onCommit={(v) => handleCellUpdate(c.id, 'endDate', v)} isDark={isDark} mono />
                      </td>
                      <td className={`p-0 border-r ${cellBorder} font-bold`}>
                        <EditableCell value={c.spend} type="number" onCommit={(v) => handleCellUpdate(c.id, 'spend', v)} isDark={isDark} align="right" mono />
                      </td>
                      <td className={`p-0 border-r ${cellBorder}`}>
                        <EditableCell value={c.dailyBudget} type="number" onCommit={(v) => handleCellUpdate(c.id, 'dailyBudget', v)} isDark={isDark} align="right" mono />
                      </td>
                      <td className={`p-0 border-r ${cellBorder}`}>
                        <EditableCell value={c.impressions} type="number" onCommit={(v) => handleCellUpdate(c.id, 'impressions', v)} isDark={isDark} align="right" mono />
                      </td>
                      <td className={`p-0 border-r ${cellBorder}`}>
                        <EditableCell value={c.reach} type="number" onCommit={(v) => handleCellUpdate(c.id, 'reach', v)} isDark={isDark} align="right" mono />
                      </td>
                      <td className={`p-0 border-r ${cellBorder}`}>
                        <EditableCell value={c.clicks} type="number" onCommit={(v) => handleCellUpdate(c.id, 'clicks', v)} isDark={isDark} align="right" mono />
                      </td>
                      <td className={`p-0 border-r ${cellBorder} text-emerald-500 font-bold`}>
                        <EditableCell value={c.conversions} type="number" onCommit={(v) => handleCellUpdate(c.id, 'conversions', v)} isDark={isDark} align="right" mono />
                      </td>
                      <td className={`px-2.5 py-2 text-xs font-mono text-right text-zinc-400 border-r ${cellBorder}`}>{convRate}</td>
                      <td className={`px-2.5 py-2 text-xs font-mono text-right text-emerald-500 border-r ${cellBorder}`}>{Number(c.ctr || 0).toFixed(2)}%</td>
                      <td className={`px-2.5 py-2 text-xs font-mono text-right text-zinc-400 border-r ${cellBorder}`}>
                        {c.costPerConv > 0 ? `₹${Number(c.costPerConv).toFixed(2)}` : '—'}
                      </td>
                      <td className={`p-0 border-r ${cellBorder}`}>
                        <EditableCell value={c.status} options={['ACTIVE', 'COMPLETED', 'PAUSED']} onCommit={(v) => handleCellUpdate(c.id, 'status', v)} isDark={isDark} />
                      </td>
                      <td className="px-2 py-1 text-center">
                        <button onClick={() => onDeleteCampaign(c.id)} className="p-1.5 rounded-lg text-zinc-400 hover:text-rose-500 hover:bg-rose-500/10">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className={`p-3 flex items-center justify-between text-xs border-t ${cellBorder} ${isDark ? 'bg-[#13141c]' : 'bg-zinc-50'}`}>
            <button onClick={handleAddQuickRow} className="px-3.5 py-1.5 rounded-full text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white flex items-center gap-1.5">
              <Plus className="w-3.5 h-3.5" />
              <span>Add Row</span>
            </button>
            <span className="text-[11px] text-zinc-400">Showing {filtered.length} campaigns • Click any cell to edit</span>
          </div>
        </div>
      )}

      {/* =================================================== */}
      {/* SHEET 2: DAILY CAMPAIGN TRACKERS (EXACT EXCEL VIEW) */}
      {/* =================================================== */}
      {activeSheet === 'daily' && (
        <div className={`rounded-3xl border shadow-xl overflow-hidden ${cardSurface}`}>
          {/* Exact Excel Campaign Tracker Header + 6-KPI Strip */}
          {activeTrackerMeta && (
            <div className={`border-b ${cellBorder}`}>
              <div className="px-5 py-3 bg-[#1a73e8] text-white font-extrabold text-sm tracking-tight flex flex-wrap items-center justify-between gap-2">
                <span>{activeTrackerMeta.title}</span>
                <span className="text-[11px] font-mono opacity-90">{filteredDaily.length} logged days</span>
              </div>
              <div className={`px-5 py-2.5 text-[11px] grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 border-b ${cellBorder} ${
                isDark ? 'bg-[#13141c]' : 'bg-[#f6f8f9]'
              }`}>
                <div><span className="text-zinc-400 font-bold">Platform:</span> <strong>{activeTrackerMeta.platform}</strong></div>
                <div className="truncate"><span className="text-zinc-400 font-bold">Campaign:</span> <strong>{activeTrackerMeta.campaignName}</strong></div>
                <div><span className="text-zinc-400 font-bold">Objective:</span> <strong>{activeTrackerMeta.objective}</strong></div>
                <div><span className="text-zinc-400 font-bold">Daily Budget:</span> <strong className="font-mono">{activeTrackerMeta.budget}</strong></div>
                <div><span className="text-zinc-400 font-bold">Location:</span> <strong>{activeTrackerMeta.location}</strong></div>
                <div><span className="text-zinc-400 font-bold">Currency:</span> <strong>INR (₹)</strong></div>
              </div>
              <div className={`grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 divide-y sm:divide-y-0 sm:divide-x ${cellBorder} ${
                isDark ? 'bg-[#181924]' : 'bg-[#edf2f9]'
              }`}>
                <div className="p-3 text-center">
                  <div className="text-[10px] font-extrabold uppercase text-sky-400">Total Spend</div>
                  <div className="text-base font-black font-mono mt-0.5">₹{activeTrackerMeta.spend.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                </div>
                <div className="p-3 text-center">
                  <div className="text-[10px] font-extrabold uppercase text-sky-400">Total Impressions</div>
                  <div className="text-base font-black font-mono mt-0.5">{activeTrackerMeta.impressions.toLocaleString('en-IN')}</div>
                </div>
                <div className="p-3 text-center">
                  <div className="text-[10px] font-extrabold uppercase text-sky-400">Total Reach</div>
                  <div className="text-base font-black font-mono mt-0.5">{activeTrackerMeta.reach.toLocaleString('en-IN')}</div>
                </div>
                <div className="p-3 text-center">
                  <div className="text-[10px] font-extrabold uppercase text-sky-400">Total Clicks</div>
                  <div className="text-base font-black font-mono mt-0.5">{activeTrackerMeta.clicks.toLocaleString('en-IN')}</div>
                </div>
                <div className="p-3 text-center">
                  <div className="text-[10px] font-extrabold uppercase text-sky-400">Overall CTR</div>
                  <div className="text-base font-black font-mono mt-0.5">{activeTrackerMeta.ctr}%</div>
                </div>
                <div className="p-3 text-center">
                  <div className="text-[10px] font-extrabold uppercase text-sky-400">Avg. CPC</div>
                  <div className="text-base font-black font-mono mt-0.5">₹{activeTrackerMeta.cpc}</div>
                </div>
              </div>
            </div>
          )}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[1400px]">
              <thead>
                <tr className={`text-[10px] font-extrabold uppercase tracking-wider text-zinc-400 border-b ${cellBorder} ${
                  isDark ? 'bg-[#13141c]' : 'bg-zinc-100'
                }`}>
                  <th className={`py-3 px-2.5 min-w-[190px] border-r ${cellBorder}`}>Campaign</th>
                  <th className={`py-3 px-2.5 w-28 border-r ${cellBorder}`}>Date</th>
                  <th className={`py-3 px-2.5 w-24 border-r ${cellBorder}`}>Day</th>
                  <th className={`py-3 px-2.5 w-24 text-right border-r ${cellBorder}`}>Spend</th>
                  <th className={`py-3 px-2.5 w-24 text-right border-r ${cellBorder}`}>Impressions</th>
                  <th className={`py-3 px-2.5 w-24 text-right border-r ${cellBorder}`}>Total Reach</th>
                  <th className={`py-3 px-2.5 w-20 text-right border-r ${cellBorder}`}>Clicks</th>
                  <th className={`py-3 px-2.5 w-20 text-right border-r ${cellBorder}`}>CTR %</th>
                  <th className={`py-3 px-2.5 w-20 text-right border-r ${cellBorder}`}>Conv.</th>
                  <th className={`py-3 px-2.5 w-24 text-right border-r ${cellBorder}`}>Conv. Rate</th>
                  <th className={`py-3 px-2.5 w-24 text-right border-r ${cellBorder}`}>Cost/Conv.</th>
                  <th className={`py-3 px-2.5 w-20 text-right border-r ${cellBorder}`}>Avg. CPC</th>
                  <th className={`py-3 px-2.5 min-w-[170px] border-r ${cellBorder}`}>Peak Hours / Notes</th>
                  <th className={`py-3 px-2.5 w-20 text-right border-r ${cellBorder}`}>Logins</th>
                  <th className={`py-3 px-2.5 w-24 text-right border-r ${cellBorder}`}>Downloads</th>
                  <th className="py-3 px-2.5 w-14 text-center">Del</th>
                </tr>
              </thead>
              <tbody>
                {filteredDaily.map((d) => (
                  <tr key={d.id} className={`border-b ${cellBorder} hover:bg-white/[0.02]`}>
                    <td className={`p-0 border-r ${cellBorder} font-semibold`}>
                      <EditableCell value={d.campaignName} onCommit={(v) => { onUpdateDailyLog(d.id, { campaignName: v }); flashSaved(); }} isDark={isDark} />
                    </td>
                    <td className={`p-0 border-r ${cellBorder}`}>
                      <EditableCell value={d.date} onCommit={(v) => { onUpdateDailyLog(d.id, { date: v }); flashSaved(); }} isDark={isDark} mono />
                    </td>
                    <td className={`p-0 border-r ${cellBorder}`}>
                      <EditableCell value={d.day} onCommit={(v) => { onUpdateDailyLog(d.id, { day: v }); flashSaved(); }} isDark={isDark} />
                    </td>
                    <td className={`p-0 border-r ${cellBorder} font-bold`}>
                      <EditableCell value={d.spend} type="number" onCommit={(v) => { onUpdateDailyLog(d.id, { spend: v }); flashSaved(); }} isDark={isDark} align="right" mono />
                    </td>
                    <td className={`p-0 border-r ${cellBorder}`}>
                      <EditableCell value={d.impressions} type="number" onCommit={(v) => { onUpdateDailyLog(d.id, { impressions: v }); flashSaved(); }} isDark={isDark} align="right" mono />
                    </td>
                    <td className={`p-0 border-r ${cellBorder}`}>
                      <EditableCell value={d.reach} type="number" onCommit={(v) => { onUpdateDailyLog(d.id, { reach: v }); flashSaved(); }} isDark={isDark} align="right" mono />
                    </td>
                    <td className={`p-0 border-r ${cellBorder}`}>
                      <EditableCell value={d.clicks} type="number" onCommit={(v) => { onUpdateDailyLog(d.id, { clicks: v }); flashSaved(); }} isDark={isDark} align="right" mono />
                    </td>
                    <td className={`p-0 border-r ${cellBorder} text-emerald-500`}>
                      <EditableCell value={d.ctr} type="number" onCommit={(v) => { onUpdateDailyLog(d.id, { ctr: v }); flashSaved(); }} isDark={isDark} align="right" mono />
                    </td>
                    <td className={`p-0 border-r ${cellBorder} font-bold`}>
                      <EditableCell value={d.conversions} type="number" onCommit={(v) => { onUpdateDailyLog(d.id, { conversions: v }); flashSaved(); }} isDark={isDark} align="right" mono />
                    </td>
                    <td className={`p-0 border-r ${cellBorder}`}>
                      <EditableCell value={d.convRate} type="number" onCommit={(v) => { onUpdateDailyLog(d.id, { convRate: v }); flashSaved(); }} isDark={isDark} align="right" mono />
                    </td>
                    <td className={`p-0 border-r ${cellBorder}`}>
                      <EditableCell value={d.costPerConv} type="number" onCommit={(v) => { onUpdateDailyLog(d.id, { costPerConv: v }); flashSaved(); }} isDark={isDark} align="right" mono />
                    </td>
                    <td className={`p-0 border-r ${cellBorder}`}>
                      <EditableCell value={d.avgCpc} type="number" onCommit={(v) => { onUpdateDailyLog(d.id, { avgCpc: v }); flashSaved(); }} isDark={isDark} align="right" mono />
                    </td>
                    <td className={`p-0 border-r ${cellBorder}`}>
                      <EditableCell value={d.peakHours} onCommit={(v) => { onUpdateDailyLog(d.id, { peakHours: v }); flashSaved(); }} isDark={isDark} />
                    </td>
                    <td className={`p-0 border-r ${cellBorder}`}>
                      <EditableCell value={d.logins} type="number" onCommit={(v) => { onUpdateDailyLog(d.id, { logins: v }); flashSaved(); }} isDark={isDark} align="right" mono />
                    </td>
                    <td className={`p-0 border-r ${cellBorder}`}>
                      <EditableCell value={d.downloads} type="number" onCommit={(v) => { onUpdateDailyLog(d.id, { downloads: v }); flashSaved(); }} isDark={isDark} align="right" mono />
                    </td>
                    <td className="px-2 py-1 text-center">
                      <button onClick={() => onDeleteDailyLog(d.id)} className="p-1.5 rounded-lg text-zinc-400 hover:text-rose-500">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className={`p-3 flex items-center justify-between text-xs border-t ${cellBorder} ${isDark ? 'bg-[#13141c]' : 'bg-zinc-50'}`}>
            <button
              onClick={() => {
                onAddDailyLog({
                  id: `dl-${Date.now()}`,
                  campaignName: dailyCampaignFilter !== 'ALL' ? dailyCampaignFilter : 'App promotion- BWORTH App-3',
                  date: getLocalIsoDate(),
                  day: new Date().toLocaleDateString('en-US', { weekday: 'long' }),
                  spend: 0, impressions: 0, reach: 0, clicks: 0, ctr: 0, conversions: 0, convRate: 0, costPerConv: 0, avgCpc: 0, peakHours: '', logins: 0, downloads: 0
                });
                flashSaved('Added daily log row');
              }}
              className="px-3.5 py-1.5 rounded-full text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Daily Row</span>
            </button>
            <span className="text-[11px] text-zinc-400">Showing {filteredDaily.length} daily tracker rows</span>
          </div>
        </div>
      )}

      {/* =================================================== */}
      {/* SHEET 3: SEEMEE CONVERSION FUNNEL (EDITABLE)        */}
      {/* =================================================== */}
      {activeSheet === 'funnel' && (
        <div className={`rounded-3xl border shadow-xl overflow-hidden ${cardSurface}`}>
          <div className="p-5 border-b border-white/5 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-extrabold">SEEMEE Mens Collection Sales — Meta Ads Funnel</h2>
              <p className="text-[11px] text-zinc-400">Campaign Window: Sep 10, 2026 – Sep 12, 2026 • Click any cell to update funnel counts</p>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className={`text-[10px] font-extrabold uppercase tracking-wider text-zinc-400 border-b ${cellBorder} ${
                  isDark ? 'bg-[#13141c]' : 'bg-zinc-100'
                }`}>
                  <th className={`py-3 px-4 border-r ${cellBorder}`}>Funnel Stage</th>
                  <th className={`py-3 px-4 border-r ${cellBorder}`}>Event Name</th>
                  <th className={`py-3 px-4 text-right border-r ${cellBorder}`}>Event Count</th>
                  <th className={`py-3 px-4 text-right border-r ${cellBorder}`}>Conversion Rate (vs Views)</th>
                  <th className="py-3 px-4 text-right">Step-to-Step Rate</th>
                </tr>
              </thead>
              <tbody>
                {adFunnelRows.map((f) => (
                  <tr key={f.id} className={`border-b ${cellBorder} hover:bg-white/[0.02]`}>
                    <td className={`p-0 border-r ${cellBorder} font-bold`}>
                      <EditableCell value={f.stage} onCommit={(v) => { onUpdateFunnelRow(f.id, { stage: v }); flashSaved(); }} isDark={isDark} />
                    </td>
                    <td className={`p-0 border-r ${cellBorder}`}>
                      <EditableCell value={f.eventName} onCommit={(v) => { onUpdateFunnelRow(f.id, { eventName: v }); flashSaved(); }} isDark={isDark} mono />
                    </td>
                    <td className={`p-0 border-r ${cellBorder} font-bold`}>
                      <EditableCell value={f.eventCount} type="number" onCommit={(v) => { onUpdateFunnelRow(f.id, { eventCount: v }); flashSaved(); }} isDark={isDark} align="right" mono />
                    </td>
                    <td className={`p-0 border-r ${cellBorder}`}>
                      <EditableCell value={f.convRateViews} type="number" onCommit={(v) => { onUpdateFunnelRow(f.id, { convRateViews: v }); flashSaved(); }} isDark={isDark} align="right" mono />
                    </td>
                    <td className="p-0">
                      <EditableCell value={f.stepRate} type="number" onCommit={(v) => { onUpdateFunnelRow(f.id, { stepRate: v }); flashSaved(); }} isDark={isDark} align="right" mono />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* =================================================== */}
      {/* SHEET 4: APP ACQUISITION & RELEASE ROLLOUTS         */}
      {/* =================================================== */}
      {activeSheet === 'acquisition' && (
        <div className={`rounded-3xl border shadow-xl overflow-hidden ${cardSurface}`}>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[900px]">
              <thead>
                <tr className={`text-[10px] font-extrabold uppercase tracking-wider text-zinc-400 border-b ${cellBorder} ${
                  isDark ? 'bg-[#13141c]' : 'bg-zinc-100'
                }`}>
                  <th className={`py-3 px-3 w-10 text-center border-r ${cellBorder}`}>#</th>
                  <th className={`py-3 px-2.5 w-32 border-r ${cellBorder}`}>Date</th>
                  <th className={`py-3 px-2.5 w-32 text-right border-r ${cellBorder}`}>All Devices</th>
                  <th className={`py-3 px-2.5 w-28 text-right border-r ${cellBorder}`}>India</th>
                  <th className={`py-3 px-2.5 w-28 text-right border-r ${cellBorder}`}>Nepal</th>
                  <th className={`py-3 px-2.5 min-w-[260px] border-r ${cellBorder}`}>Rollout / Notes</th>
                  <th className={`py-3 px-2.5 w-28 text-right border-r ${cellBorder}`}>Login Count</th>
                  <th className="py-3 px-2.5 w-14 text-center">Del</th>
                </tr>
              </thead>
              <tbody>
                {filteredAcq.map((a, idx) => (
                  <tr key={a.id} className={`border-b ${cellBorder} hover:bg-white/[0.02]`}>
                    <td className={`text-[11px] font-mono text-zinc-500 text-center border-r ${cellBorder}`}>{idx + 1}</td>
                    <td className={`p-0 border-r ${cellBorder}`}>
                      <EditableCell value={a.date} onCommit={(v) => { onUpdateAcquisitionRow(a.id, { date: v }); flashSaved(); }} isDark={isDark} mono />
                    </td>
                    <td className={`p-0 border-r ${cellBorder} font-bold`}>
                      <EditableCell value={a.allDevices} type="number" onCommit={(v) => { onUpdateAcquisitionRow(a.id, { allDevices: v }); flashSaved(); }} isDark={isDark} align="right" mono />
                    </td>
                    <td className={`p-0 border-r ${cellBorder}`}>
                      <EditableCell value={a.india} type="number" onCommit={(v) => { onUpdateAcquisitionRow(a.id, { india: v }); flashSaved(); }} isDark={isDark} align="right" mono />
                    </td>
                    <td className={`p-0 border-r ${cellBorder}`}>
                      <EditableCell value={a.nepal} type="number" onCommit={(v) => { onUpdateAcquisitionRow(a.id, { nepal: v }); flashSaved(); }} isDark={isDark} align="right" mono />
                    </td>
                    <td className={`p-0 border-r ${cellBorder}`}>
                      <EditableCell value={a.notes} onCommit={(v) => { onUpdateAcquisitionRow(a.id, { notes: v }); flashSaved(); }} isDark={isDark} />
                    </td>
                    <td className={`p-0 border-r ${cellBorder} text-emerald-500 font-bold`}>
                      <EditableCell value={a.loginCount} type="number" onCommit={(v) => { onUpdateAcquisitionRow(a.id, { loginCount: v }); flashSaved(); }} isDark={isDark} align="right" mono />
                    </td>
                    <td className="px-2 py-1 text-center">
                      <button onClick={() => onDeleteAcquisitionRow(a.id)} className="p-1.5 rounded-lg text-zinc-400 hover:text-rose-500">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className={`p-3 flex items-center justify-between text-xs border-t ${cellBorder} ${isDark ? 'bg-[#13141c]' : 'bg-zinc-50'}`}>
            <button
              onClick={() => {
                onAddAcquisitionRow({
                  id: `acq-${Date.now()}`,
                  date: getLocalIsoDate(),
                  allDevices: 0, india: 0, nepal: 0, notes: '', loginCount: 0
                });
                flashSaved('Added acquisition row');
              }}
              className="px-3.5 py-1.5 rounded-full text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Acquisition Row</span>
            </button>
            <span className="text-[11px] text-zinc-400">Showing {filteredAcq.length} device acquisition &amp; rollout rows</span>
          </div>
        </div>
      )}

      {/* Modal: Add New Ad Platform or New Company + Initial Campaign Data */}
      {entityModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in-50">
          <div className={`w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl border p-6 md:p-7 relative shadow-2xl ${
            isDark ? 'bg-[#1d1c2c] border-white/10 text-white' : 'bg-white border-zinc-200 text-zinc-900'
          }`}>
            <button
              type="button"
              onClick={() => setEntityModal(null)}
              className="absolute right-5 top-5 p-1.5 rounded-full hover:bg-white/10 text-zinc-400"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2.5 mb-1">
              {entityModal.mode === 'platform' ? (
                <Globe className="w-5 h-5 text-indigo-400" />
              ) : (
                <Building2 className="w-5 h-5 text-purple-400" />
              )}
              <h2 className="text-xl font-black tracking-tight">
                {entityModal.mode === 'platform'
                  ? 'Add New Ad Platform & Campaign Data'
                  : 'Add New Company / Brand & Campaign Data'}
              </h2>
            </div>
            <p className="text-xs text-zinc-400 mb-5">
              Creates the new {entityModal.mode === 'platform' ? 'platform card' : 'company card'} and saves its first campaign row directly to your database.
            </p>

            <form onSubmit={handleSaveEntityModal} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1">
                    Ad Platform Name *
                  </label>
                  <input
                    type="text"
                    required
                    list="entity-platform-list"
                    value={entityModal.platform}
                    onChange={(e) => setEntityModal({ ...entityModal, platform: e.target.value })}
                    placeholder="e.g. LinkedIn, YouTube, Instagram, TikTok"
                    className={`w-full px-3.5 py-2.5 rounded-2xl border text-xs font-semibold outline-none ${
                      isDark ? 'bg-[#13141c] border-white/10 text-white' : 'bg-zinc-50 border-zinc-200 text-zinc-900'
                    }`}
                  />
                  <datalist id="entity-platform-list">
                    {editablePlatformOptions.map((p) => (
                      <option key={p} value={p} />
                    ))}
                  </datalist>
                  {entityModal.mode === 'platform' && (
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {['LinkedIn', 'YouTube', 'Instagram', 'TikTok', 'Snapchat'].map((quickPlat) => (
                        <button
                          key={quickPlat}
                          type="button"
                          onClick={() => setEntityModal({ ...entityModal, platform: quickPlat })}
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border transition-colors ${
                            entityModal.platform === quickPlat
                              ? 'bg-indigo-600 text-white border-indigo-500'
                              : isDark
                              ? 'bg-white/5 border-white/10 text-zinc-300 hover:bg-white/10'
                              : 'bg-zinc-100 border-zinc-200 text-zinc-700 hover:bg-zinc-200'
                          }`}
                        >
                          + {quickPlat}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1">
                    Company / Client Name *
                  </label>
                  <input
                    type="text"
                    required
                    list="entity-company-list"
                    value={entityModal.clientName}
                    onChange={(e) => setEntityModal({ ...entityModal, clientName: e.target.value })}
                    placeholder="e.g. Bworth, SEEMEE, or New Company"
                    className={`w-full px-3.5 py-2.5 rounded-2xl border text-xs font-semibold outline-none ${
                      isDark ? 'bg-[#13141c] border-white/10 text-white' : 'bg-zinc-50 border-zinc-200 text-zinc-900'
                    }`}
                  />
                  <datalist id="entity-company-list">
                    {clients.filter((c) => c !== 'ALL').map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1">
                    Campaign Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={entityModal.campaignName}
                    onChange={(e) => setEntityModal({ ...entityModal, campaignName: e.target.value })}
                    placeholder="e.g. Q4 Brand Awareness"
                    className={`w-full px-3.5 py-2.5 rounded-2xl border text-xs font-semibold outline-none ${
                      isDark ? 'bg-[#13141c] border-white/10 text-white' : 'bg-zinc-50 border-zinc-200 text-zinc-900'
                    }`}
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1">
                    Objective
                  </label>
                  <input
                    type="text"
                    value={entityModal.objective}
                    onChange={(e) => setEntityModal({ ...entityModal, objective: e.target.value })}
                    placeholder="Brand Promotion, App Promotion, Lead Gen..."
                    className={`w-full px-3.5 py-2.5 rounded-2xl border text-xs font-semibold outline-none ${
                      isDark ? 'bg-[#13141c] border-white/10 text-white' : 'bg-zinc-50 border-zinc-200 text-zinc-900'
                    }`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1">Start Date</label>
                  <input
                    type="date"
                    value={entityModal.startDate}
                    onChange={(e) => setEntityModal({ ...entityModal, startDate: e.target.value })}
                    className={`w-full px-3 py-2 rounded-2xl border text-xs font-mono outline-none ${
                      isDark ? 'bg-[#13141c] border-white/10 text-white' : 'bg-zinc-50 border-zinc-200 text-zinc-900'
                    }`}
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1">End Date</label>
                  <input
                    type="date"
                    value={entityModal.endDate}
                    onChange={(e) => setEntityModal({ ...entityModal, endDate: e.target.value })}
                    className={`w-full px-3 py-2 rounded-2xl border text-xs font-mono outline-none ${
                      isDark ? 'bg-[#13141c] border-white/10 text-white' : 'bg-zinc-50 border-zinc-200 text-zinc-900'
                    }`}
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1">Status</label>
                  <select
                    value={entityModal.status}
                    onChange={(e) => setEntityModal({ ...entityModal, status: e.target.value })}
                    className={`w-full px-3 py-2 rounded-2xl border text-xs font-bold outline-none ${
                      isDark ? 'bg-[#13141c] border-white/10 text-white' : 'bg-zinc-50 border-zinc-200 text-zinc-900'
                    }`}
                  >
                    <option value="ACTIVE">ACTIVE</option>
                    <option value="PAUSED">PAUSED</option>
                    <option value="COMPLETED">COMPLETED</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {[
                  { key: 'dailyBudget', label: 'Daily Budget (₹)' },
                  { key: 'spend', label: 'Spend (₹)' },
                  { key: 'impressions', label: 'Impressions' },
                  { key: 'reach', label: 'Total Reach' },
                  { key: 'clicks', label: 'Clicks' },
                  { key: 'conversions', label: 'Conversions' }
                ].map((f) => (
                  <div key={f.key}>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1">
                      {f.label}
                    </label>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      value={entityModal[f.key]}
                      onChange={(e) => setEntityModal({ ...entityModal, [f.key]: e.target.value })}
                      className={`w-full px-3 py-2 rounded-2xl border text-xs font-mono outline-none ${
                        isDark ? 'bg-[#13141c] border-white/10 text-white' : 'bg-zinc-50 border-zinc-200 text-zinc-900'
                      }`}
                    />
                  </div>
                ))}
              </div>

              <label className="flex items-center gap-2 text-xs font-semibold text-zinc-400 cursor-pointer">
                <input
                  type="checkbox"
                  checked={entityModal.openAfterSave}
                  onChange={(e) => setEntityModal({ ...entityModal, openAfterSave: e.target.checked })}
                  className="rounded accent-indigo-600"
                />
                <span>Open this {entityModal.mode === 'platform' ? 'Platform' : 'Company'}'s analytics &amp; sheet page immediately after saving</span>
              </label>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEntityModal(null)}
                  className={`px-4 py-2 rounded-full text-xs font-bold border ${
                    isDark ? 'border-white/10 hover:bg-white/5 text-zinc-300' : 'border-zinc-200 hover:bg-zinc-100 text-zinc-700'
                  }`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={`px-5 py-2 rounded-full text-xs font-bold text-white shadow-md ${
                    entityModal.mode === 'platform' ? 'bg-indigo-600 hover:bg-indigo-700' : 'bg-purple-600 hover:bg-purple-700'
                  }`}
                >
                  {entityModal.mode === 'platform' ? 'Create Platform & Save Data' : 'Create Company & Save Data'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
