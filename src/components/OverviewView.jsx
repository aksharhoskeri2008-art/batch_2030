import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  Calendar,
  Clock,
  FileText,
  Megaphone,
  Plus,
  TrendingUp,
} from 'lucide-react';
import {
  BATCH_OPTIONS,
  getTodayDayName,
  getWeekDays,
  mergeDaySchedule,
  toLocalIso,
} from '../data/defaultTimetable';
import { OFFICIAL_SUBJECTS_LIST } from '../data/syllabusData';
import { BATCH_DRIVE_UPLOAD_URL } from '../config/links';
import { isSupabaseConfigured, supabase } from '../lib/supabaseClient';
import {
  ANNOUNCEMENT_TAG_STYLES,
  computeSyllabusStats,
  formatDateShort,
  getHighlightedSlotId,
  toDateOnly,
} from '../utils/formatters';

const OVERRIDE_COLUMNS =
  'id, override_date, slot_time, action_type, subject_name, batch, note, updated_by, created_at';

function SemicircleGauge({ percentage }) {
  const clamped = Math.max(0, Math.min(100, percentage));
  const radius = 56;
  const circumference = Math.PI * radius;
  const dashOffset = circumference - (clamped / 100) * circumference;

  return (
    <div className="relative mx-auto flex flex-col items-center">
      <svg
        viewBox="0 0 140 82"
        className="h-24 w-40 overflow-visible"
        aria-label={`Syllabus progress ${clamped}%`}
      >
        <defs>
          <linearGradient id="syllabusGaugeGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#FFCD71" />
            <stop offset="100%" stopColor="#F5A623" />
          </linearGradient>
        </defs>
        {/* Background track */}
        <path
          d="M 14 70 A 56 56 0 0 1 126 70"
          fill="none"
          strokeWidth="12"
          strokeLinecap="round"
          className="stroke-[#FFF5E0] transition-colors duration-200 dark:stroke-[#2C2820]"
        />
        {/* Active arc */}
        <path
          d="M 14 70 A 56 56 0 0 1 126 70"
          fill="none"
          stroke="url(#syllabusGaugeGrad)"
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className="transition-all duration-500 ease-out"
        />
      </svg>
      <div className="-mt-9 text-center">
        <span className="tabular-nums text-3xl font-bold tracking-tight text-[#131313] dark:text-[#F5F4F0]">
          {clamped}%
        </span>
      </div>
    </div>
  );
}

function WeeklyActivityChart({ classLogs, notesVault }) {
  const series = useMemo(() => {
    const now = new Date();
    const dayIdx = now.getDay();
    const diffToMon = dayIdx === 0 ? -6 : 1 - dayIdx;
    const currentMon = new Date(now);
    currentMon.setHours(0, 0, 0, 0);
    currentMon.setDate(now.getDate() + diffToMon);

    const weeks = [];
    for (let i = 6; i >= 0; i--) {
      const start = new Date(currentMon);
      start.setDate(currentMon.getDate() - i * 7);
      const end = new Date(start);
      end.setDate(start.getDate() + 6);
      const startIso = toLocalIso(start);
      const endIso = toLocalIso(end);
      const label = start.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
      });

      const logsInWeek = classLogs.filter((l) => {
        const d = toDateOnly(l.date);
        return d && d >= startIso && d <= endIso;
      }).length;

      const notesInWeek = notesVault.filter((n) => {
        const d = toDateOnly(n.uploadedAt);
        return d && d >= startIso && d <= endIso;
      }).length;

      weeks.push({
        label,
        total: logsInWeek + notesInWeek,
        logs: logsInWeek,
        notes: notesInWeek,
      });
    }
    return weeks;
  }, [classLogs, notesVault]);

  const maxVal = Math.max(4, ...series.map((s) => s.total));
  const width = 420;
  const height = 148;
  const padLeft = 24;
  const padRight = 14;
  const padTop = 14;
  const padBottom = 26;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const points = series.map((pt, idx) => {
    const x = padLeft + (idx / Math.max(1, series.length - 1)) * innerW;
    const y = padTop + innerH - (pt.total / maxVal) * innerH;
    return { ...pt, x, y };
  });

  const linePath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');

  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(
          padTop + innerH
        ).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padTop + innerH).toFixed(
          1
        )} Z`
      : '';

  const totalLast7Weeks = series.reduce((sum, s) => sum + s.total, 0);

  return (
    <div className="bento-card flex flex-col justify-between rounded-2xl p-5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold tracking-tight text-[#131313] dark:text-[#F5F4F0]">
            Weekly Activity
          </h3>
          <p className="text-xs text-[#737373] dark:text-[#A19E95]">
            Class logs &amp; approved notes across the last 7 weeks
          </p>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-[#EAFCEB] px-2.5 py-1 font-mono text-xs font-semibold text-[#178E17] dark:bg-emerald-950/60 dark:text-emerald-300">
          <TrendingUp className="h-3.5 w-3.5 text-[#25CD25]" />
          <span className="tabular-nums">{totalLast7Weeks} total</span>
        </span>
      </div>

      <div className="mt-3">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-36 w-full overflow-visible"
          role="img"
          aria-label="Weekly activity area chart"
        >
          <defs>
            <linearGradient id="weeklyActivityFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#25CD25" stopOpacity="0.24" />
              <stop offset="100%" stopColor="#25CD25" stopOpacity="0" />
            </linearGradient>
          </defs>

          {/* Horizontal Gridlines */}
          {[0, 0.25, 0.5, 0.75, 1].map((ratio, idx) => {
            const y = padTop + innerH * (1 - ratio);
            const tickVal = Math.round(maxVal * ratio);
            return (
              <g key={idx}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  strokeWidth="1"
                  className="stroke-[#F0EFEA] dark:stroke-[#2A2823]"
                />
                {(idx === 0 || idx === 2 || idx === 4) && (
                  <text
                    x={padLeft - 6}
                    y={y + 3}
                    textAnchor="end"
                    fontSize="9"
                    fontFamily="JetBrains Mono, monospace"
                    className="fill-[#9E9A90] dark:fill-[#A19E95]"
                  >
                    {tickVal}
                  </text>
                )}
              </g>
            );
          })}

          {/* Area & Dashed Line */}
          {areaPath && <path d={areaPath} fill="url(#weeklyActivityFill)" />}
          {linePath && (
            <path
              d={linePath}
              fill="none"
              stroke="#25CD25"
              strokeWidth="2.25"
              strokeDasharray="5 4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* Data dots + X-axis labels */}
          {points.map((pt, idx) => (
            <g key={pt.label}>
              <circle
                cx={pt.x}
                cy={pt.y}
                r="3.2"
                stroke="#25CD25"
                strokeWidth="2"
                className="fill-white dark:fill-[#1C1B18]"
              >
                <title>{`${pt.label}: ${pt.logs} classes, ${pt.notes} notes`}</title>
              </circle>
              {(idx === 0 || idx === 2 || idx === 4 || idx === points.length - 1) && (
                <text
                  x={pt.x}
                  y={height - 6}
                  textAnchor="middle"
                  fontSize="9.5"
                  fontFamily="Inter, sans-serif"
                  className="fill-[#737373] dark:fill-[#A19E95]"
                >
                  {pt.label}
                </text>
              )}
            </g>
          ))}
        </svg>
      </div>
    </div>
  );
}

export default function OverviewView({
  announcements,
  classLogs,
  notesVault,
  totalLogsCount,
  totalNotesCount,
  pendingNotesCount,
  isAdmin,
  selectedBatch,
  onBatchChange,
  timetableVersion = 0,
  syllabusVersion = 0,
  searchQuery,
  onNavigateToSubject,
  onSwitchTab,
  onToast,
  onPreviewResource,
}) {
  const [scheduleMode, setScheduleMode] = useState('today');
  const [weekOverrides, setWeekOverrides] = useState([]);

  const weekDays = useMemo(() => getWeekDays(0), []);
  const weekStart = weekDays[0]?.dateIso;
  const weekEnd = weekDays[weekDays.length - 1]?.dateIso;
  const todayName = getTodayDayName();

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase || !weekStart || !weekEnd) return;
    let active = true;

    supabase
      .from('timetable_overrides')
      .select(OVERRIDE_COLUMNS)
      .gte('override_date', weekStart)
      .lte('override_date', weekEnd)
      .order('override_date', { ascending: true })
      .order('slot_time', { ascending: true })
      .then(({ data, error }) => {
        if (active && !error) {
          setWeekOverrides(data || []);
        }
      });

    return () => {
      active = false;
    };
  }, [weekStart, weekEnd, timetableVersion]);

  const mergedWeek = useMemo(
    () =>
      weekDays.map((day) => ({
        ...day,
        slots: mergeDaySchedule(
          day.dayName,
          day.dateIso,
          selectedBatch,
          weekOverrides
        ),
      })),
    [weekDays, selectedBatch, weekOverrides]
  );

  const todayEntry = useMemo(
    () => mergedWeek.find((d) => d.isToday) || null,
    [mergedWeek]
  );

  const highlightedSlotId = useMemo(
    () => getHighlightedSlotId(todayEntry?.slots || [], Boolean(todayEntry?.isToday)),
    [todayEntry]
  );

  const displayLogsTotal = totalLogsCount ?? classLogs.length;
  const logsThisWeek = useMemo(() => {
    if (!weekStart || !weekEnd) return 0;
    return classLogs.filter((l) => {
      const d = toDateOnly(l.date);
      return d && d >= weekStart && d <= weekEnd;
    }).length;
  }, [classLogs, weekStart, weekEnd]);

  const displayNotesTotal = totalNotesCount ?? notesVault.length;
  const subjectsWithNotesCount = useMemo(() => {
    const codes = new Set(
      notesVault.map((n) => n.subjectCode).filter(Boolean)
    );
    return codes.size;
  }, [notesVault]);

  const syllabusStats = useMemo(
    () => computeSyllabusStats(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [syllabusVersion]
  );

  const q = searchQuery.trim().toLowerCase();

  const visibleAnnouncements = useMemo(() => {
    const list = q
      ? announcements.filter(
          (a) =>
            a.title.toLowerCase().includes(q) ||
            a.description.toLowerCase().includes(q) ||
            a.tag.toLowerCase().includes(q)
        )
      : announcements;
    return list.slice(0, 3);
  }, [announcements, q]);

  const visibleNotes = useMemo(() => {
    const list = q
      ? notesVault.filter(
          (n) =>
            n.title.toLowerCase().includes(q) ||
            n.subjectCode.toLowerCase().includes(q) ||
            n.type.toLowerCase().includes(q)
        )
      : notesVault;
    return list.slice(0, 6);
  }, [notesVault, q]);

  const cycleBatch = () => {
    const idx = BATCH_OPTIONS.indexOf(selectedBatch);
    onBatchChange(BATCH_OPTIONS[(idx + 1) % BATCH_OPTIONS.length]);
  };

  return (
    <div className="space-y-5">
      {/* Page Title */}
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#131313] dark:text-[#F5F4F0] sm:text-[26px]">
            Dashboard
          </h1>
          <p className="text-sm text-[#737373] dark:text-[#A19E95]">
            UVCE 1st Semester B.Tech AI &amp; DS · Daily classes, notes, and syllabus progress
          </p>
        </div>
        {q && (
          <span className="inline-flex items-center rounded-full bg-[#FFF7E8] px-3 py-1 text-xs font-medium text-[#734A00] ring-1 ring-[#FFCD71]/60 dark:bg-[#2B2316] dark:text-[#FFCD71] dark:ring-[#4A3B22]">
            Filtering dashboard for “{searchQuery}”
          </span>
        )}
      </div>

      {/* ROW 1 — 3 Equal KPI Cards */}
      <section
        aria-label="Key Academic Metrics"
        className="grid grid-cols-1 gap-4 md:grid-cols-3"
      >
        {/* KPI 1: Classes Logged */}
        <div className="bento-card bento-card-hover flex flex-col justify-between rounded-2xl p-5">
          <div>
            <p className="text-sm font-medium text-[#737373] dark:text-[#A19E95]">
              Classes Logged
            </p>
            <div className="mt-3 flex items-baseline gap-2.5">
              <span className="tabular-nums text-4xl font-bold tracking-tight text-[#131313] dark:text-[#F5F4F0]">
                {displayLogsTotal}
              </span>
              <span className="inline-flex items-center gap-0.5 rounded-full bg-[#EAFCEB] px-2 py-0.5 text-xs font-semibold text-[#178E17] dark:bg-emerald-950/60 dark:text-emerald-300">
                <ArrowUpRight className="h-3.5 w-3.5 text-[#25CD25]" />
                <span className="tabular-nums">{logsThisWeek} this week</span>
              </span>
            </div>
            <p className="mt-2 text-xs text-[#737373] dark:text-[#A19E95]">
              Topics &amp; homework synced live from Supabase
            </p>
          </div>
          <div className="mt-5 pt-2">
            <button
              type="button"
              onClick={() => onSwitchTab('tracker')}
              className="text-xs font-semibold text-[#734A00] transition-colors hover:text-[#131313] dark:text-[#FFCD71] dark:hover:text-[#F5F4F0]"
            >
              View tracker →
            </button>
          </div>
        </div>

        {/* KPI 2: Notes & Resources */}
        <div className="bento-card bento-card-hover flex flex-col justify-between rounded-2xl p-5">
          <div>
            <p className="text-sm font-medium text-[#737373] dark:text-[#A19E95]">
              Notes &amp; Resources
            </p>
            <div className="mt-3 flex items-baseline gap-2.5">
              <span className="tabular-nums text-4xl font-bold tracking-tight text-[#131313] dark:text-[#F5F4F0]">
                {displayNotesTotal}
              </span>
              <span className="text-xs font-medium text-[#737373] dark:text-[#A19E95]">
                across {subjectsWithNotesCount}{' '}
                {subjectsWithNotesCount === 1 ? 'subject' : 'subjects'}
              </span>
            </div>
            <p className="mt-2 text-xs text-[#737373] dark:text-[#A19E95]">
              {isAdmin && typeof pendingNotesCount === 'number'
                ? `${pendingNotesCount} pending CR approval`
                : 'Approved module notes, slides & PYQs'}
            </p>
          </div>
          <div className="mt-5 pt-2">
            <button
              type="button"
              onClick={() => onSwitchTab('vault')}
              className="text-xs font-semibold text-[#734A00] transition-colors hover:text-[#131313] dark:text-[#FFCD71] dark:hover:text-[#F5F4F0]"
            >
              Notes vault →
            </button>
          </div>
        </div>

        {/* KPI 3: Syllabus Progress */}
        <div className="bento-card bento-card-hover flex flex-col justify-between rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-[#737373] dark:text-[#A19E95]">
              Syllabus Progress
            </p>
            <span className="font-mono text-[11px] font-medium text-[#737373] dark:text-[#A19E95]">
              {syllabusStats.completedItems}/{syllabusStats.totalItems} units
            </span>
          </div>
          <div className="mt-2">
            <SemicircleGauge percentage={syllabusStats.percentage} />
          </div>
          <div className="mt-3 pt-1">
            <button
              type="button"
              onClick={() => onSwitchTab('syllabus')}
              className="text-xs font-semibold text-[#734A00] transition-colors hover:text-[#131313] dark:text-[#FFCD71] dark:hover:text-[#F5F4F0]"
            >
              All syllabus →
            </button>
          </div>
        </div>
      </section>

      {/* ROW 2 — 2-Column Asymmetric Grid */}
      <section
        aria-label="Schedule and Activity"
        className="grid grid-cols-1 gap-4 lg:grid-cols-12"
      >
        {/* Left (6 cols) — Today's Schedule */}
        <div className="bento-card flex flex-col justify-between rounded-2xl p-5 lg:col-span-6">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div>
                <h2 className="text-base font-semibold tracking-tight text-[#131313] dark:text-[#F5F4F0]">
                  Today&apos;s Schedule
                </h2>
                <p className="text-xs text-[#737373] dark:text-[#A19E95]">
                  {todayEntry
                    ? `${todayEntry.dayName}, ${todayEntry.shortDate} · Room 101`
                    : `${todayName} · Room 101`}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <div
                  role="group"
                  aria-label="Schedule batch filter"
                  className="inline-flex rounded-xl border border-[#EFECE6] bg-[#F6F6F3] p-0.5 dark:border-[#2C2A24] dark:bg-[#161512]"
                >
                  {BATCH_OPTIONS.map((b) => {
                    const active = selectedBatch === b;
                    return (
                      <button
                        key={b}
                        type="button"
                        onClick={() => onBatchChange(b)}
                        className={`rounded-lg px-2 py-1 font-mono text-[11px] font-semibold transition-all ${
                          active
                            ? 'bg-white text-[#734A00] shadow-xs dark:bg-[#2B2316] dark:text-[#FFCD71]'
                            : 'text-[#737373] hover:text-[#131313] dark:text-[#A19E95] dark:hover:text-[#F5F4F0]'
                        }`}
                      >
                        {b === 'ALL' ? 'All' : b}
                      </button>
                    );
                  })}
                </div>

                <div className="inline-flex rounded-xl border border-[#EFECE6] bg-[#F6F6F3] p-0.5 dark:border-[#2C2A24] dark:bg-[#161512]">
                  <button
                    type="button"
                    onClick={() => setScheduleMode('today')}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-all ${
                      scheduleMode === 'today'
                        ? 'bg-[#FFF7E8] text-[#734A00] shadow-xs dark:bg-[#2B2316] dark:text-[#FFCD71]'
                        : 'text-[#737373] hover:text-[#131313] dark:text-[#A19E95] dark:hover:text-[#F5F4F0]'
                    }`}
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    onClick={() => setScheduleMode('week')}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-all ${
                      scheduleMode === 'week'
                        ? 'bg-[#FFF7E8] text-[#734A00] shadow-xs dark:bg-[#2B2316] dark:text-[#FFCD71]'
                        : 'text-[#737373] hover:text-[#131313] dark:text-[#A19E95] dark:hover:text-[#F5F4F0]'
                    }`}
                  >
                    Week
                  </button>
                </div>
              </div>
            </div>

            {/* Schedule List */}
            <div className="mt-4">
              {scheduleMode === 'today' ? (
                !todayEntry || todayEntry.slots.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-[#E8E5DF] bg-[#FBFBF9] px-4 py-8 text-center dark:border-[#322F28] dark:bg-[#161512]">
                    <Calendar className="mx-auto h-6 w-6 text-[#F5A623]" />
                    <p className="mt-2 text-sm font-semibold text-[#131313] dark:text-[#F5F4F0]">
                      {todayName} — No regular classes
                    </p>
                    <p className="mt-1 text-xs text-[#737373] dark:text-[#A19E95]">
                      Switch to Week or open the full timetable to review upcoming labs &amp; lectures.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {todayEntry.slots.map((slot) => {
                      const isHighlighted = slot.id === highlightedSlotId;
                      const isCancelled = slot.overrideStatus === 'cancelled';
                      const isModified = slot.overrideStatus === 'modified';
                      const isExtra = slot.overrideStatus === 'extra_class';

                      return (
                        <div
                          key={slot.id}
                          className={`flex items-center justify-between gap-3 rounded-2xl px-4 py-3 transition-colors ${
                            isCancelled
                              ? 'border border-rose-200 bg-[#FEE2E2]/50 dark:border-red-900/50 dark:bg-red-950/35'
                              : isHighlighted
                                ? 'bg-[#FFF7E8] dark:bg-[#2B2316]'
                                : 'border border-[#EFECE6] bg-white hover:bg-[#FBFBF9] dark:border-[#2C2A24] dark:bg-[#161512] dark:hover:bg-[#25231F]'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-[#737373] dark:text-[#A19E95]">
                                <Clock className="h-3 w-3 text-[#F5A623]" />
                                {slot.timeSlot}
                              </span>
                              {slot.subjectCode && (
                                <span className="rounded-md bg-white/85 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#734A00] ring-1 ring-[#EFECE6] dark:bg-[#1C1B18] dark:text-[#FFCD71] dark:ring-[#382D1C]">
                                  {slot.subjectCode}
                                </span>
                              )}
                              <span className="rounded-md bg-[#F6F6F3] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#737373] dark:bg-[#25231F] dark:text-[#A19E95]">
                                {slot.batch === 'ALL' ? 'ALL' : `Batch ${slot.batch}`}
                              </span>
                              {isCancelled && (
                                <span className="rounded-md bg-[#FEE2E2] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#B01212] dark:bg-red-950/60 dark:text-red-300">
                                  CANCELLED THIS WEEK
                                </span>
                              )}
                              {isModified && (
                                <span className="rounded-md bg-[#FFF7E8] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#734A00] ring-1 ring-[#FFCD71] dark:bg-amber-950/60 dark:text-amber-300 dark:ring-amber-800/50">
                                  UPDATED THIS WEEK
                                </span>
                              )}
                              {isExtra && (
                                <span className="rounded-md bg-[#DCFCE7] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#15803D] dark:bg-emerald-950/60 dark:text-emerald-300">
                                  EXTRA CLASS
                                </span>
                              )}
                            </div>

                            <p
                              className={`mt-1 truncate text-sm font-semibold ${
                                isCancelled
                                  ? 'text-[#737373] line-through dark:text-[#8A877F]'
                                  : 'text-[#131313] dark:text-[#F5F4F0]'
                              }`}
                            >
                              {slot.subject}
                            </p>

                            {slot.note && (
                              <p className="mt-0.5 text-xs text-[#734A00] dark:text-[#FFCD71]">
                                {slot.note}
                              </p>
                            )}
                          </div>

                          {slot.subjectCode && (
                            <div className="flex shrink-0 items-center gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  onNavigateToSubject('syllabus', slot.subjectCode)
                                }
                                title="Open Syllabus"
                                aria-label={`Open ${slot.subjectCode} syllabus`}
                                className="rounded-xl p-2 text-[#734A00] transition-colors hover:bg-white dark:text-[#FFCD71] dark:hover:bg-[#1C1B18]"
                              >
                                <BookOpen className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  onNavigateToSubject('vault', slot.subjectCode)
                                }
                                title="View Notes"
                                aria-label={`View ${slot.subjectCode} notes`}
                                className="rounded-xl p-2 text-[#737373] transition-colors hover:bg-white hover:text-[#131313] dark:text-[#A19E95] dark:hover:bg-[#1C1B18] dark:hover:text-[#F5F4F0]"
                              >
                                <FileText className="h-4 w-4" />
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )
              ) : (
                <div className="max-h-[290px] space-y-2 overflow-y-auto pr-1">
                  {mergedWeek.map((day) => (
                    <div
                      key={day.dateIso}
                      className={`rounded-xl border p-3 ${
                        day.isToday
                          ? 'border-[#FFCD71] bg-[#FFF7E8]/60 dark:border-[#4A3B22] dark:bg-[#2B2316]/60'
                          : 'border-[#EFECE6] bg-[#FBFBF9] dark:border-[#2C2A24] dark:bg-[#161512]'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[#131313] dark:text-[#F5F4F0]">
                          {day.dayName}{' '}
                          <span className="font-mono font-normal text-[#737373] dark:text-[#A19E95]">
                            ({day.shortDate})
                          </span>
                        </span>
                        <span className="font-mono text-[11px] text-[#737373] dark:text-[#A19E95]">
                          {day.slots.length} slots
                        </span>
                      </div>
                      {day.slots.length === 0 ? (
                        <p className="mt-1 text-xs text-[#737373] dark:text-[#A19E95]">
                          No regular classes.
                        </p>
                      ) : (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {day.slots.map((s) => (
                            <button
                              key={s.id}
                              type="button"
                              onClick={() =>
                                s.subjectCode &&
                                onNavigateToSubject('syllabus', s.subjectCode)
                              }
                              className={`rounded-lg border px-2 py-1 text-left text-[11px] transition-colors ${
                                s.overrideStatus === 'cancelled'
                                  ? 'border-rose-200 bg-[#FEE2E2] text-[#B01212] line-through dark:border-red-900/50 dark:bg-red-950/50 dark:text-red-300'
                                  : 'border-[#EFECE6] bg-white text-[#131313] hover:border-[#FFCD71] dark:border-[#2C2A24] dark:bg-[#1C1B18] dark:text-[#F5F4F0] dark:hover:border-[#F5A623]'
                              }`}
                            >
                              <span className="font-mono font-bold text-[#734A00] dark:text-[#FFCD71]">
                                {s.subjectCode || s.timeSlot}
                              </span>{' '}
                              <span className="text-[#737373] dark:text-[#A19E95]">
                                · {s.timeSlot}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="mt-4 border-t border-[#EFECE6] pt-3 dark:border-[#2C2A24]">
            <button
              type="button"
              onClick={() => onSwitchTab('timetable')}
              className="text-xs font-semibold text-[#734A00] transition-colors hover:text-[#131313] dark:text-[#FFCD71] dark:hover:text-[#F5F4F0]"
            >
              Full week timetable →
            </button>
          </div>
        </div>

        {/* Right (6 cols) — Stacked Activity Chart + 3 Mini Stat Cards */}
        <div className="flex flex-col gap-4 lg:col-span-6">
          <WeeklyActivityChart classLogs={classLogs} notesVault={notesVault} />

          <div className="grid grid-cols-3 gap-3 sm:gap-4">
            <div className="bento-card flex flex-col justify-between rounded-2xl p-4">
              <span className="text-xs font-medium text-[#737373] dark:text-[#A19E95]">
                Semester
              </span>
              <div className="mt-3">
                <p className="text-lg font-bold tracking-tight text-[#734A00] dark:text-[#FFCD71] sm:text-xl">
                  1st Sem
                </p>
                <p className="mt-0.5 font-mono text-xs font-semibold text-[#F5A623]">
                  2026–27
                </p>
              </div>
            </div>

            <div className="bento-card flex flex-col justify-between rounded-2xl p-4">
              <span className="text-xs font-medium text-[#737373] dark:text-[#A19E95]">
                Classroom
              </span>
              <div className="mt-3">
                <p className="text-lg font-bold tracking-tight text-[#734A00] dark:text-[#FFCD71] sm:text-xl">
                  Room 101
                </p>
                <p className="mt-0.5 text-xs text-[#737373] dark:text-[#A19E95]">
                  AI &amp; DS • UVCE
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={cycleBatch}
              title="Click to cycle lab batch"
              className="bento-card bento-card-hover flex flex-col justify-between rounded-2xl p-4 text-left"
            >
              <span className="text-xs font-medium text-[#737373] dark:text-[#A19E95]">
                Lab Batch
              </span>
              <div className="mt-3">
                <p className="text-lg font-bold tracking-tight text-[#734A00] dark:text-[#FFCD71] sm:text-xl">
                  {selectedBatch === 'ALL'
                    ? 'All Batches'
                    : `Batch ${selectedBatch}`}
                </p>
                <p className="mt-0.5 text-[11px] font-medium text-[#F5A623]">
                  Tap to switch
                </p>
              </div>
            </button>
          </div>
        </div>
      </section>

      {/* ROW 3 — 3-Column Bottom Grid */}
      <section
        aria-label="Announcements, Syllabus Coverage, and Shortcuts"
        className="grid grid-cols-1 gap-4 lg:grid-cols-3"
      >
        {/* Card 1 — Announcements */}
        <div className="bento-card flex flex-col justify-between rounded-2xl p-5">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold tracking-tight text-[#131313] dark:text-[#F5F4F0]">
                Announcements
              </h2>
              <span className="font-mono text-xs text-[#737373] dark:text-[#A19E95]">
                {announcements.length} active{' '}
                {announcements.length === 1 ? 'notice' : 'notices'}
              </span>
            </div>

            <div className="mt-4 space-y-2.5">
              {visibleAnnouncements.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#E8E5DF] bg-[#FBFBF9] px-4 py-8 text-center dark:border-[#322F28] dark:bg-[#161512]">
                  <Megaphone className="mx-auto h-5 w-5 text-[#F5A623]" />
                  <p className="mt-2 text-xs font-semibold text-[#131313] dark:text-[#F5F4F0]">
                    No active announcements
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#737373] dark:text-[#A19E95]">
                    Pinned notices from Supabase will appear here.
                  </p>
                </div>
              ) : (
                visibleAnnouncements.map((item, idx) => {
                  const tagStyle =
                    ANNOUNCEMENT_TAG_STYLES[item.tag] ||
                    ANNOUNCEMENT_TAG_STYLES.Notice;
                  const isFirst = idx === 0;
                  return (
                    <div
                      key={item.id}
                      className={`rounded-2xl border p-3.5 ${
                        isFirst
                          ? 'border-[#FDE6BD] bg-[#FFF7E8] dark:border-[#4A3B22] dark:bg-[#2B2316]'
                          : 'border-[#EFECE6] bg-[#FBFBF9] dark:border-[#2C2A24] dark:bg-[#161512]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold ${tagStyle}`}
                        >
                          {item.tag}
                        </span>
                        <span className="font-mono text-[11px] text-[#737373] dark:text-[#A19E95]">
                          {item.dueDate
                            ? `Due ${formatDateShort(item.dueDate)}`
                            : item.createdAt
                              ? formatDateShort(item.createdAt)
                              : 'Active'}
                        </span>
                      </div>
                      <h3 className="mt-2 text-sm font-semibold text-[#131313] dark:text-[#F5F4F0]">
                        {item.title}
                      </h3>
                      {item.description && (
                        <p className="mt-1 line-clamp-2 text-xs text-[#737373] dark:text-[#A19E95]">
                          {item.description}
                        </p>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Card 2 — Syllabus Coverage */}
        <div className="bento-card flex flex-col justify-between rounded-2xl p-5">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold tracking-tight text-[#131313] dark:text-[#F5F4F0]">
                Syllabus Coverage
              </h2>
              <span className="font-mono text-xs font-semibold text-[#734A00] dark:text-[#FFCD71]">
                {syllabusStats.percentage}% avg
              </span>
            </div>

            <div className="mt-4 space-y-2.5">
              {syllabusStats.perSubject.slice(0, 6).map((sub) => (
                <button
                  key={sub.code}
                  type="button"
                  onClick={() => onNavigateToSubject('syllabus', sub.code)}
                  className="group block w-full text-left focus:outline-none"
                >
                  <div className="relative flex h-9 items-center justify-between overflow-hidden rounded-xl border border-[#EFECE6] bg-[#FBFBF9] px-3 transition-colors group-hover:border-[#FFCD71] dark:border-[#2C2A24] dark:bg-[#161512] dark:group-hover:border-[#F5A623]">
                    <div
                      className="absolute inset-y-0 left-0 rounded-xl bg-gradient-to-r from-[#FFCD71] to-[#FFF7E8] transition-all duration-300 dark:from-[#F5A623]/75 dark:to-[#2B2316]"
                      style={{
                        width: `${Math.max(sub.percentage, sub.percentage > 0 ? 12 : 0)}%`,
                      }}
                    />
                    <span className="relative z-10 flex items-center gap-2 text-xs font-semibold text-[#131313] dark:text-[#F5F4F0]">
                      <span className="font-mono">{sub.code}</span>
                      <span className="hidden text-[#737373] dark:text-[#A19E95] sm:inline">
                        · {sub.shortName}
                      </span>
                    </span>
                    <span className="relative z-10 tabular-nums font-mono text-xs font-semibold text-[#734A00] dark:text-[#FFCD71]">
                      {sub.percentage}%
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4 pt-2">
            <button
              type="button"
              onClick={() => onSwitchTab('syllabus')}
              className="text-xs font-semibold text-[#734A00] transition-colors hover:text-[#131313] dark:text-[#FFCD71] dark:hover:text-[#F5F4F0]"
            >
              Open interactive checklist →
            </button>
          </div>
        </div>

        {/* Card 3 — Recent Notes & Shortcuts */}
        <div className="bento-card flex flex-col justify-between rounded-2xl p-5">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold tracking-tight text-[#131313] dark:text-[#F5F4F0]">
                Recent Notes &amp; Shortcuts
              </h2>
              <span className="font-mono text-xs text-[#737373] dark:text-[#A19E95]">
                Quick access
              </span>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <a
                href={BATCH_DRIVE_UPLOAD_URL}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() =>
                  onToast?.({
                    type: 'success',
                    title: 'Opening Batch 2030 Google Drive folder',
                    message: 'Please include the subject code in your file name.',
                  })
                }
                className="inline-flex items-center gap-2 rounded-xl bg-[#FFF7E8] px-3 py-2 text-sm font-medium text-[#734A00] ring-1 ring-[#FFCD71]/60 transition-colors hover:bg-[#FEEBC8] dark:bg-[#2B2316] dark:text-[#FFCD71] dark:ring-[#4A3B22] dark:hover:bg-[#382D1C]"
              >
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#FFCD71] text-[#734A00] dark:bg-[#F5A623] dark:text-[#131313]">
                  <Plus className="h-3.5 w-3.5" />
                </span>
                <span>Submit Note</span>
              </a>

              {visibleNotes.length > 0
                ? visibleNotes.map((note) => (
                    <button
                      key={note.id}
                      type="button"
                      onClick={() =>
                        onPreviewResource?.({
                          title: note.title,
                          subtitle: `${note.subjectCode} · ${note.module} · ${note.type}`,
                          subjectCode: note.subjectCode,
                          url: note.url,
                          previewUrl: note.previewUrl,
                          downloadUrl: note.downloadUrl,
                        })
                      }
                      className="inline-flex max-w-full items-center gap-2 rounded-xl bg-[#FFF7E8] px-3 py-2 text-left text-sm font-medium text-[#734A00] transition-colors hover:bg-[#FEEBC8] dark:bg-[#2B2316] dark:text-[#FFCD71] dark:hover:bg-[#382D1C]"
                    >
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#FFCD71]/70 text-[#734A00] dark:bg-[#F5A623]/30 dark:text-[#FFCD71]">
                        <FileText className="h-3 w-3" />
                      </span>
                      <span className="truncate">
                        {note.subjectCode} · {note.title}
                      </span>
                    </button>
                  ))
                : OFFICIAL_SUBJECTS_LIST.slice(0, 6).map((sub) => (
                    <button
                      key={sub.code}
                      type="button"
                      onClick={() => onNavigateToSubject('vault', sub.code)}
                      className="inline-flex items-center gap-2 rounded-xl bg-[#FFF7E8] px-3 py-2 text-sm font-medium text-[#734A00] transition-colors hover:bg-[#FEEBC8] dark:bg-[#2B2316] dark:text-[#FFCD71] dark:hover:bg-[#382D1C]"
                    >
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#FFCD71]/70 text-[#734A00] dark:bg-[#F5A623]/30 dark:text-[#FFCD71]">
                        <Plus className="h-3 w-3" />
                      </span>
                      <span>
                        <span className="font-mono text-xs font-bold">
                          {sub.code}
                        </span>{' '}
                        · {sub.shortName}
                      </span>
                    </button>
                  ))}
            </div>
          </div>

          <div className="mt-4 pt-2">
            <button
              type="button"
              onClick={() => onSwitchTab('vault')}
              className="text-xs font-semibold text-[#734A00] transition-colors hover:text-[#131313] dark:text-[#FFCD71] dark:hover:text-[#F5F4F0]"
            >
              Explore all notes →
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
