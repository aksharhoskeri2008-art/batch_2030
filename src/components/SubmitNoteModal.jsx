import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Image as ImageIcon,
  Link2,
  Loader2,
  LogIn,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import { supabase } from '../lib/supabaseClient';
import { formatFileSize } from '../utils/formatters';
import {
  deriveTitleFromFilename,
  NOTE_FILE_ACCEPT_ATTR,
  uploadNoteFile,
  validateNoteFile,
} from '../utils/noteStorage';

const MODULE_NUMBERS = [1, 2, 3, 4, 5, 6];
const MATERIAL_TYPES = ['Notes', 'Slides', 'PYQ', 'Lab', 'Important Qs'];

const fieldClass =
  'w-full rounded-xl border border-[#E8E5DF] bg-[#FBFBF9] px-3 py-2.5 text-sm text-[#131313] placeholder-[#737373] focus:border-[#F5A623] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#FFF7E8] dark:border-[#322F28] dark:bg-[#161512] dark:text-[#F5F4F0] dark:placeholder-[#8A877F] dark:focus:bg-[#161512] dark:focus:ring-[#2B2316]';

function getFileIcon(file) {
  if (file?.type?.startsWith('image/')) {
    return ImageIcon;
  }
  return FileText;
}

export default function SubmitNoteModal({
  isOpen,
  onClose,
  subjects,
  initialSubjectCode = 'ALL',
  user,
  profile,
  onSubmitted,
  onOpenAuth,
  onToast,
}) {
  const [uploadMode, setUploadMode] = useState('file'); // 'file' | 'link'
  const [subjectId, setSubjectId] = useState('');
  const [moduleNo, setModuleNo] = useState('1');
  const [title, setTitle] = useState('');
  const [materialType, setMaterialType] = useState('Notes');
  const [selectedFile, setSelectedFile] = useState(null);
  const [resourceUrl, setResourceUrl] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const fileInputRef = useRef(null);

  const isAdmin = profile?.role === 'admin';

  const selectedSubjectObj = useMemo(
    () => subjects.find((s) => s.id === subjectId) || null,
    [subjects, subjectId]
  );

  // Pre-select subject matching current filter when modal opens
  useEffect(() => {
    if (!isOpen || subjects.length === 0) return;
    setErrorMsg('');
    if (initialSubjectCode && initialSubjectCode !== 'ALL') {
      const match = subjects.find((s) => s.code === initialSubjectCode);
      if (match) {
        setSubjectId(match.id);
        return;
      }
    }
    setSubjectId((prev) =>
      prev && subjects.some((s) => s.id === prev) ? prev : subjects[0].id
    );
  }, [isOpen, initialSubjectCode, subjects]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !submitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, submitting, onClose]);

  if (!isOpen) return null;

  const handleSelectFile = (file) => {
    if (!file) return;
    const err = validateNoteFile(file);
    if (err) {
      setErrorMsg(err);
      return;
    }
    setErrorMsg('');
    setSelectedFile(file);
    if (!title.trim()) {
      setTitle(deriveTitleFromFilename(file.name));
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) {
      handleSelectFile(file);
    }
  };

  const resetForm = () => {
    setSelectedFile(null);
    setResourceUrl('');
    setTitle('');
    setModuleNo('1');
    setMaterialType('Notes');
    setErrorMsg('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!supabase || !user || !subjectId) return;
    setErrorMsg('');

    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setErrorMsg('Please enter a title for your note.');
      return;
    }

    if (uploadMode === 'file' && !selectedFile) {
      setErrorMsg('Please select a file to upload.');
      return;
    }

    if (uploadMode === 'link' && !resourceUrl.trim()) {
      setErrorMsg('Please paste a valid resource URL.');
      return;
    }

    setSubmitting(true);
    try {
      let finalUrl = resourceUrl.trim();

      if (uploadMode === 'file') {
        const uploaded = await uploadNoteFile({
          supabase,
          file: selectedFile,
          subjectCode: selectedSubjectObj?.code || 'GEN',
          moduleNo,
        });
        finalUrl = uploaded.publicUrl;
      }

      const uploaderName =
        profile?.full_name ||
        user?.user_metadata?.full_name ||
        user?.email ||
        'Student';

      const status = isAdmin ? 'approved' : 'pending';

      const { error } = await supabase.from('notes').insert({
        subject_id: subjectId,
        module_no: Number(moduleNo),
        title: cleanTitle,
        material_type: materialType,
        resource_url: finalUrl,
        uploaded_by: user.id,
        uploader_name: uploaderName,
        status,
      });

      if (error) throw error;

      resetForm();

      if (onSubmitted) {
        await onSubmitted();
      }

      onToast?.({
        type: 'success',
        title: isAdmin ? 'Note uploaded & published!' : 'Note uploaded!',
        message: isAdmin
          ? `"${cleanTitle}" is now live to view directly in the Notes Vault.`
          : 'Your note will appear in the Notes Vault once approved by an Admin/CR.',
      });
      onClose();
    } catch (err) {
      const msg = err?.message || 'Could not upload note. Please try again.';
      setErrorMsg(msg);
      onToast?.({
        type: 'error',
        title: 'Upload failed',
        message: msg,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const SelectedFileIcon = getFileIcon(selectedFile);

  return (
    <div
      onClick={() => {
        if (!submitting) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#131313]/40 p-3 backdrop-blur-[2px] dark:bg-black/70 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="submit-note-modal-title"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bento-card relative max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl p-5 shadow-2xl sm:p-6"
      >
        <button
          type="button"
          onClick={onClose}
          disabled={submitting}
          aria-label="Close upload note modal"
          className="absolute right-4 top-4 rounded-xl p-1.5 text-[#737373] transition-colors hover:bg-[#F6F6F3] hover:text-[#131313] disabled:opacity-50 dark:text-[#A19E95] dark:hover:bg-[#25231F] dark:hover:text-[#F5F4F0]"
        >
          <X className="h-5 w-5" />
        </button>

        {/* Header */}
        <div className="flex items-center gap-3 pr-8">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#FFCD71] to-[#F5A623] text-[#734A00]">
            <UploadCloud className="h-5 w-5" />
          </div>
          <div>
            <h2
              id="submit-note-modal-title"
              className="text-lg font-bold text-[#131313] dark:text-[#F5F4F0]"
            >
              Upload Note
            </h2>
            <p className="text-xs text-[#737373] dark:text-[#A19E95]">
              {isAdmin
                ? 'Uploads directly to ClassHub and publishes immediately'
                : 'Upload directly here — no Google Drive redirect needed'}
            </p>
          </div>
        </div>

        {!user ? (
          <div className="mt-6 space-y-4 rounded-2xl border border-[#FDE6BD] bg-[#FFF7E8] p-5 text-center dark:border-[#4A3B22] dark:bg-[#2B2316]">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-white text-[#734A00] ring-1 ring-[#FFCD71] dark:bg-[#1C1B18] dark:text-[#FFCD71] dark:ring-[#4A3B22]">
              <LogIn className="h-5 w-5 text-[#F5A623]" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#131313] dark:text-[#F5F4F0]">
                Sign in to upload notes
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[#734A00] dark:text-[#A19E95]">
                Log in with your ClassHub account to upload PDFs, slides, images, or PYQs directly on the website.
              </p>
            </div>
            <div className="flex items-center justify-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-[#E8E5DF] bg-white px-4 py-2 text-xs font-semibold text-[#737373] hover:text-[#131313] dark:border-[#322F28] dark:bg-[#161512] dark:text-[#A19E95] dark:hover:text-[#F5F4F0]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => onOpenAuth?.()}
                className="inline-flex items-center gap-2 rounded-xl bg-[#131313] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#2A2A2A] dark:bg-[#FFCD71] dark:text-[#131313] dark:hover:bg-[#F5A623]"
              >
                <LogIn className="h-3.5 w-3.5 text-[#FFCD71] dark:text-[#131313]" />
                <span>Sign In / Register</span>
              </button>
            </div>
          </div>
        ) : subjects.length === 0 ? (
          <div className="mt-5 rounded-xl border border-[#FDE6BD] bg-[#FFF7E8] p-4 text-xs text-[#734A00] dark:border-[#4A3B22] dark:bg-[#2B2316] dark:text-[#FFCD71]">
            No subjects have been added to Supabase yet. An Admin/CR needs to add at least one subject in Admin Studio before notes can be uploaded.
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {/* Upload mode toggle */}
            <div className="grid grid-cols-2 gap-1 rounded-xl border border-[#EFECE6] bg-[#F6F6F3] p-1 dark:border-[#2C2A24] dark:bg-[#161512]">
              <button
                type="button"
                onClick={() => {
                  setUploadMode('file');
                  setErrorMsg('');
                }}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-all ${
                  uploadMode === 'file'
                    ? 'bg-white text-[#734A00] shadow-xs dark:bg-[#2B2316] dark:text-[#FFCD71]'
                    : 'text-[#737373] hover:text-[#131313] dark:text-[#A19E95] dark:hover:text-[#F5F4F0]'
                }`}
              >
                <UploadCloud className="h-3.5 w-3.5" />
                <span>Upload File</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setUploadMode('link');
                  setErrorMsg('');
                }}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-all ${
                  uploadMode === 'link'
                    ? 'bg-white text-[#734A00] shadow-xs dark:bg-[#2B2316] dark:text-[#FFCD71]'
                    : 'text-[#737373] hover:text-[#131313] dark:text-[#A19E95] dark:hover:text-[#F5F4F0]'
                }`}
              >
                <Link2 className="h-3.5 w-3.5" />
                <span>Paste Link</span>
              </button>
            </div>

            {errorMsg && (
              <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs leading-relaxed text-[#B01212] dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* File dropzone or URL input */}
            {uploadMode === 'file' ? (
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#131313] dark:text-[#F5F4F0]">
                  Document File *
                </label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept={NOTE_FILE_ACCEPT_ATTR}
                  onChange={(e) => handleSelectFile(e.target.files?.[0])}
                  className="hidden"
                />

                {selectedFile ? (
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-[#FFCD71] bg-[#FFF7E8] p-3.5 dark:border-[#4A3B22] dark:bg-[#2B2316]">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#734A00] ring-1 ring-[#FFCD71]/70 dark:bg-[#1C1B18] dark:text-[#FFCD71] dark:ring-[#4A3B22]">
                        <SelectedFileIcon className="h-5 w-5 text-[#F5A623]" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[#131313] dark:text-[#F5F4F0]">
                          {selectedFile.name}
                        </p>
                        <p className="flex items-center gap-1.5 font-mono text-[11px] text-[#734A00] dark:text-[#FFCD71]">
                          <CheckCircle2 className="h-3 w-3 text-[#25CD25]" />
                          <span>
                            {formatFileSize(selectedFile.size) || 'Ready'} · Ready to upload
                          </span>
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => {
                        setSelectedFile(null);
                        if (fileInputRef.current) fileInputRef.current.value = '';
                      }}
                      title="Remove selected file"
                      className="shrink-0 rounded-lg p-1.5 text-[#737373] transition-colors hover:bg-white hover:text-[#B01212] disabled:opacity-50 dark:text-[#A19E95] dark:hover:bg-[#1C1B18] dark:hover:text-[#F87171]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDragging(true);
                    }}
                    onDragLeave={() => setIsDragging(false)}
                    onDrop={handleDrop}
                    className={`flex w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed px-4 py-7 text-center transition-all ${
                      isDragging
                        ? 'border-[#F5A623] bg-[#FFF7E8] dark:border-[#FFCD71] dark:bg-[#2B2316]'
                        : 'border-[#E8E5DF] bg-[#FBFBF9] hover:border-[#FFCD71] hover:bg-[#FFF7E8]/60 dark:border-[#322F28] dark:bg-[#161512] dark:hover:border-[#F5A623] dark:hover:bg-[#2B2316]/50'
                    }`}
                  >
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FFF7E8] text-[#734A00] ring-1 ring-[#FFCD71]/70 dark:bg-[#2B2316] dark:text-[#FFCD71] dark:ring-[#4A3B22]">
                      <UploadCloud className="h-5 w-5 text-[#F5A623]" />
                    </div>
                    <p className="mt-2.5 text-sm font-semibold text-[#131313] dark:text-[#F5F4F0]">
                      Click to choose a file or drag &amp; drop
                    </p>
                    <p className="mt-1 text-xs text-[#737373] dark:text-[#A19E95]">
                      PDF, PPT/PPTX, DOC/DOCX, XLS/XLSX, Images, or TXT · Max 50 MB
                    </p>
                  </button>
                )}
              </div>
            ) : (
              <div>
                <label
                  htmlFor="note-url"
                  className="mb-1.5 block text-xs font-semibold text-[#131313] dark:text-[#F5F4F0]"
                >
                  Resource URL *
                </label>
                <div className="relative">
                  <Link2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#737373] dark:text-[#8A877F]" />
                  <input
                    id="note-url"
                    type="url"
                    required={uploadMode === 'link'}
                    value={resourceUrl}
                    onChange={(e) => setResourceUrl(e.target.value)}
                    placeholder="https://example.com/notes.pdf"
                    className={`${fieldClass} pl-9`}
                  />
                </div>
                <p className="mt-1 text-[11px] text-[#737373] dark:text-[#A19E95]">
                  Direct PDF, image, document, or shared links will open right inside the website viewer.
                </p>
              </div>
            )}

            <div>
              <label
                htmlFor="note-subject"
                className="mb-1.5 block text-xs font-semibold text-[#131313] dark:text-[#F5F4F0]"
              >
                Subject *
              </label>
              <select
                id="note-subject"
                required
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                className={fieldClass}
              >
                {subjects.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {sub.code} — {sub.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="note-module"
                  className="mb-1.5 block text-xs font-semibold text-[#131313] dark:text-[#F5F4F0]"
                >
                  Module (1–6) *
                </label>
                <select
                  id="note-module"
                  required
                  value={moduleNo}
                  onChange={(e) => setModuleNo(e.target.value)}
                  className={`${fieldClass} font-mono`}
                >
                  {MODULE_NUMBERS.map((num) => (
                    <option key={num} value={String(num)}>
                      Module {num}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="note-type"
                  className="mb-1.5 block text-xs font-semibold text-[#131313] dark:text-[#F5F4F0]"
                >
                  Material Type *
                </label>
                <select
                  id="note-type"
                  required
                  value={materialType}
                  onChange={(e) => setMaterialType(e.target.value)}
                  className={fieldClass}
                >
                  {MATERIAL_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="note-title"
                className="mb-1.5 block text-xs font-semibold text-[#131313] dark:text-[#F5F4F0]"
              >
                Title *
              </label>
              <input
                id="note-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Module 2 Quantum Mechanics Handwritten Notes"
                className={fieldClass}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-[#EFECE6] pt-4 dark:border-[#2C2A24]">
              <span className="text-[11px] text-[#737373] dark:text-[#A19E95]">
                {isAdmin ? 'Auto-approved (Admin)' : 'Reviewed by Admin/CR before publishing'}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={onClose}
                  className="rounded-xl border border-[#EFECE6] px-4 py-2 text-xs font-semibold text-[#737373] hover:bg-[#F6F6F3] hover:text-[#131313] disabled:opacity-50 dark:border-[#2C2A24] dark:text-[#A19E95] dark:hover:bg-[#25231F] dark:hover:text-[#F5F4F0]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#131313] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#2A2A2A] disabled:opacity-60 dark:bg-[#FFCD71] dark:text-[#131313] dark:hover:bg-[#F5A623]"
                >
                  {submitting && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#FFCD71] dark:text-[#131313]" />
                  )}
                  <span>
                    {submitting
                      ? 'Uploading...'
                      : isAdmin
                        ? 'Upload & Publish'
                        : 'Upload Note'}
                  </span>
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
