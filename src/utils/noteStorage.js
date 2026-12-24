import { BATCH_DRIVE_FEED_URL } from '../config/links';
import { extractDriveFileId } from './formatters';

export const MAX_NOTE_FILE_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB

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

export function validateNoteFile(file) {
  if (!file) return 'Please choose a file to upload.';

  if (file.size > MAX_NOTE_FILE_SIZE_BYTES) {
    return 'Max file size is 25 MB for direct upload — use the Google Drive folder link below for larger files.';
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

function readFileAsBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx !== -1 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => {
      reject(new Error('Could not read the selected file. Please try again.'));
    };
    reader.readAsDataURL(file);
  });
}

export async function uploadNoteFile({
  file,
  subjectCode,
  title,
  module,
  materialType,
  uploader,
}) {
  if (!BATCH_DRIVE_FEED_URL) {
    throw new Error('Google Drive upload endpoint is not configured.');
  }

  const validationError = validateNoteFile(file);
  if (validationError) {
    throw new Error(validationError);
  }

  const base64Data = await readFileAsBase64(file);
  const normalizedSubjectCode = String(subjectCode || 'GEN').trim().toUpperCase();
  const cleanTitle = String(title || deriveTitleFromFilename(file.name)).trim();
  const cleanModule = module ? String(module).trim() : null;
  const cleanMaterialType = String(materialType || 'Notes').trim();
  const cleanUploader = String(uploader || 'Batch 2030 Contributor').trim();

  // CRITICAL: Use text/plain;charset=utf-8 to avoid failing CORS preflight on Google Apps Script
  const response = await fetch(BATCH_DRIVE_FEED_URL, {
    method: 'POST',
    redirect: 'follow',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify({
      fileName: file.name,
      mimeType: file.type || 'application/pdf',
      base64Data,
      subjectCode: normalizedSubjectCode,
      title: cleanTitle,
      module: cleanModule,
      materialType: cleanMaterialType,
      uploader: cleanUploader,
    }),
  });

  if (!response.ok) {
    throw new Error(
      `Google Drive upload failed (HTTP ${response.status}). Ensure Apps Script is deployed with access set to "Anyone".`
    );
  }

  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error(
      'Google Drive upload endpoint did not return JSON. Verify Apps Script Web App access is set to "Anyone".'
    );
  }

  if (!data?.ok) {
    throw new Error(data?.error || 'Google Drive upload failed. Please try again.');
  }

  const driveId =
    data.id || extractDriveFileId(data.previewUrl || data.viewUrl || '');
  const previewUrl =
    data.previewUrl ||
    (driveId ? `https://drive.google.com/file/d/${driveId}/preview` : '');
  const downloadUrl =
    data.downloadUrl ||
    (driveId
      ? `https://drive.google.com/uc?export=download&id=${driveId}`
      : previewUrl);
  const viewUrl =
    data.viewUrl ||
    (driveId ? `https://drive.google.com/file/d/${driveId}/view` : previewUrl);

  if (!previewUrl) {
    throw new Error(
      'File uploaded to Google Drive, but no preview URL was returned.'
    );
  }

  return {
    id: driveId,
    fileName: data.fileName || file.name,
    subjectCode: normalizedSubjectCode,
    title: data.title || cleanTitle,
    module: data.module || cleanModule,
    materialType: data.materialType || cleanMaterialType,
    uploader: data.uploader || cleanUploader,
    sizeBytes: data.sizeBytes ?? file.size,
    mimeType: file.type || 'application/pdf',
    previewUrl,
    downloadUrl,
    viewUrl,
    url: previewUrl,
    updatedAt: data.updatedAt || new Date().toISOString(),
  };
}
