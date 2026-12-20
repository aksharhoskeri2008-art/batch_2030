import { OFFICIAL_SUBJECTS_LIST } from '../data/syllabusData';

export const SYLLABUS_PROGRESS_STORAGE_KEY = 'classhub_syllabus_progress_v1';
export const BATCH_STORAGE_KEY = 'classhub_selected_batch';

export function toDateOnly(value) {
  if (!value) return '';
  return String(value).slice(0, 10);
}

export function formatDateShort(isoInput) {
  const datePart = toDateOnly(isoInput);
  if (!datePart) return '';
  const parts = datePart.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return '';
  const [y, m, d] = parts;
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

function getLocalIsoDate(offsetDays = 0) {
  const now = new Date();
  now.setDate(now.getDate() + offsetDays);
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDateTimelineHeader(isoInput) {
  const datePart = toDateOnly(isoInput);
  if (!datePart) return '';
  const parts = datePart.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return '';
  const [y, m, d] = parts;
  const date = new Date(y, m - 1, d);
  const weekday = date.toLocaleDateString('en-US', { weekday: 'short' });
  const monthDay = date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  if (datePart === getLocalIsoDate(0)) return `Today · ${weekday}, ${monthDay}`;
  if (datePart === getLocalIsoDate(-1)) return `Yesterday · ${weekday}, ${monthDay}`;
  return `${weekday}, ${monthDay}`;
}

export function getSubjectMap(subjects) {
  return subjects.reduce((acc, sub) => {
    if (sub.code) acc[sub.code] = sub;
    if (sub.id) acc[sub.id] = sub;
    return acc;
  }, {});
}

export function readSyllabusProgressMap() {
  try {
    const raw = window.localStorage.getItem(SYLLABUS_PROGRESS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function computeSyllabusStats(progressMap = readSyllabusProgressMap()) {
  let totalItems = 0;
  let completedItems = 0;
  const perSubject = [];

  for (const sub of OFFICIAL_SUBJECTS_LIST) {
    const mods = sub.modules || [];
    if (mods.length === 0) continue;
    const done = mods.filter((m) => Boolean(progressMap[m.id])).length;
    totalItems += mods.length;
    completedItems += done;
    perSubject.push({
      code: sub.code,
      shortName: sub.shortName,
      name: sub.name,
      completed: done,
      total: mods.length,
      percentage: Math.round((done / mods.length) * 100),
      accentColor: sub.accentColor,
    });
  }

  const percentage =
    totalItems > 0 ? Math.round((completedItems / totalItems) * 100) : 0;

  return {
    totalItems,
    completedItems,
    percentage,
    perSubject,
  };
}

export function parseSlotRangeMinutes(slotTime) {
  if (!slotTime) return null;
  const parts = String(slotTime).split(/[–—-]/);
  if (parts.length < 2) return null;

  const parseSide = (str, fallbackMeridiem) => {
    const m = str.trim().match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
    if (!m) return null;
    let h = Number(m[1]);
    const min = Number(m[2]);
    const mer = (m[3] || fallbackMeridiem || 'AM').toUpperCase();
    if (mer === 'PM' && h < 12) h += 12;
    if (mer === 'AM' && h === 12) h = 0;
    return h * 60 + min;
  };

  const endMeridiemMatch = parts[1].match(/(AM|PM)/i);
  const startMeridiemMatch = parts[0].match(/(AM|PM)/i);
  const startMin = parseSide(
    parts[0],
    startMeridiemMatch?.[1] || endMeridiemMatch?.[1]
  );
  const endMin = parseSide(
    parts[1],
    endMeridiemMatch?.[1] || startMeridiemMatch?.[1]
  );

  if (startMin === null || endMin === null) return null;
  return { startMin, endMin };
}

export function getHighlightedSlotId(slots, isToday) {
  if (!isToday || !slots || slots.length === 0) return null;
  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();

  // Prefer ongoing class first (skip cancelled)
  for (const s of slots) {
    if (s.overrideStatus === 'cancelled') continue;
    const range = parseSlotRangeMinutes(s.timeSlot);
    if (range && nowMin >= range.startMin && nowMin <= range.endMin) {
      return s.id;
    }
  }

  // Otherwise next upcoming class today (skip cancelled)
  for (const s of slots) {
    if (s.overrideStatus === 'cancelled') continue;
    const range = parseSlotRangeMinutes(s.timeSlot);
    if (range && range.startMin >= nowMin) {
      return s.id;
    }
  }

  // If all today's classes have ended, highlight the first active class of the day as focus
  const firstActive = slots.find((s) => s.overrideStatus !== 'cancelled');
  return firstActive ? firstActive.id : null;
}

export function extractDriveFileId(rawUrl) {
  if (!rawUrl || rawUrl === '#') return null;
  try {
    const u = new URL(rawUrl);
    if (u.hostname.includes('drive.google.com')) {
      if (u.pathname.includes('/drive/folders/')) {
        return null;
      }
      const fileMatch = u.pathname.match(/\/file\/d\/([^/]+)/);
      if (fileMatch?.[1]) return fileMatch[1];
      const idParam = u.searchParams.get('id');
      if (idParam) return idParam;
    }
    if (u.hostname.includes('docs.google.com')) {
      const docMatch = u.pathname.match(/\/d\/([^/]+)/);
      if (docMatch?.[1]) return docMatch[1];
    }
    return null;
  } catch {
    return null;
  }
}

export function toDrivePreviewUrl(rawUrl) {
  if (!rawUrl || rawUrl === '#') return null;
  try {
    const u = new URL(rawUrl);
    if (u.hostname.includes('drive.google.com')) {
      if (u.pathname.includes('/drive/folders/')) return null;
      const id = extractDriveFileId(rawUrl);
      return id ? `https://drive.google.com/file/d/${id}/preview` : null;
    }
    if (u.hostname.includes('docs.google.com')) {
      return rawUrl.replace(/\/(edit|view).*$/, '/preview');
    }
    return rawUrl;
  } catch {
    return null;
  }
}

export function toDriveDownloadUrl(rawUrl, explicitDownloadUrl) {
  if (explicitDownloadUrl) return explicitDownloadUrl;
  const id = extractDriveFileId(rawUrl);
  if (id) {
    return `https://drive.google.com/uc?export=download&id=${id}`;
  }
  return rawUrl && rawUrl !== '#' ? rawUrl : null;
}

const IMAGE_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.webp', '.gif', '.bmp', '.svg'];
const OFFICE_EXTENSIONS = ['.doc', '.docx', '.ppt', '.pptx', '.xls', '.xlsx'];

export function isSupabaseStorageUrl(rawUrl) {
  if (!rawUrl || rawUrl === '#') return false;
  try {
    const u = new URL(rawUrl);
    return u.pathname.includes('/storage/v1/object/public/');
  } catch {
    return false;
  }
}

export function getUrlExtension(rawUrl) {
  if (!rawUrl || rawUrl === '#') return '';
  try {
    const u = new URL(rawUrl);
    const path = u.pathname.toLowerCase();
    const dotIdx = path.lastIndexOf('.');
    return dotIdx !== -1 ? path.slice(dotIdx) : '';
  } catch {
    return '';
  }
}

export function getPreviewKind(rawUrl) {
  if (!rawUrl || rawUrl === '#') return 'none';
  try {
    const u = new URL(rawUrl);
    if (u.hostname.includes('drive.google.com')) {
      if (u.pathname.includes('/drive/folders/')) return 'none';
      return extractDriveFileId(rawUrl) ? 'drive' : 'none';
    }
    if (u.hostname.includes('docs.google.com')) {
      return 'drive';
    }

    const ext = getUrlExtension(rawUrl);
    if (IMAGE_EXTENSIONS.includes(ext)) return 'image';
    if (ext === '.pdf') return 'pdf';
    if (OFFICE_EXTENSIONS.includes(ext)) return 'office';
    return 'embed';
  } catch {
    return 'none';
  }
}

export function resolvePreviewUrl(rawUrl, explicitPreviewUrl) {
  const candidate = explicitPreviewUrl || rawUrl;
  const kind = getPreviewKind(candidate);
  if (kind === 'none') {
    if (explicitPreviewUrl && explicitPreviewUrl !== rawUrl) {
      return { kind: 'none', url: null };
    }
    return { kind: 'none', url: null };
  }
  if (kind === 'drive') {
    const driveUrl = toDrivePreviewUrl(candidate);
    return { kind: driveUrl ? 'drive' : 'none', url: driveUrl };
  }
  if (kind === 'office') {
    return {
      kind: 'office',
      url: `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(candidate)}`,
    };
  }
  return { kind, url: candidate };
}

export function toResourceDownloadUrl(rawUrl, explicitDownloadUrl) {
  if (explicitDownloadUrl) return explicitDownloadUrl;
  if (isSupabaseStorageUrl(rawUrl)) {
    try {
      const u = new URL(rawUrl);
      if (!u.searchParams.has('download')) {
        u.searchParams.set('download', '');
      }
      return u.toString();
    } catch {
      return rawUrl;
    }
  }
  return toDriveDownloadUrl(rawUrl);
}

export function formatFileSize(bytes) {
  const n = Number(bytes);
  if (!Number.isFinite(n) || n <= 0) return null;
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

export const MATERIAL_TYPE_STYLES = {
  Notes:
    'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800/50',
  Slides:
    'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800/50',
  PYQ: 'bg-[#FFF7E8] text-[#734A00] border-[#FDE6BD] dark:bg-[#2B2316] dark:text-[#FFCD71] dark:border-[#4A3B22]',
  Lab: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/50',
  'Important Qs':
    'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/50',
};

export const ANNOUNCEMENT_TAG_STYLES = {
  Exam: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/50',
  Lab: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/50',
  Assignment:
    'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/50',
  Pinned:
    'bg-[#FFF7E8] text-[#734A00] border-[#FDE6BD] dark:bg-[#2B2316] dark:text-[#FFCD71] dark:border-[#4A3B22]',
  Notice:
    'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800/50',
};
