import React, { useMemo, useState } from 'react';
import {
  BadgeCheck,
  ChevronDown,
  ExternalLink,
  Eye,
  FolderKanban,
  Loader2,
  Plus,
  RotateCcw,
  Search,
  UploadCloud,
  User,
} from 'lucide-react';
import {
  formatDateShort,
  getSubjectMap,
  MATERIAL_TYPE_STYLES,
} from '../utils/formatters';
import { OFFICIAL_SUBJECTS_LIST } from '../data/syllabusData';
import {
  getUploadFolderUrl,
  SUBJECT_DRIVE_FOLDERS,
} from '../config/links';

const DEFAULT_MODULES = ['Mod 1', 'Mod 2', 'Mod 3', 'Mod 4', 'Mod 5', 'Mod 6'];
const DEFAULT_MATERIAL_TYPES = [
  'Notes',
  'Slides',
  'PYQ',
  'Lab',
  'Important Qs',
];

export default function NotesVaultView({
  subjects,
  notesVault,
  totalNotesCount,
  hasMoreNotes,
  loadingMoreNotes,
  onLoadMoreNotes,
  selectedSubject,
  onSubjectChange,
  searchQuery,
  debouncedSearchQuery,
  onSearchChange,
  onToast,
  onPreviewResource,
}) {
  const activeUploadUrl = getUploadFolderUrl(selectedSubject);
  const isSubjectFolder =
    selectedSubject !== 'ALL' && Boolean(SUBJECT_DRIVE_FOLDERS[selectedSubject]);

  const handleDriveUploadClick = () => {
    onToast?.({
      type: 'success',
      title: isSubjectFolder
        ? `Opening ${selectedSubject} Google Drive folder`
        : 'Opening Batch 2030 Google Drive folder',
      message: 'Please include the subject code in your file name.',
    });
  };

  const handleOpenInAppPreview = (item) => {
    onPreviewResource?.({
      title: item.title,
      subtitle: `${item.subjectCode} · ${item.module} · ${item.type}`,
      subjectCode: item.subjectCode,
      url: item.url,
      previewUrl: item.previewUrl,
      downloadUrl: item.downloadUrl,
    });
  };
  const [selectedModule, setSelectedModule] = useState('ALL');
  const [selectedType, setSelectedType] = useState('ALL');

  const displaySubjects = useMemo(
    () => (subjects.length > 0 ? subjects : OFFICIAL_SUBJECTS_LIST),
    [subjects]
  );
  const subjectMap = useMemo(
    () => getSubjectMap(displaySubjects),
    [displaySubjects]
  );

  const effectiveQuery =
    debouncedSearchQuery !== undefined ? debouncedSearchQuery : searchQuery;

  const filteredNotes = useMemo(() => {
    const q = effectiveQuery.trim().toLowerCase();
    return notesVault.filter((item) => {
      if (selectedSubject !== 'ALL' && item.subjectCode !== selectedSubject) {
        return false;
      }
      if (selectedModule !== 'ALL' && item.module !== selectedModule) {
        return false;
      }
      if (selectedType !== 'ALL' && item.type !== selectedType) {
        return false;
      }
      if (!q) return true;
      const sub = subjectMap[item.subjectCode];
      const subName = item.subjectName || sub?.name || '';
      return (
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.uploader.toLowerCase().includes(q) ||
        item.subjectCode.toLowerCase().includes(q) ||
        item.module.toLowerCase().includes(q) ||
        item.type.toLowerCase().includes(q) ||
        subName.toLowerCase().includes(q)
      );
    });
  }, [
    notesVault,
    selectedSubject,
    selectedModule,
    selectedType,
    effectiveQuery,
    subjectMap,
  ]);

  const hasActiveFilters =
    selectedSubject !== 'ALL' ||
    selectedModule !== 'ALL' ||
    selectedType !== 'ALL' ||
    searchQuery.trim() !== '';

  const resetFilters = () => {
    onSubjectChange('ALL');
    setSelectedModule('ALL');
    setSelectedType('ALL');
    onSearchChange('');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FDE6BD] bg-[#FFF7E8] px-3 py-1 text-xs font-semibold text-[#734A00] dark:border-[#4A3B22] dark:bg-[#2B2316] dark:text-[#FFCD71]">
            <FolderKanban className="h-3.5 w-3.5 text-[#F5A623]" />
            <span>Curated Study Material</span>
          </span>
          <h1 className="mt-2.5 text-2xl font-bold tracking-tight text-[#131313] dark:text-[#F5F4F0] sm:text-[26px]">
            Notes &amp; PYQ Vault
          </h1>
          <p className="mt-1 text-sm text-[#737373] dark:text-[#A19E95]">
            Approved module-wise notes, faculty slides, lab manuals, and previous-year papers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="tabular-nums font-mono text-xs text-[#737373] dark:text-[#A19E95]">
            <strong className="text-[#131313] dark:text-[#F5F4F0]">
              {filteredNotes.length}
            </strong>{' '}
            of {totalNotesCount ?? notesVault.length} approved resources
          </div>
          <a
            href={activeUploadUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={handleDriveUploadClick}
            className="inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#131313] px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition-all hover:bg-[#2A2A2A] dark:bg-[#FFCD71] dark:text-[#131313] dark:hover:bg-[#F5A623]"
          >
            <Plus className="h-4 w-4 text-[#FFCD71] dark:text-[#131313]" />
            <span>Submit Note</span>
          </a>
        </div>
      </div>

      {/* Helpful Google Drive Upload Callout Banner */}
      <div className="flex flex-col justify-between gap-3 rounded-2xl border border-[#EFECE6] bg-[#FFF7E8] p-4 transition-colors duration-200 dark:border-[#2C2A24] dark:bg-[#2B2316] sm:flex-row sm:items-center sm:px-5">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FFCD71]/70 text-[#734A00] dark:bg-[#F5A623]/25 dark:text-[#FFCD71]">
            <UploadCloud className="h-4 w-4" />
          </div>
          <p className="text-xs leading-relaxed text-[#734A00] dark:text-[#F5F4F0] sm:text-sm">
            {isSubjectFolder
              ? `Uploading for ${selectedSubject}? Drop your PDFs directly into our ${selectedSubject} Google Drive folder — they will sync automatically here.`
              : 'Have notes or PYQs to share? Upload your PDFs directly to our Batch Google Drive folder — admins will review and publish them here.'}
          </p>
        </div>

        <a
          href={activeUploadUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={handleDriveUploadClick}
          className="inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#131313] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#2A2A2A] dark:bg-[#FFCD71] dark:text-[#131313] dark:hover:bg-[#F5A623]"
        >
          <span>
            {isSubjectFolder ? `Upload to ${selectedSubject} Drive` : 'Upload to Google Drive'}
          </span>
          <ExternalLink className="h-3.5 w-3.5 text-[#FFCD71] dark:text-[#131313]" />
        </a>
      </div>

      {/* Filters Panel */}
      <div className="bento-card space-y-4 rounded-2xl p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#737373] dark:text-[#8A877F]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search notes, PYQs, uploaders, or topics..."
              className="w-full rounded-full border border-[#E8E5DF] bg-[#FBFBF9] py-2.5 pl-10 pr-4 text-sm text-[#131313] placeholder-[#737373] focus:border-[#F5A623] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#FFF7E8] dark:border-[#322F28] dark:bg-[#161512] dark:text-[#F5F4F0] dark:placeholder-[#8A877F] dark:focus:bg-[#161512] dark:focus:ring-[#2B2316]"
            />
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#EFECE6] bg-[#FBFBF9] px-3.5 py-2.5 text-xs font-semibold text-[#737373] hover:text-[#131313] dark:border-[#2C2A24] dark:bg-[#161512] dark:text-[#A19E95] dark:hover:text-[#F5F4F0]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Filters</span>
            </button>
          )}
        </div>

        {/* Subject Pills */}
        {displaySubjects.length > 0 && (
          <div className="space-y-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#737373] dark:text-[#A19E95]">
              Subject
            </span>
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
          </div>
        )}

        {/* Module & Material Type Pills */}
        <div className="grid gap-4 pt-1 lg:grid-cols-2">
          <div className="space-y-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#737373] dark:text-[#A19E95]">
              Module
            </span>
            <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
              <button
                type="button"
                onClick={() => setSelectedModule('ALL')}
                className={`shrink-0 rounded-lg border px-2.5 py-1 font-mono text-xs font-semibold transition-all ${
                  selectedModule === 'ALL'
                    ? 'border-[#FFCD71] bg-[#FFF7E8] text-[#734A00] dark:border-[#4A3B22] dark:bg-[#2B2316] dark:text-[#FFCD71]'
                    : 'border-[#EFECE6] bg-[#FBFBF9] text-[#737373] hover:text-[#131313] dark:border-[#2C2A24] dark:bg-[#161512] dark:text-[#A19E95] dark:hover:text-[#F5F4F0]'
                }`}
              >
                All
              </button>
              {DEFAULT_MODULES.map((mod) => (
                <button
                  key={mod}
                  type="button"
                  onClick={() => setSelectedModule(mod)}
                  className={`shrink-0 rounded-lg border px-2.5 py-1 font-mono text-xs font-semibold transition-all ${
                    selectedModule === mod
                      ? 'border-[#FFCD71] bg-[#FFF7E8] text-[#734A00] dark:border-[#4A3B22] dark:bg-[#2B2316] dark:text-[#FFCD71]'
                      : 'border-[#EFECE6] bg-[#FBFBF9] text-[#737373] hover:text-[#131313] dark:border-[#2C2A24] dark:bg-[#161512] dark:text-[#A19E95] dark:hover:text-[#F5F4F0]'
                  }`}
                >
                  {mod}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#737373] dark:text-[#A19E95]">
              Material Type
            </span>
            <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
              <button
                type="button"
                onClick={() => setSelectedType('ALL')}
                className={`shrink-0 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-all ${
                  selectedType === 'ALL'
                    ? 'border-[#FFCD71] bg-[#FFF7E8] text-[#734A00] dark:border-[#4A3B22] dark:bg-[#2B2316] dark:text-[#FFCD71]'
                    : 'border-[#EFECE6] bg-[#FBFBF9] text-[#737373] hover:text-[#131313] dark:border-[#2C2A24] dark:bg-[#161512] dark:text-[#A19E95] dark:hover:text-[#F5F4F0]'
                }`}
              >
                All Types
              </button>
              {DEFAULT_MATERIAL_TYPES.map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setSelectedType(type)}
                  className={`shrink-0 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-all ${
                    selectedType === type
                      ? MATERIAL_TYPE_STYLES[type]
                      : 'border-[#EFECE6] bg-[#FBFBF9] text-[#737373] hover:text-[#131313] dark:border-[#2C2A24] dark:bg-[#161512] dark:text-[#A19E95] dark:hover:text-[#F5F4F0]'
                  }`}
                >
                  {type}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Empty States or Resource Cards Grid */}
      {notesVault.length === 0 ? (
        <div className="bento-card flex flex-col items-center justify-center rounded-2xl border-dashed border-[#E8E5DF] px-6 py-12 text-center dark:border-[#322F28]">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#FFF7E8] text-[#F5A623] ring-1 ring-[#FFCD71]/60 dark:bg-[#2B2316] dark:text-[#FFCD71] dark:ring-[#4A3B22]">
            <FolderKanban className="h-6 w-6" />
          </div>
          <h2 className="mt-3.5 text-base font-bold text-[#131313] dark:text-[#F5F4F0]">
            No approved notes yet
          </h2>
          <p className="mt-1 max-w-md text-sm text-[#737373] dark:text-[#A19E95]">
            Approved module notes, lecture slides, lab manuals, and PYQs from Supabase and Google Drive will appear here once uploaded.
          </p>
        </div>
      ) : filteredNotes.length === 0 ? (
        <div className="bento-card rounded-2xl p-10 text-center">
          <p className="text-base font-semibold text-[#131313] dark:text-[#F5F4F0]">
            No matching study resources found
          </p>
          <p className="mt-1 text-sm text-[#737373] dark:text-[#A19E95]">
            Try another module, material type, or reset filters.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#FFF7E8] px-4 py-2 text-xs font-semibold text-[#734A00] ring-1 ring-[#FFCD71] dark:bg-[#2B2316] dark:text-[#FFCD71] dark:ring-[#4A3B22]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset Filters</span>
          </button>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredNotes.map((item) => {
            const typeBadgeStyle =
              MATERIAL_TYPE_STYLES[item.type] || MATERIAL_TYPE_STYLES.Notes;

            return (
              <article
                key={item.id}
                role="button"
                tabIndex={0}
                onClick={() => handleOpenInAppPreview(item)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleOpenInAppPreview(item);
                  }
                }}
                className="bento-card bento-card-hover flex cursor-pointer flex-col justify-between rounded-2xl p-5 text-left focus:outline-none focus:ring-2 focus:ring-[#F5A623]"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${typeBadgeStyle}`}
                      >
                        {item.type}
                      </span>
                      <span className="rounded-md border border-[#EFECE6] bg-[#F6F6F3] px-2 py-0.5 font-mono text-[11px] font-medium text-[#737373] dark:border-[#2C2A24] dark:bg-[#25231F] dark:text-[#A19E95]">
                        {item.module}
                      </span>
                    </div>

                    <span className="rounded-md bg-[#FFF7E8] px-2 py-0.5 font-mono text-[11px] font-bold text-[#734A00] ring-1 ring-[#FDE6BD] dark:bg-[#2B2316] dark:text-[#FFCD71] dark:ring-[#4A3B22]">
                      {item.subjectCode}
                    </span>
                  </div>

                  <h3 className="mt-3 text-base font-bold leading-snug text-[#131313] dark:text-[#F5F4F0]">
                    {item.title}
                  </h3>
                  {item.description && (
                    <p className="mt-1.5 text-xs leading-relaxed text-[#737373] dark:text-[#A19E95]">
                      {item.description}
                    </p>
                  )}
                </div>

                <div className="mt-4 space-y-3 border-t border-[#EFECE6] pt-3.5 dark:border-[#2C2A24]">
                  <div className="flex items-center justify-between text-xs text-[#737373] dark:text-[#A19E95]">
                    <span className="inline-flex items-center gap-1.5 truncate">
                      <User className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{item.uploader}</span>
                      {item.verified && (
                        <BadgeCheck
                          title="Approved resource"
                          className="h-3.5 w-3.5 shrink-0 text-[#25CD25]"
                        />
                      )}
                    </span>
                    {item.uploadedAt && (
                      <span className="shrink-0 font-mono text-[11px]">
                        {formatDateShort(item.uploadedAt)}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] text-[#737373] dark:text-[#A19E95]">
                      {item.sizeLabel || 'Study Resource'}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleOpenInAppPreview(item);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#FFF7E8] px-3 py-2 text-xs font-semibold text-[#734A00] ring-1 ring-[#FFCD71]/60 transition-all hover:bg-[#FEEBC8] dark:bg-[#2B2316] dark:text-[#FFCD71] dark:ring-[#4A3B22] dark:hover:bg-[#382D1C]"
                    >
                      <Eye className="h-3.5 w-3.5 text-[#F5A623]" />
                      <span>View / Read</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {hasMoreNotes && (
        <div className="flex justify-center pt-2">
          <button
            type="button"
            onClick={onLoadMoreNotes}
            disabled={loadingMoreNotes}
            className="inline-flex items-center gap-2 rounded-xl border border-[#EFECE6] bg-white px-5 py-2.5 text-xs font-semibold text-[#131313] shadow-xs transition-all hover:border-[#FFCD71] hover:bg-[#FFF7E8] disabled:opacity-60 dark:border-[#2C2A24] dark:bg-[#1C1B18] dark:text-[#F5F4F0] dark:hover:border-[#F5A623] dark:hover:bg-[#2B2316]"
          >
            {loadingMoreNotes ? (
              <Loader2 className="h-4 w-4 animate-spin text-[#F5A623]" />
            ) : (
              <ChevronDown className="h-4 w-4 text-[#F5A623]" />
            )}
            <span>{loadingMoreNotes ? 'Loading...' : 'Load More Notes'}</span>
          </button>
        </div>
      )}
    </div>
  );
}
