import { useCallback, useEffect, useRef, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabaseClient';
import { BATCH_DRIVE_FEED_URL } from '../config/links';
import { OFFICIAL_SUBJECTS_LIST } from '../data/syllabusData';
import {
  extractDriveFileId,
  formatFileSize,
  toDateOnly,
  toDriveDownloadUrl,
  toDrivePreviewUrl,
} from '../utils/formatters';

const CACHE_KEY = 'classhub_cache_v2';
const PAGE_SIZE = 25;

const OFFICIAL_SUBJECT_MAP = OFFICIAL_SUBJECTS_LIST.reduce((acc, sub) => {
  acc[sub.code] = sub;
  return acc;
}, {});

const ANNOUNCEMENT_COLUMNS =
  'id, title, details, due_date, tag, is_active, created_at';
const SUBJECT_COLUMNS =
  'id, code, name, short_name, faculty_name, accent_color, created_at';
const CLASS_LOG_COLUMNS =
  'id, subject_id, class_date, topic_covered, resource_url, created_by, created_at, subjects(code, name, short_name, accent_color)';

function normalizeSubject(row) {
  return {
    id: row.id,
    code: row.code || 'SUB',
    name: row.name || 'Untitled Subject',
    shortName: row.short_name || row.code || 'Subject',
    faculty: row.faculty_name || 'Faculty TBA',
    credits: typeof row.credits === 'number' ? row.credits : null,
    room: row.room || null,
    accentColor: row.accent_color || '#6366F1',
    syllabusProgress:
      typeof row.syllabus_progress === 'number' ? row.syllabus_progress : null,
  };
}

function normalizeAnnouncement(row) {
  return {
    id: row.id,
    title: row.title || 'Announcement',
    description: row.details || '',
    tag: row.tag || 'Notice',
    dueDate: row.due_date || null,
    subjectCode: 'ALL',
    priority: row.tag === 'Exam' || row.tag === 'Pinned' ? 'high' : 'normal',
    link: null,
    createdAt: row.created_at,
  };
}

function normalizeResources(row) {
  if (row.resource_url) {
    return [
      {
        label: 'Class Resource',
        type: 'drive',
        url: row.resource_url,
      },
    ];
  }
  return [];
}

function normalizeClassLog(row) {
  const joinedSubject = row.subjects || null;
  const dateStr = toDateOnly(row.class_date || row.created_at);
  const rawTopic = row.topic_covered || 'Class Session';

  let parsedTopic = rawTopic;
  let parsedHomework = null;

  if (typeof rawTopic === 'string') {
    const marker = '\n\nHomework: ';
    const idx = rawTopic.indexOf(marker);
    if (idx !== -1) {
      parsedTopic = rawTopic.slice(0, idx).trim();
      parsedHomework = rawTopic.slice(idx + marker.length).trim();
    }
  }

  return {
    id: row.id,
    date: dateStr,
    timeSlot: null,
    subjectId: row.subject_id || null,
    subjectCode: joinedSubject?.code || 'GEN',
    subjectName: joinedSubject?.name || null,
    subjectShortName: joinedSubject?.short_name || joinedSubject?.code || 'Class',
    accentColor: joinedSubject?.accent_color || '#6366F1',
    module: null,
    topic: parsedTopic,
    summary: '',
    homework: parsedHomework,
    homeworkDue: null,
    loggedBy: 'Class Rep',
    resources: normalizeResources(row),
  };
}

function tokenizeSearchText(fileName, subFolder) {
  return `${subFolder || ''} ${fileName || ''}`
    .replace(/[_.-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function inferModuleFromText(fileName, subFolder, explicitModule) {
  if (explicitModule) {
    const m = String(explicitModule).match(/[1-6]/);
    if (m) return `Mod ${m[0]}`;
  }
  const normalized = tokenizeSearchText(fileName, subFolder);
  const modMatch = normalized.match(/\b(?:mod(?:ule)?|unit|m)\s*([1-6])\b/i);
  if (modMatch?.[1]) {
    return `Mod ${modMatch[1]}`;
  }
  return null;
}

function inferMaterialType(fileName, subFolder, explicitType) {
  const validTypes = new Set(['Notes', 'Slides', 'PYQ', 'Lab', 'Important Qs']);
  if (explicitType && validTypes.has(explicitType)) {
    return explicitType;
  }
  const normalized = tokenizeSearchText(fileName, subFolder);
  if (
    /\b(pyq|pyqs|previous\s*year|question\s*paper|qp|model\s*paper|see\s*paper|cie\s*paper)\b/i.test(
      normalized
    )
  ) {
    return 'PYQ';
  }
  if (/\b(lab|experiment|program|manual|viva|record)\b/i.test(normalized)) {
    return 'Lab';
  }
  if (/\b(slide|slides|ppt|pptx|deck)\b/i.test(normalized)) {
    return 'Slides';
  }
  if (/\b(imp|important|qb|question\s*bank|questions)\b/i.test(normalized)) {
    return 'Important Qs';
  }
  return 'Notes';
}

function extractDriveRows(payload) {
  if (Array.isArray(payload?.files)) return payload.files;
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.items)) return payload.items;
  if (Array.isArray(payload?.notes)) return payload.notes;
  return [];
}

function buildSubjectLookup(subjectsList) {
  const lookup = {};
  for (const sub of [...OFFICIAL_SUBJECTS_LIST, ...(subjectsList || [])]) {
    const candidates = [
      sub.code,
      sub.subject_code,
      sub.shortName,
      sub.short_name,
      sub.name,
    ];
    for (const c of candidates) {
      if (c && typeof c === 'string') {
        lookup[c.trim().toUpperCase()] = sub;
      }
    }
  }
  return lookup;
}

export function normalizeDriveFile(item, subjectLookup = {}) {
  if (!item || typeof item !== 'object') return null;

  const fileName = String(
    item.fileName || item.name || item.title || ''
  ).trim();
  if (!fileName) return null;

  const rawCodeOrName = String(
    item.subjectCode ||
      item.subject_code ||
      item.subject ||
      item.code ||
      item.subjectName ||
      'GEN'
  ).trim();

  const subMeta =
    subjectLookup[rawCodeOrName.toUpperCase()] ||
    OFFICIAL_SUBJECT_MAP[rawCodeOrName.toUpperCase()] ||
    null;

  const resolvedSubjectCode = (
    subMeta?.code ||
    subMeta?.subject_code ||
    rawCodeOrName ||
    'GEN'
  )
    .trim()
    .toUpperCase();

  const subFolder = String(
    item.subFolder || item.subfolder || item.folder || item.folderName || ''
  ).trim();

  const rawUrl =
    item.url ||
    item.viewUrl ||
    item.webViewLink ||
    item.previewUrl ||
    (item.fileId || item.id
      ? `https://drive.google.com/file/d/${item.fileId || item.id}/view`
      : '#');

  const driveId =
    item.fileId ||
    item.driveId ||
    extractDriveFileId(rawUrl) ||
    (typeof item.id === 'string' && !item.id.includes(' ')
      ? item.id
      : null);

  const inferredModule = inferModuleFromText(
    fileName,
    subFolder,
    item.module || item.moduleNo || item.module_no
  );
  const inferredType = inferMaterialType(
    fileName,
    subFolder,
    item.materialType || item.material_type || item.type
  );

  const uploadedAt = toDateOnly(
    item.updatedAt || item.modifiedTime || item.createdTime || item.createdAt || ''
  );

  const previewUrl =
    toDrivePreviewUrl(item.previewUrl) ||
    (driveId ? `https://drive.google.com/file/d/${driveId}/preview` : null) ||
    toDrivePreviewUrl(rawUrl);

  const downloadUrl = toDriveDownloadUrl(
    rawUrl,
    item.downloadUrl || item.webContentLink
  );

  const cleanTitle = (item.title || fileName).replace(/\.[^/.]+$/, (ext) =>
    ext.toLowerCase() === '.pdf' ? '' : ext
  );

  return {
    id: `drive-${driveId || fileName}-${resolvedSubjectCode}`,
    driveId: driveId || null,
    source: 'drive',
    status: 'approved',
    isApproved: true,
    title: cleanTitle || fileName,
    subject_id: subMeta?.id || null,
    subjectId: subMeta?.id || null,
    subject_code: resolvedSubjectCode,
    subjectCode: resolvedSubjectCode,
    subject: subMeta || null,
    subjectName: subMeta?.name || item.subjectName || null,
    subjectShortName: subMeta?.shortName || subMeta?.short_name || resolvedSubjectCode,
    accentColor: subMeta?.accentColor || subMeta?.accent_color || '#F5A623',
    module: inferredModule,
    moduleNo: inferredModule ? Number(inferredModule.replace('Mod ', '')) : null,
    material_type: inferredType,
    type: inferredType,
    uploader:
      item.uploader || item.uploaderName || item.owner || 'Batch 2030 Drive',
    uploadedAt,
    verified: true,
    sizeLabel:
      item.sizeLabel ||
      formatFileSize(item.sizeBytes || item.size) ||
      'Google Drive',
    description: subFolder ? `Drive folder: ${subFolder}` : '',
    url: previewUrl || rawUrl,
    previewUrl,
    downloadUrl,
  };
}

function deduplicateDriveNotes(driveNotes) {
  const seenIds = new Set();
  const seenUrls = new Set();
  const result = [];

  for (const note of driveNotes) {
    if (!note) continue;
    if (note.driveId && seenIds.has(note.driveId)) continue;
    const normUrl = String(note.previewUrl || note.url || '')
      .trim()
      .replace(/\/+$/, '');
    if (normUrl && normUrl !== '#' && seenUrls.has(normUrl)) continue;
    if (note.driveId) seenIds.add(note.driveId);
    if (normUrl && normUrl !== '#') seenUrls.add(normUrl);
    result.push(note);
  }

  result.sort((a, b) => {
    const da = a.uploadedAt || '';
    const db = b.uploadedAt || '';
    if (da !== db) return db.localeCompare(da);
    return 0;
  });

  return result;
}

async function fetchDriveFeedFiles() {
  if (!BATCH_DRIVE_FEED_URL) return [];
  try {
    // Plain GET request with zero custom headers to avoid CORS preflight with Google Apps Script
    const res = await fetch(BATCH_DRIVE_FEED_URL, {
      method: 'GET',
      redirect: 'follow',
    });
    if (!res.ok) {
      console.warn(
        `[ClassHub] Google Drive feed returned HTTP ${res.status}. Verify Apps Script is deployed as "Anyone".`
      );
      return [];
    }
    const data = await res.json();
    return Array.isArray(data?.files) ? data.files : extractDriveRows(data);
  } catch (err) {
    console.warn(
      '[ClassHub] Failed to fetch live Google Drive notes feed (ensure Apps Script Web App access is set to "Anyone"):',
      err
    );
    return [];
  }
}

function readCache() {
  try {
    const raw = window.sessionStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeCache(payload) {
  try {
    window.sessionStorage.setItem(
      CACHE_KEY,
      JSON.stringify({
        ...payload,
        updatedAt: Date.now(),
      })
    );
  } catch {
    // Ignore storage quota / private mode failures
  }
}

export function clearClassHubCache() {
  try {
    window.sessionStorage.removeItem(CACHE_KEY);
  } catch {
    // Ignore
  }
}

export function useClassHubData() {
  const initialCacheRef = useRef(readCache());
  const hasCache = Boolean(initialCacheRef.current);

  const [announcements, setAnnouncements] = useState(
    () => initialCacheRef.current?.announcements || []
  );
  const [subjects, setSubjects] = useState(
    () => initialCacheRef.current?.subjects || []
  );
  const [classLogs, setClassLogs] = useState(
    () => initialCacheRef.current?.classLogs || []
  );
  const [notes, setNotes] = useState(
    () => initialCacheRef.current?.notes || []
  );
  const [hasMoreLogs, setHasMoreLogs] = useState(
    () => Boolean(initialCacheRef.current?.hasMoreLogs)
  );
  const [totalLogsCount, setTotalLogsCount] = useState(
    () => initialCacheRef.current?.totalLogsCount ?? null
  );
  const [totalNotesCount, setTotalNotesCount] = useState(
    () => initialCacheRef.current?.totalNotesCount ?? null
  );

  const [loading, setLoading] = useState(!hasCache);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadingMoreLogs, setLoadingMoreLogs] = useState(false);
  const [error, setError] = useState(null);

  const snapshotRef = useRef({
    announcements,
    subjects,
    classLogs,
    notes,
    hasMoreLogs,
    totalLogsCount,
    totalNotesCount,
  });

  useEffect(() => {
    snapshotRef.current = {
      announcements,
      subjects,
      classLogs,
      notes,
      hasMoreLogs,
      totalLogsCount,
      totalNotesCount,
    };
  }, [
    announcements,
    subjects,
    classLogs,
    notes,
    hasMoreLogs,
    totalLogsCount,
    totalNotesCount,
  ]);

  const fetchAll = useCallback(async ({ background = false } = {}) => {
    if (background) {
      setIsRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);

    try {
      const drivePromise = fetchDriveFeedFiles();

      let nextAnnouncements = snapshotRef.current.announcements;
      let nextSubjects = snapshotRef.current.subjects;
      let nextLogs = snapshotRef.current.classLogs;
      let nextLogsTotal = snapshotRef.current.totalLogsCount ?? nextLogs.length;
      let nextHasMoreLogs = snapshotRef.current.hasMoreLogs;

      if (isSupabaseConfigured && supabase) {
        const [annRes, subRes, logRes] = await Promise.all([
          supabase
            .from('announcements')
            .select(ANNOUNCEMENT_COLUMNS)
            .eq('is_active', true)
            .order('created_at', { ascending: false }),
          supabase
            .from('subjects')
            .select(SUBJECT_COLUMNS)
            .order('code', { ascending: true }),
          supabase
            .from('class_logs')
            .select(CLASS_LOG_COLUMNS, { count: 'exact' })
            .order('class_date', { ascending: false })
            .order('created_at', { ascending: false })
            .range(0, PAGE_SIZE - 1),
        ]);

        const firstError = annRes.error || subRes.error || logRes.error;
        if (firstError) {
          throw new Error(
            firstError.message || 'Failed to load data from Supabase.'
          );
        }

        nextAnnouncements = (annRes.data || []).map(normalizeAnnouncement);
        nextSubjects = (subRes.data || []).map(normalizeSubject);
        nextLogs = (logRes.data || []).map(normalizeClassLog);
        nextLogsTotal = logRes.count ?? nextLogs.length;
        nextHasMoreLogs = nextLogsTotal > nextLogs.length;
      } else {
        setError(
          'Supabase environment variables (VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY) are missing.'
        );
      }

      const driveRawRows = await drivePromise;
      const subjectLookup = buildSubjectLookup(nextSubjects);
      const nextNotes = deduplicateDriveNotes(
        (driveRawRows || [])
          .map((row) => normalizeDriveFile(row, subjectLookup))
          .filter(Boolean)
      );
      const nextNotesTotal = nextNotes.length;

      setAnnouncements(nextAnnouncements);
      setSubjects(nextSubjects);
      setClassLogs(nextLogs);
      setNotes(nextNotes);
      setTotalLogsCount(nextLogsTotal);
      setTotalNotesCount(nextNotesTotal);
      setHasMoreLogs(nextHasMoreLogs);

      writeCache({
        announcements: nextAnnouncements,
        subjects: nextSubjects,
        classLogs: nextLogs,
        notes: nextNotes,
        totalLogsCount: nextLogsTotal,
        totalNotesCount: nextNotesTotal,
        hasMoreLogs: nextHasMoreLogs,
      });
    } catch (err) {
      setError(err?.message || 'Unable to load ClassHub data.');
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  const refreshTable = useCallback(
    async (tableName) => {
      if (!tableName) {
        clearClassHubCache();
        return fetchAll({ background: true });
      }

      clearClassHubCache();
      setIsRefreshing(true);
      setError(null);

      try {
        const snap = snapshotRef.current;

        if (tableName === 'notes') {
          const driveRawRows = await fetchDriveFeedFiles();
          const subjectLookup = buildSubjectLookup(snap.subjects);
          const nextNotes = deduplicateDriveNotes(
            (driveRawRows || [])
              .map((row) => normalizeDriveFile(row, subjectLookup))
              .filter(Boolean)
          );
          const nextTotal = nextNotes.length;
          setNotes(nextNotes);
          setTotalNotesCount(nextTotal);
          writeCache({
            ...snap,
            notes: nextNotes,
            totalNotesCount: nextTotal,
          });
          return;
        }

        if (!isSupabaseConfigured || !supabase) return;

        if (tableName === 'announcements') {
          const { data, error: err } = await supabase
            .from('announcements')
            .select(ANNOUNCEMENT_COLUMNS)
            .eq('is_active', true)
            .order('created_at', { ascending: false });
          if (err) throw err;
          const nextAnnouncements = (data || []).map(normalizeAnnouncement);
          setAnnouncements(nextAnnouncements);
          writeCache({ ...snap, announcements: nextAnnouncements });
        } else if (tableName === 'subjects') {
          const { data, error: err } = await supabase
            .from('subjects')
            .select(SUBJECT_COLUMNS)
            .order('code', { ascending: true });
          if (err) throw err;
          const nextSubjects = (data || []).map(normalizeSubject);
          setSubjects(nextSubjects);
          writeCache({ ...snap, subjects: nextSubjects });
        } else if (tableName === 'class_logs') {
          const upper = Math.max(PAGE_SIZE - 1, snap.classLogs.length - 1);
          const { data, count, error: err } = await supabase
            .from('class_logs')
            .select(CLASS_LOG_COLUMNS, { count: 'exact' })
            .order('class_date', { ascending: false })
            .order('created_at', { ascending: false })
            .range(0, upper);
          if (err) throw err;
          const nextLogs = (data || []).map(normalizeClassLog);
          const nextTotal = count ?? nextLogs.length;
          const nextHasMore = nextTotal > nextLogs.length;
          setClassLogs(nextLogs);
          setTotalLogsCount(nextTotal);
          setHasMoreLogs(nextHasMore);
          writeCache({
            ...snap,
            classLogs: nextLogs,
            totalLogsCount: nextTotal,
            hasMoreLogs: nextHasMore,
          });
        }
      } catch (err) {
        setError(err?.message || `Unable to refresh ${tableName}.`);
      } finally {
        setIsRefreshing(false);
      }
    },
    [fetchAll]
  );

  // Immediately prepend a newly uploaded Google Drive note into local state
  const prependNote = useCallback((rawDriveItem) => {
    const snap = snapshotRef.current;
    const subjectLookup = buildSubjectLookup(snap.subjects);
    const normalized = normalizeDriveFile(rawDriveItem, subjectLookup);
    if (!normalized) return;

    const existing = snap.notes.filter(
      (n) =>
        n.id !== normalized.id &&
        (!normalized.driveId || n.driveId !== normalized.driveId)
    );
    const nextNotes = [normalized, ...existing];
    const nextTotal = nextNotes.length;
    setNotes(nextNotes);
    setTotalNotesCount(nextTotal);
    writeCache({
      ...snap,
      notes: nextNotes,
      totalNotesCount: nextTotal,
    });
  }, []);

  const loadMoreClassLogs = useCallback(async () => {
    if (!supabase || loadingMoreLogs || !hasMoreLogs) return;
    setLoadingMoreLogs(true);
    try {
      const start = snapshotRef.current.classLogs.length;
      const end = start + PAGE_SIZE - 1;
      const { data, count, error: err } = await supabase
        .from('class_logs')
        .select(CLASS_LOG_COLUMNS, { count: 'exact' })
        .order('class_date', { ascending: false })
        .order('created_at', { ascending: false })
        .range(start, end);
      if (err) throw err;

      const batch = (data || []).map(normalizeClassLog);
      const existingIds = new Set(snapshotRef.current.classLogs.map((c) => c.id));
      const merged = [
        ...snapshotRef.current.classLogs,
        ...batch.filter((c) => !existingIds.has(c.id)),
      ];
      const nextTotal = count ?? merged.length;
      const nextHasMore = nextTotal > merged.length;

      setClassLogs(merged);
      setTotalLogsCount(nextTotal);
      setHasMoreLogs(nextHasMore);
      writeCache({
        ...snapshotRef.current,
        classLogs: merged,
        totalLogsCount: nextTotal,
        hasMoreLogs: nextHasMore,
      });
    } catch (err) {
      setError(err?.message || 'Failed to load more class logs.');
    } finally {
      setLoadingMoreLogs(false);
    }
  }, [loadingMoreLogs, hasMoreLogs]);

  useEffect(() => {
    fetchAll({ background: hasCache });
  }, [fetchAll, hasCache]);

  return {
    announcements,
    subjects,
    classLogs,
    notes,
    hasMoreLogs,
    hasMoreNotes: false,
    totalLogsCount,
    totalNotesCount,
    loading,
    isRefreshing,
    loadingMoreLogs,
    loadingMoreNotes: false,
    error,
    refetch: () => fetchAll({ background: true }),
    refreshTable,
    prependNote,
    loadMoreClassLogs,
    loadMoreNotes: async () => {},
  };
}
