export const NOTES_STORAGE_BUCKET = 'notes';
export const MAX_NOTE_FILE_SIZE_BYTES = 50 * 1024 * 1024; // 50 MB

export const ACCEPTED_NOTE_EXTENSIONS = [
  '.pdf',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.gif',
  '.doc',
  '.docx',
  '.ppt',
  '.pptx',
  '.xls',
  '.xlsx',
  '.txt',
  '.md',
];

export const ACCEPTED_NOTE_MIME_TYPES = [
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'text/plain',
  'text/markdown',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
];

export const NOTE_FILE_ACCEPT_ATTR = [
  ...ACCEPTED_NOTE_EXTENSIONS,
  ...ACCEPTED_NOTE_MIME_TYPES,
].join(',');

function sanitizePathSegment(value, fallback = 'file') {
  const cleaned = String(value || '')
    .trim()
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return cleaned || fallback;
}

export function validateNoteFile(file) {
  if (!file) return 'Please choose a file to upload.';

  if (file.size > MAX_NOTE_FILE_SIZE_BYTES) {
    return 'File is larger than 50 MB. Please compress it or paste a link instead.';
  }

  const lowerName = String(file.name || '').toLowerCase();
  const hasAllowedExt = ACCEPTED_NOTE_EXTENSIONS.some((ext) =>
    lowerName.endsWith(ext)
  );
  const hasAllowedMime =
    file.type && ACCEPTED_NOTE_MIME_TYPES.includes(file.type.toLowerCase());

  if (!hasAllowedExt && !hasAllowedMime) {
    return 'Unsupported file type. Upload a PDF, image, Word, PowerPoint, Excel, or text file.';
  }

  return null;
}

export function deriveTitleFromFilename(fileName) {
  if (!fileName) return '';
  return String(fileName)
    .replace(/\.[^.]+$/, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function extractNoteStoragePath(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  try {
    const u = new URL(rawUrl);
    const marker = `/storage/v1/object/public/${NOTES_STORAGE_BUCKET}/`;
    const idx = u.pathname.indexOf(marker);
    if (idx === -1) return null;
    return decodeURIComponent(u.pathname.slice(idx + marker.length));
  } catch {
    return null;
  }
}

export async function uploadNoteFile({
  supabase,
  file,
  subjectCode,
  moduleNo,
}) {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }

  const validationError = validateNoteFile(file);
  if (validationError) {
    throw new Error(validationError);
  }

  const safeSubject = sanitizePathSegment(subjectCode || 'GEN', 'GEN').toUpperCase();
  const safeMod = `mod-${sanitizePathSegment(moduleNo || '1', '1')}`;
  const rawName = String(file.name || 'document');
  const dotIdx = rawName.lastIndexOf('.');
  const baseName = dotIdx > 0 ? rawName.slice(0, dotIdx) : rawName;
  const ext = dotIdx > 0 ? rawName.slice(dotIdx).toLowerCase() : '';
  const safeFile = `${sanitizePathSegment(baseName, 'note')}${ext}`;
  const uniqueSuffix = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const storagePath = `${safeSubject}/${safeMod}/${uniqueSuffix}-${safeFile}`;

  const { error: uploadError } = await supabase.storage
    .from(NOTES_STORAGE_BUCKET)
    .upload(storagePath, file, {
      cacheControl: '3600',
      upsert: false,
      contentType: file.type || undefined,
    });

  if (uploadError) {
    const msg = String(uploadError.message || '').toLowerCase();
    if (msg.includes('bucket') && msg.includes('not found')) {
      throw new Error(
        'The "notes" storage bucket is not set up in Supabase yet. Run supabase/notes_storage.sql in your Supabase SQL Editor to enable direct uploads.'
      );
    }
    if (msg.includes('row-level security') || msg.includes('violates')) {
      throw new Error(
        'Upload permission denied by Supabase Storage policies. Run supabase/notes_storage.sql in your Supabase SQL Editor and make sure you are signed in.'
      );
    }
    throw uploadError;
  }

  const { data } = supabase.storage
    .from(NOTES_STORAGE_BUCKET)
    .getPublicUrl(storagePath);

  if (!data?.publicUrl) {
    throw new Error('File uploaded, but could not generate a public preview URL.');
  }

  return {
    publicUrl: data.publicUrl,
    storagePath,
    fileName: file.name,
    fileSize: file.size,
    mimeType: file.type || null,
  };
}

export async function deleteNoteFile(supabase, resourceUrl) {
  if (!supabase) return;
  const storagePath = extractNoteStoragePath(resourceUrl);
  if (!storagePath) return;
  try {
    await supabase.storage.from(NOTES_STORAGE_BUCKET).remove([storagePath]);
  } catch {
    // Best-effort cleanup; ignore storage errors after DB row deletion
  }
}
