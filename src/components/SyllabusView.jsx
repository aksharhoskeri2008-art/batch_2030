import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  BookMarked,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Eye,
  FileText,
  GraduationCap,
  Info,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import {
  OFFICIAL_SUBJECTS_LIST,
  SYLLABUS_DATA,
} from '../data/syllabusData';
import {
  MATERIAL_TYPE_STYLES,
  SYLLABUS_PROGRESS_STORAGE_KEY,
  formatDateShort,
  readSyllabusProgressMap,
} from '../utils/formatters';

export default function SyllabusView({
  selectedCode,
  onSelectCode,
  notesVault = [],
  onNavigateToSubject,
  onProgressChange,
  onPreviewResource,
}) {
  const activeCode = SYLLABUS_DATA[selectedCode]
    ? selectedCode
    : OFFICIAL_SUBJECTS_LIST[0].code;
  const subject = SYLLABUS_DATA[activeCode];

  const [completedMap, setCompletedMap] = useState(readSyllabusProgressMap);
  const [expandedIds, setExpandedIds] = useState(() => {
    const initial = {};
    for (const m of subject.modules || []) {
      initial[m.id] = true;
    }
    return initial;
  });

  useEffect(() => {
    const next = {};
    for (const m of subject.modules || []) {
      next[m.id] = true;
    }
    setExpandedIds(next);
  }, [activeCode, subject.modules]);

  const persistProgress = (nextMap) => {
    setCompletedMap(nextMap);
    try {
      window.localStorage.setItem(
        SYLLABUS_PROGRESS_STORAGE_KEY,
        JSON.stringify(nextMap)
      );
    } catch {
      // Ignore storage quota errors
    }
    onProgressChange?.();
  };

  const toggleModuleCompleted = (moduleId) => {
    const next = { ...completedMap };
    if (next[moduleId]) {
      delete next[moduleId];
    } else {
      next[moduleId] = true;
    }
    persistProgress(next);
  };

  const toggleModuleExpanded = (moduleId) => {
    setExpandedIds((prev) => ({ ...prev, [moduleId]: !prev[moduleId] }));
  };

  const setAllExpanded = (expanded) => {
    const next = {};
    for (const m of subject.modules || []) {
      next[m.id] = expanded;
    }
    setExpandedIds(next);
  };

  const modules = subject.modules || [];
  const completedCount = useMemo(
    () => modules.filter((m) => Boolean(completedMap[m.id])).length,
    [modules, completedMap]
  );
  const progressPct =
    modules.length > 0 ? Math.round((completedCount / modules.length) * 100) : 0;

  const resetSubjectProgress = () => {
    const next = { ...completedMap };
    for (const m of modules) {
      delete next[m.id];
    }
    persistProgress(next);
  };

  const relatedNotes = useMemo(
    () =>
      notesVault.filter(
        (n) => n.subjectCode?.toUpperCase() === activeCode.toUpperCase()
      ),
    [notesVault, activeCode]
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FDE6BD] bg-[#FFF7E8] px-3 py-1 text-xs font-semibold text-[#734A00] dark:border-[#4A3B22] dark:bg-[#2B2316] dark:text-[#FFCD71]">
          <BookOpen className="h-3.5 w-3.5 text-[#F5A623]" />
          <span>UVCE · 1st Sem B.Tech AI &amp; DS</span>
        </span>
        <h1 className="mt-2.5 text-2xl font-bold tracking-tight text-[#131313] dark:text-[#F5F4F0] sm:text-[26px]">
          Official Syllabus &amp; Study Tracker
        </h1>
        <p className="mt-1 text-sm text-[#737373] dark:text-[#A19E95]">
          Browse module breakdowns, lab experiments, textbooks, and track your personal study progress.
        </p>
      </div>

      {/* Subject Code Selector Pills */}
      <div className="bento-card rounded-2xl p-3.5">
        <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5">
          {OFFICIAL_SUBJECTS_LIST.map((sub) => {
            const isActive = sub.code === activeCode;
            const subMods = sub.modules || [];
            const subDone = subMods.filter((m) => completedMap[m.id]).length;

            return (
              <button
                key={sub.code}
                type="button"
                onClick={() => onSelectCode(sub.code)}
                className={`inline-flex shrink-0 items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-all ${
                  isActive
                    ? 'border-[#FFCD71] bg-[#FFF7E8] text-[#734A00] shadow-xs dark:border-[#4A3B22] dark:bg-[#2B2316] dark:text-[#FFCD71]'
                    : 'border-[#EFECE6] bg-[#FBFBF9] text-[#737373] hover:border-[#E2DDD2] hover:text-[#131313] dark:border-[#2C2A24] dark:bg-[#161512] dark:text-[#A19E95] dark:hover:border-[#3D3930] dark:hover:text-[#F5F4F0]'
                }`}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: sub.accentColor }}
                />
                <span className="font-mono font-bold">{sub.code}</span>
                <span className="hidden sm:inline">· {sub.shortName}</span>
                {subMods.length > 0 && subDone > 0 && (
                  <span className="rounded-md bg-[#EAFCEB] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#178E17] dark:bg-emerald-950/60 dark:text-emerald-300">
                    {subDone}/{subMods.length}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Subject Summary Card */}
      <section className="bento-card relative overflow-hidden rounded-2xl p-5 sm:p-6">
        <div
          className="absolute inset-y-0 left-0 w-1.5"
          style={{ backgroundColor: '#F5A623' }}
        />

        <div className="flex flex-col justify-between gap-5 pl-2 lg:flex-row lg:items-start">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-lg bg-[#FFF7E8] px-2.5 py-1 font-mono text-xs font-bold text-[#734A00] ring-1 ring-[#FDE6BD] dark:bg-[#2B2316] dark:text-[#FFCD71] dark:ring-[#4A3B22]">
                {subject.code}
              </span>

              {subject.badge && (
                <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-[#EAFCEB] px-2.5 py-1 font-mono text-[11px] font-bold text-[#178E17] dark:border-emerald-800/50 dark:bg-emerald-950/60 dark:text-emerald-300">
                  <Sparkles className="h-3 w-3 text-[#25CD25]" />
                  {subject.badge}
                </span>
              )}

              {subject.credits !== null && (
                <span className="inline-flex items-center gap-1 rounded-lg border border-[#FDE6BD] bg-[#FFF7E8] px-2.5 py-1 font-mono text-xs font-semibold text-[#734A00] dark:border-[#4A3B22] dark:bg-[#2B2316] dark:text-[#FFCD71]">
                  <Award className="h-3.5 w-3.5 text-[#F5A623]" />
                  {subject.credits} Credits
                </span>
              )}

              {subject.hours && (
                <span className="inline-flex items-center gap-1 rounded-lg border border-[#FDE6BD] bg-[#FFF7E8] px-2.5 py-1 font-mono text-xs font-semibold text-[#734A00] dark:border-[#4A3B22] dark:bg-[#2B2316] dark:text-[#FFCD71]">
                  <Clock className="h-3.5 w-3.5 text-[#F5A623]" />
                  {subject.hours}
                </span>
              )}

              {subject.caMarks !== null && subject.seeMarks !== null && (
                <span className="rounded-lg border border-[#FDE6BD] bg-[#FFF7E8] px-2.5 py-1 font-mono text-xs font-semibold text-[#734A00] dark:border-[#4A3B22] dark:bg-[#2B2316] dark:text-[#FFCD71]">
                  CA: {subject.caMarks} · SEE: {subject.seeMarks}
                </span>
              )}
            </div>

            <h2 className="text-xl font-bold tracking-tight text-[#131313] dark:text-[#F5F4F0] sm:text-2xl">
              {subject.name}
            </h2>

            {subject.faculty && (
              <div className="flex items-center gap-1.5 text-xs text-[#737373] dark:text-[#A19E95]">
                <GraduationCap className="h-4 w-4" />
                <span>Faculty: {subject.faculty}</span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onNavigateToSubject('tracker', subject.code)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#EFECE6] bg-[#FBFBF9] px-3.5 py-2 text-xs font-semibold text-[#131313] transition-colors hover:border-[#FFCD71] hover:bg-[#FFF7E8] dark:border-[#2C2A24] dark:bg-[#161512] dark:text-[#F5F4F0] dark:hover:border-[#F5A623] dark:hover:bg-[#2B2316]"
            >
              <CalendarDays className="h-3.5 w-3.5 text-[#F5A623]" />
              <span>Class Logs</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateToSubject('vault', subject.code)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#EFECE6] bg-[#FBFBF9] px-3.5 py-2 text-xs font-semibold text-[#131313] transition-colors hover:border-[#FFCD71] hover:bg-[#FFF7E8] dark:border-[#2C2A24] dark:bg-[#161512] dark:text-[#F5F4F0] dark:hover:border-[#F5A623] dark:hover:bg-[#2B2316]"
            >
              <BookMarked className="h-3.5 w-3.5 text-[#734A00] dark:text-[#FFCD71]" />
              <span>Notes Vault ({relatedNotes.length})</span>
            </button>
          </div>
        </div>

        {/* Personal Progress Bar */}
        {modules.length > 0 && (
          <div className="mt-5 border-t border-[#EFECE6] pt-4 pl-2 dark:border-[#2C2A24]">
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-[#131313] dark:text-[#F5F4F0]">
                Personal Study Progress:{' '}
                <span className="tabular-nums font-mono text-[#734A00] dark:text-[#FFCD71]">
                  {completedCount} / {modules.length}
                </span>{' '}
                completed ({progressPct}%)
              </span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setAllExpanded(true)}
                  className="text-xs font-semibold text-[#734A00] hover:text-[#131313] dark:text-[#FFCD71] dark:hover:text-[#F5F4F0]"
                >
                  Expand All
                </button>
                <span className="text-[#D6D1C7] dark:text-[#3D3930]">·</span>
                <button
                  type="button"
                  onClick={() => setAllExpanded(false)}
                  className="text-xs font-medium text-[#737373] hover:text-[#131313] dark:text-[#A19E95] dark:hover:text-[#F5F4F0]"
                >
                  Collapse All
                </button>
                {completedCount > 0 && (
                  <>
                    <span className="text-[#D6D1C7] dark:text-[#3D3930]">·</span>
                    <button
                      type="button"
                      onClick={resetSubjectProgress}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#B01212] hover:underline dark:text-[#F87171]"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>Reset</span>
                    </button>
                  </>
                )}
              </div>
            </div>

            <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#FFF5E0] dark:bg-[#2C2820]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#FFCD71] to-[#F5A623] transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        )}
      </section>

      {/* Modules / Units / Lab Programs List OR Placeholder Notice */}
      {subject.placeholderNote ? (
        <div className="bento-card flex items-start gap-3 rounded-2xl border-[#FDE6BD] bg-[#FFF7E8] p-5 dark:border-[#4A3B22] dark:bg-[#2B2316]">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-[#F5A623]" />
          <div>
            <h3 className="text-sm font-bold text-[#734A00] dark:text-[#FFCD71]">
              Syllabus Pending Upload
            </h3>
            <p className="mt-1 text-sm text-[#131313] dark:text-[#F5F4F0]">
              {subject.placeholderNote}
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {modules.map((mod) => {
            const isExpanded = Boolean(expandedIds[mod.id]);
            const isChecked = Boolean(completedMap[mod.id]);

            return (
              <div
                key={mod.id}
                className={`bento-card overflow-hidden rounded-2xl transition-colors ${
                  isChecked
                    ? 'border-[#FFCD71] bg-[#FFF7E8]/45 dark:border-[#4A3B22] dark:bg-[#2B2316]/45'
                    : ''
                }`}
              >
                <div className="flex items-center justify-between gap-3 p-4 sm:px-5">
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <input
                      type="checkbox"
                      id={`chk-${mod.id}`}
                      checked={isChecked}
                      onChange={() => toggleModuleCompleted(mod.id)}
                      aria-label={`Mark ${mod.label} as studied`}
                      className="h-4 w-4 shrink-0 cursor-pointer rounded border-[#D6D1C7] accent-[#F5A623] dark:border-[#4A3B22]"
                    />

                    <button
                      type="button"
                      onClick={() => toggleModuleExpanded(mod.id)}
                      className="flex min-w-0 flex-1 items-center justify-between gap-3 text-left focus:outline-none"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-md bg-[#FFF7E8] px-2 py-0.5 font-mono text-[11px] font-bold text-[#734A00] ring-1 ring-[#FDE6BD] dark:bg-[#2B2316] dark:text-[#FFCD71] dark:ring-[#4A3B22]">
                            {mod.label}
                          </span>
                          {mod.hours && (
                            <span className="font-mono text-[11px] text-[#737373] dark:text-[#A19E95]">
                              {mod.hours}
                            </span>
                          )}
                          {isChecked && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-[#EAFCEB] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#178E17] dark:bg-emerald-950/60 dark:text-emerald-300">
                              <CheckCircle2 className="h-3 w-3 text-[#25CD25]" />
                              STUDIED
                            </span>
                          )}
                        </div>
                        <h3
                          className={`mt-1.5 text-sm font-bold sm:text-base ${
                            isChecked
                              ? 'text-[#734A00] dark:text-[#FFCD71]'
                              : 'text-[#131313] dark:text-[#F5F4F0]'
                          }`}
                        >
                          {mod.title}
                        </h3>
                      </div>

                      {isExpanded ? (
                        <ChevronDown className="h-4 w-4 shrink-0 text-[#737373] dark:text-[#A19E95]" />
                      ) : (
                        <ChevronRight className="h-4 w-4 shrink-0 text-[#737373] dark:text-[#A19E95]" />
                      )}
                    </button>
                  </div>
                </div>

                {isExpanded && mod.topics?.length > 0 && (
                  <div className="border-t border-[#EFECE6] bg-[#FBFBF9] px-5 py-3.5 pl-12 dark:border-[#2C2A24] dark:bg-[#161512]">
                    <ul className="space-y-1.5 text-xs leading-relaxed text-[#131313] dark:text-[#F5F4F0] sm:text-sm">
                      {mod.topics.map((topic, idx) => (
                        <li key={idx} className="flex items-start gap-2.5">
                          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#F5A623]" />
                          <span>{topic}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Textbooks */}
      {subject.textbooks?.length > 0 && (
        <section className="bento-card rounded-2xl p-5">
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-[#F5A623]" />
            <h3 className="text-sm font-bold text-[#131313] dark:text-[#F5F4F0]">
              Recommended Textbooks &amp; References
            </h3>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {subject.textbooks.map((book) => (
              <span
                key={book}
                className="rounded-xl border border-[#EFECE6] bg-[#FBFBF9] px-3 py-1.5 text-xs font-medium text-[#131313] dark:border-[#2C2A24] dark:bg-[#161512] dark:text-[#F5F4F0]"
              >
                {book}
              </span>
            ))}
          </div>
        </section>
      )}

      {/* Related Approved Notes */}
      <section className="bento-card rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[#131313] dark:text-[#F5F4F0]">
              Approved Notes &amp; PYQs for {subject.code}
            </h3>
            <p className="text-xs text-[#737373] dark:text-[#A19E95]">
              Verified resources from Notes Vault matching this subject
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateToSubject('vault', subject.code)}
            className="text-xs font-semibold text-[#734A00] hover:text-[#131313] dark:text-[#FFCD71] dark:hover:text-[#F5F4F0]"
          >
            Open in Notes Vault →
          </button>
        </div>

        {relatedNotes.length === 0 ? (
          <p className="mt-3 rounded-xl border border-dashed border-[#E8E5DF] bg-[#FBFBF9] p-4 text-center text-xs text-[#737373] dark:border-[#322F28] dark:bg-[#161512] dark:text-[#A19E95]">
            No approved notes uploaded for {subject.code} yet.
          </p>
        ) : (
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {relatedNotes.map((note) => (
              <div
                key={note.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-[#EFECE6] bg-[#FBFBF9] p-3.5 dark:border-[#2C2A24] dark:bg-[#161512]"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
                        MATERIAL_TYPE_STYLES[note.type] ||
                        MATERIAL_TYPE_STYLES.Notes
                      }`}
                    >
                      {note.type}
                    </span>
                    <span className="font-mono text-[10px] text-[#737373] dark:text-[#A19E95]">
                      {note.module || 'General'}
                    </span>
                    {note.uploadedAt && (
                      <span className="font-mono text-[10px] text-[#737373] dark:text-[#A19E95]">
                        · {formatDateShort(note.uploadedAt)}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 truncate text-xs font-bold text-[#131313] dark:text-[#F5F4F0] sm:text-sm">
                    {note.title}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      onPreviewResource?.({
                        title: note.title,
                        subtitle: `${note.subjectCode} · ${note.module || 'General'} · ${note.type}`,
                        subjectCode: note.subjectCode,
                        url: note.url,
                        previewUrl: note.previewUrl,
                        downloadUrl: note.downloadUrl,
                      })
                    }
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#FFF7E8] px-2.5 py-1.5 text-xs font-semibold text-[#734A00] ring-1 ring-[#FFCD71]/60 hover:bg-[#FEEBC8] dark:bg-[#2B2316] dark:text-[#FFCD71] dark:ring-[#4A3B22] dark:hover:bg-[#382D1C]"
                  >
                    <Eye className="h-3 w-3 text-[#F5A623]" />
                    <span>View / Read</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
