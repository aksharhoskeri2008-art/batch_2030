import React, { useMemo, useState } from 'react';
import {
  CalendarClock,
  Check,
  ChevronDown,
  Clock,
  Code2,
  Copy,
  ExternalLink,
  Eye,
  FileText,
  Filter,
  Image as ImageIcon,
  Loader2,
  Presentation,
  RotateCcw,
  Search,
  UserCheck,
} from 'lucide-react';
import {
  formatDateShort,
  formatDateTimelineHeader,
  getSubjectMap,
} from '../utils/formatters';
import { OFFICIAL_SUBJECTS_LIST } from '../data/syllabusData';

function getResourceIcon(type) {
  switch (type) {
    case 'board':
      return ImageIcon;
    case 'slides':
      return Presentation;
    case 'code':
      return Code2;
    default:
      return FileText;
  }
}

export default function ClassTrackerView({
  subjects,
  classLogs,
  totalLogsCount,
  hasMoreLogs,
  loadingMoreLogs,
  onLoadMoreLogs,
  selectedSubject,
  onSubjectChange,
  searchQuery,
  debouncedSearchQuery,
  onSearchChange,
  onToast,
  onPreviewResource,
}) {
  const [onlyWithHomework, setOnlyWithHomework] = useState(false);
  const [copiedId, setCopiedId] = useState(null);
  const displaySubjects = useMemo(
    () => (subjects.length > 0 ? subjects : OFFICIAL_SUBJECTS_LIST),
    [subjects]
  );
  const subjectMap = useMemo(
    () => getSubjectMap(displaySubjects),
    [displaySubjects]
  );

  const handleCopyForWhatsApp = async (entry, subName) => {
    const dateLabel = entry.date ? formatDateShort(entry.date) : 'Recent';
    const subjectLine = subName
      ? `${entry.subjectCode} — ${subName}`
      : entry.subjectCode;

    const lines = [
      `📚 *${subjectLine}*`,
      `📅 Date: ${dateLabel}`,
      `📝 Topic Covered: ${entry.topic}`,
    ];

    if (entry.homework) {
      lines.push(
        `📌 Homework/Deadlines: ${entry.homework}${
          entry.homeworkDue ? ` (Due ${formatDateShort(entry.homeworkDue)})` : ''
        }`
      );
    }

    const externalUrls = (entry.resources || [])
      .map((r) => r.url)
      .filter((u) => u && !u.includes('localhost'));

    if (externalUrls.length > 0) {
      lines.push(`🔗 Resource: ${externalUrls.join(' | ')}`);
    }

    const formatted = lines.join('\n');

    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(formatted);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = formatted;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }

      setCopiedId(entry.id);
      setTimeout(
        () => setCopiedId((prev) => (prev === entry.id ? null : prev)),
        2000
      );
      onToast?.({
        type: 'success',
        title: 'Copied!',
        message: 'Class summary formatted for WhatsApp.',
      });
    } catch {
      onToast?.({
        type: 'error',
        title: 'Copy failed',
        message: 'Could not access clipboard.',
      });
    }
  };

  const effectiveQuery =
    debouncedSearchQuery !== undefined ? debouncedSearchQuery : searchQuery;

  const filteredLogs = useMemo(() => {
    const q = effectiveQuery.trim().toLowerCase();
    return classLogs.filter((entry) => {
      if (selectedSubject !== 'ALL' && entry.subjectCode !== selectedSubject) {
        return false;
      }
      if (onlyWithHomework && !entry.homework) {
        return false;
      }
      if (!q) return true;
      const sub = subjectMap[entry.subjectCode];
      const subName = entry.subjectName || sub?.name || '';
      return (
        entry.topic.toLowerCase().includes(q) ||
        entry.summary.toLowerCase().includes(q) ||
        (entry.homework?.toLowerCase().includes(q) ?? false) ||
        entry.subjectCode.toLowerCase().includes(q) ||
        (entry.module?.toLowerCase().includes(q) ?? false) ||
        subName.toLowerCase().includes(q)
      );
    });
  }, [classLogs, selectedSubject, onlyWithHomework, effectiveQuery, subjectMap]);

  const groupedByDate = useMemo(() => {
    const groups = [];
    const dateMap = new Map();
    const sorted = [...filteredLogs].sort((a, b) =>
      (b.date || '').localeCompare(a.date || '')
    );
    for (const item of sorted) {
      const key = item.date || 'undated';
      if (!dateMap.has(key)) {
        const group = { date: key, entries: [] };
        dateMap.set(key, group);
        groups.push(group);
      }
      dateMap.get(key).entries.push(item);
    }
    return groups;
  }, [filteredLogs]);

  const hasActiveFilters =
    selectedSubject !== 'ALL' || onlyWithHomework || searchQuery.trim() !== '';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FDE6BD] bg-[#FFF7E8] px-3 py-1 text-xs font-semibold text-[#734A00] dark:border-[#4A3B22] dark:bg-[#2B2316] dark:text-[#FFCD71]">
            <CalendarClock className="h-3.5 w-3.5 text-[#F5A623]" />
            <span>What Was Done in Class</span>
          </span>
          <h1 className="mt-2.5 text-2xl font-bold tracking-tight text-[#131313] dark:text-[#F5F4F0] sm:text-[26px]">
            Daily Class Tracker
          </h1>
          <p className="mt-1 text-sm text-[#737373] dark:text-[#A19E95]">
            Chronological log of topics taught, resource links, and homework deadlines.
          </p>
        </div>

        <div className="tabular-nums font-mono text-xs text-[#737373] dark:text-[#A19E95]">
          Showing{' '}
          <span className="font-bold text-[#131313] dark:text-[#F5F4F0]">
            {filteredLogs.length}
          </span>{' '}
          of {totalLogsCount ?? classLogs.length} sessions
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bento-card space-y-4 rounded-2xl p-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#737373] dark:text-[#8A877F]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Filter by topic, keyword, or homework..."
              className="w-full rounded-full border border-[#E8E5DF] bg-[#FBFBF9] py-2.5 pl-10 pr-4 text-sm text-[#131313] placeholder-[#737373] focus:border-[#F5A623] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#FFF7E8] dark:border-[#322F28] dark:bg-[#161512] dark:text-[#F5F4F0] dark:placeholder-[#8A877F] dark:focus:bg-[#161512] dark:focus:ring-[#2B2316]"
            />
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex-1 md:w-56">
              <Filter className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#737373] dark:text-[#8A877F]" />
              <select
                value={selectedSubject}
                onChange={(e) => onSubjectChange(e.target.value)}
                aria-label="Filter by subject"
                className="w-full appearance-none rounded-xl border border-[#E8E5DF] bg-[#FBFBF9] py-2.5 pl-9 pr-8 text-sm text-[#131313] focus:border-[#F5A623] focus:bg-white focus:outline-none dark:border-[#322F28] dark:bg-[#161512] dark:text-[#F5F4F0] dark:focus:bg-[#161512]"
              >
                <option value="ALL">All Subjects</option>
                {displaySubjects.map((sub) => (
                  <option key={sub.id || sub.code} value={sub.code}>
                    {sub.code} — {sub.shortName}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => setOnlyWithHomework((prev) => !prev)}
              className={`whitespace-nowrap rounded-xl border px-3.5 py-2.5 text-xs font-semibold transition-all ${
                onlyWithHomework
                  ? 'border-[#FFCD71] bg-[#FFF7E8] text-[#734A00] dark:border-[#4A3B22] dark:bg-[#2B2316] dark:text-[#FFCD71]'
                  : 'border-[#EFECE6] bg-[#FBFBF9] text-[#737373] hover:text-[#131313] dark:border-[#2C2A24] dark:bg-[#161512] dark:text-[#A19E95] dark:hover:text-[#F5F4F0]'
              }`}
            >
              Homework Only
            </button>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  onSubjectChange('ALL');
                  onSearchChange('');
                  setOnlyWithHomework(false);
                }}
                title="Reset all filters"
                className="inline-flex items-center gap-1 rounded-xl border border-[#EFECE6] bg-[#FBFBF9] px-3 py-2.5 text-xs font-semibold text-[#737373] hover:text-[#131313] dark:border-[#2C2A24] dark:bg-[#161512] dark:text-[#A19E95] dark:hover:text-[#F5F4F0]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Reset</span>
              </button>
            )}
          </div>
        </div>

        {/* Subject Pills */}
        {displaySubjects.length > 0 && (
          <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5">
            <button
              type="button"
              onClick={() => onSubjectChange('ALL')}
              className={`shrink-0 rounded-full border px-3 py-1 text-xs font-semibold transition-all ${
                selectedSubject === 'ALL'
                  ? 'border-[#FFCD71] bg-[#FFF7E8] text-[#734A00] dark:border-[#4A3B22] dark:bg-[#2B2316] dark:text-[#FFCD71]'
                  : 'border-[#EFECE6] bg-[#FBFBF9] text-[#737373] hover:text-[#131313] dark:border-[#2C2A24] dark:bg-[#161512] dark:text-[#A19E95] dark:hover:text-[#F5F4F0]'
              }`}
            >
              All Subjects
            </button>
            {displaySubjects.map((sub) => {
              const active = selectedSubject === sub.code;
              return (
                <button
                  key={sub.id || sub.code}
                  type="button"
                  onClick={() => onSubjectChange(sub.code)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-all ${
                    active
                      ? 'border-[#FFCD71] bg-[#FFF7E8] text-[#734A00] dark:border-[#4A3B22] dark:bg-[#2B2316] dark:text-[#FFCD71]'
                      : 'border-[#EFECE6] bg-[#FBFBF9] text-[#737373] hover:text-[#131313] dark:border-[#2C2A24] dark:bg-[#161512] dark:text-[#A19E95] dark:hover:text-[#F5F4F0]'
                  }`}
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: sub.accentColor }}
                  />
                  <span className="font-mono">{sub.code}</span>
                  {sub.shortName && sub.shortName !== sub.code && (
                    <span className="hidden sm:inline">· {sub.shortName}</span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Empty States or Chronological Timeline */}
      {classLogs.length === 0 ? (
        <div className="bento-card flex flex-col items-center justify-center rounded-2xl border-dashed border-[#E8E5DF] px-6 py-12 text-center dark:border-[#322F28]">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#FFF7E8] text-[#F5A623] ring-1 ring-[#FFCD71]/60 dark:bg-[#2B2316] dark:text-[#FFCD71] dark:ring-[#4A3B22]">
            <CalendarClock className="h-6 w-6" />
          </div>
          <h2 className="mt-3.5 text-base font-bold text-[#131313] dark:text-[#F5F4F0]">
            No class logs recorded yet
          </h2>
          <p className="mt-1 max-w-md text-sm text-[#737373] dark:text-[#A19E95]">
            Daily lecture summaries, board photos, and homework assignments will show up here as soon as entries are added to Supabase.
          </p>
        </div>
      ) : groupedByDate.length === 0 ? (
        <div className="bento-card rounded-2xl p-10 text-center">
          <p className="text-base font-semibold text-[#131313] dark:text-[#F5F4F0]">
            No class sessions match your filters
          </p>
          <p className="mt-1 text-sm text-[#737373] dark:text-[#A19E95]">
            Try clearing your search keyword or switching to All Subjects.
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                onSubjectChange('ALL');
                onSearchChange('');
                setOnlyWithHomework(false);
              }}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#FFF7E8] px-4 py-2 text-xs font-semibold text-[#734A00] ring-1 ring-[#FFCD71] dark:bg-[#2B2316] dark:text-[#FFCD71] dark:ring-[#4A3B22]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Filters</span>
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-8">
          {groupedByDate.map((group) => (
            <div key={group.date} className="relative">
              <div className="sticky top-4 z-10 mb-4 flex items-center gap-3">
                <span className="inline-flex items-center rounded-xl border border-[#FDE6BD] bg-[#FFF7E8] px-3.5 py-1.5 font-mono text-xs font-bold text-[#734A00] shadow-xs dark:border-[#4A3B22] dark:bg-[#2B2316] dark:text-[#FFCD71]">
                  {group.date === 'undated'
                    ? 'Recent Session'
                    : formatDateTimelineHeader(group.date)}
                </span>
                <div className="h-px flex-1 bg-[#E8E5DF] dark:bg-[#2C2A24]" />
              </div>

              <div className="relative space-y-4 pl-5 sm:pl-7">
                <div className="absolute bottom-2 left-1.5 top-2 w-px bg-[#E8E5DF] dark:bg-[#2C2A24] sm:left-2.5" />

                {group.entries.map((entry) => {
                  const sub = subjectMap[entry.subjectCode];
                  const accent = entry.accentColor || sub?.accentColor || '#F5A623';
                  const subName = entry.subjectName || sub?.name || '';

                  return (
                    <div key={entry.id} className="relative">
                      <span
                        className="absolute -left-[19px] top-6 h-3 w-3 rounded-full ring-4 ring-[#F6F6F3] dark:ring-[#121210] sm:-left-[23px]"
                        style={{ backgroundColor: accent }}
                      />

                      <article className="bento-card bento-card-hover rounded-2xl p-5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-lg bg-[#FFF7E8] px-2.5 py-1 font-mono text-xs font-bold text-[#734A00] ring-1 ring-[#FDE6BD] dark:bg-[#2B2316] dark:text-[#FFCD71] dark:ring-[#4A3B22]">
                              {entry.subjectCode}
                            </span>
                            {subName && (
                              <span className="text-sm font-semibold text-[#131313] dark:text-[#F5F4F0]">
                                {subName}
                              </span>
                            )}
                            {entry.module && (
                              <span className="rounded-md border border-[#EFECE6] bg-[#F6F6F3] px-2 py-0.5 font-mono text-[11px] text-[#737373] dark:border-[#2C2A24] dark:bg-[#25231F] dark:text-[#A19E95]">
                                {entry.module}
                              </span>
                            )}
                          </div>

                          {entry.timeSlot && (
                            <span className="inline-flex items-center gap-1.5 font-mono text-xs text-[#737373] dark:text-[#A19E95]">
                              <Clock className="h-3.5 w-3.5" />
                              {entry.timeSlot}
                            </span>
                          )}
                        </div>

                        <h3 className="mt-3 text-base font-bold text-[#131313] dark:text-[#F5F4F0] sm:text-lg">
                          {entry.topic}
                        </h3>
                        {entry.summary && (
                          <p className="mt-1.5 text-sm leading-relaxed text-[#737373] dark:text-[#A19E95]">
                            {entry.summary}
                          </p>
                        )}

                        {entry.homework && (
                          <div className="mt-4 rounded-xl border border-[#FDE6BD] bg-[#FFF7E8] p-3.5 dark:border-[#4A3B22] dark:bg-[#2B2316]">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-xs font-bold uppercase tracking-wider text-[#734A00] dark:text-[#FFCD71]">
                                Homework / Submission
                              </span>
                              {entry.homeworkDue && (
                                <span className="rounded-md bg-[#FFCD71]/50 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#734A00] dark:bg-[#F5A623]/25 dark:text-[#FFCD71]">
                                  Due {formatDateShort(entry.homeworkDue)}
                                </span>
                              )}
                            </div>
                            <p className="mt-1 text-sm text-[#131313] dark:text-[#F5F4F0]">
                              {entry.homework}
                            </p>
                          </div>
                        )}

                        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#EFECE6] pt-3.5 dark:border-[#2C2A24]">
                          <span className="inline-flex items-center gap-1.5 text-xs text-[#737373] dark:text-[#A19E95]">
                            <UserCheck className="h-3.5 w-3.5" />
                            Logged by {entry.loggedBy}
                          </span>

                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleCopyForWhatsApp(entry, subName)}
                              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-[#EAFCEB] px-3 py-1.5 text-xs font-semibold text-[#178E17] transition-all hover:bg-emerald-100 dark:border-emerald-800/50 dark:bg-emerald-950/50 dark:text-emerald-300 dark:hover:bg-emerald-950"
                            >
                              {copiedId === entry.id ? (
                                <Check className="h-3.5 w-3.5 text-[#25CD25]" />
                              ) : (
                                <Copy className="h-3.5 w-3.5 text-[#25CD25]" />
                              )}
                              <span>
                                {copiedId === entry.id ? 'Copied!' : 'Copy for WhatsApp'}
                              </span>
                            </button>

                            {entry.resources.map((res) => {
                              const ResIcon = getResourceIcon(res.type);
                              return (
                                <div
                                  key={`${entry.id}-${res.label}`}
                                  className="inline-flex items-center overflow-hidden rounded-xl border border-[#EFECE6] bg-[#FBFBF9] dark:border-[#2C2A24] dark:bg-[#161512]"
                                >
                                  {onPreviewResource ? (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onPreviewResource({
                                          title: `${entry.subjectCode} — ${entry.topic}`,
                                          subtitle: `${formatDateShort(entry.date)} · ${res.label}`,
                                          subjectCode: entry.subjectCode,
                                          url: res.url,
                                        })
                                      }
                                      title="View in ClassHub"
                                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#734A00] transition-colors hover:bg-[#FFF7E8] dark:text-[#FFCD71] dark:hover:bg-[#2B2316]"
                                    >
                                      <ResIcon className="h-3.5 w-3.5 text-[#F5A623]" />
                                      <span>{res.label}</span>
                                      <Eye className="h-3 w-3 opacity-80" />
                                    </button>
                                  ) : (
                                    <a
                                      href={res.url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#734A00] transition-colors hover:bg-[#FFF7E8] dark:text-[#FFCD71] dark:hover:bg-[#2B2316]"
                                    >
                                      <ResIcon className="h-3.5 w-3.5 text-[#F5A623]" />
                                      <span>{res.label}</span>
                                      <ExternalLink className="h-3 w-3 opacity-75" />
                                    </a>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </article>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}

          {hasMoreLogs && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={onLoadMoreLogs}
                disabled={loadingMoreLogs}
                className="inline-flex items-center gap-2 rounded-xl border border-[#EFECE6] bg-white px-5 py-2.5 text-xs font-semibold text-[#131313] shadow-xs transition-all hover:border-[#FFCD71] hover:bg-[#FFF7E8] disabled:opacity-60 dark:border-[#2C2A24] dark:bg-[#1C1B18] dark:text-[#F5F4F0] dark:hover:border-[#F5A623] dark:hover:bg-[#2B2316]"
              >
                {loadingMoreLogs ? (
                  <Loader2 className="h-4 w-4 animate-spin text-[#F5A623]" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-[#F5A623]" />
                )}
                <span>{loadingMoreLogs ? 'Loading...' : 'Load More Classes'}</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
