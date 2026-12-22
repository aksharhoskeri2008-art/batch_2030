import React, { useEffect, useMemo, useState } from 'react';
import {
  Download,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Loader2,
  Maximize2,
  Minimize2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  resolvePreviewUrl,
  toResourceDownloadUrl,
} from '../utils/formatters';

export default function PreviewModal({ resource, onClose }) {
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isImageZoomed, setIsImageZoomed] = useState(false);

  const previewMeta = useMemo(() => {
    if (!resource) return { kind: 'none', url: null };
    return resolvePreviewUrl(resource.url, resource.previewUrl);
  }, [resource]);

  const previewUrl = previewMeta.url;
  const previewKind = previewMeta.kind;

  const downloadUrl = useMemo(() => {
    if (!resource) return null;
    return toResourceDownloadUrl(resource.url, resource.downloadUrl);
  }, [resource]);

  useEffect(() => {
    setIsLoading(Boolean(previewUrl));
    setLoadError(false);
    setIsImageZoomed(false);
  }, [previewUrl]);

  useEffect(() => {
    if (!resource) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [resource, onClose]);

  if (!resource) return null;

  const subjectCode =
    resource.subjectCode ||
    (resource.subtitle ? String(resource.subtitle).split('·')[0].trim() : null);

  const HeaderIcon = previewKind === 'image' ? ImageIcon : FileText;

  return (
    <div
      onClick={onClose}
      className={`fixed inset-0 z-50 flex items-center justify-center bg-[#131313]/50 backdrop-blur-[2px] dark:bg-black/75 ${
        isFullscreen ? 'p-0' : 'p-2 sm:p-4'
      }`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="preview-modal-title"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`bento-card flex flex-col overflow-hidden shadow-2xl transition-all duration-200 ${
          isFullscreen
            ? 'h-screen w-screen max-w-none rounded-none border-0'
            : 'h-[88vh] w-[95vw] max-w-5xl rounded-2xl'
        }`}
      >
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFECE6] bg-white px-4 py-3 dark:border-[#2C2A24] dark:bg-[#1C1B18] sm:px-5">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FFF7E8] text-[#734A00] ring-1 ring-[#FFCD71] dark:bg-[#2B2316] dark:text-[#FFCD71] dark:ring-[#4A3B22]">
              <HeaderIcon className="h-4 w-4 text-[#F5A623]" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2
                  id="preview-modal-title"
                  className="truncate text-sm font-bold text-[#131313] dark:text-[#F5F4F0] sm:text-base"
                >
                  {resource.title || 'Document Preview'}
                </h2>
                {subjectCode && (
                  <span className="shrink-0 rounded-md bg-[#FFF7E8] px-2 py-0.5 font-mono text-[11px] font-bold text-[#734A00] ring-1 ring-[#FDE6BD] dark:bg-[#2B2316] dark:text-[#FFCD71] dark:ring-[#4A3B22]">
                    {subjectCode}
                  </span>
                )}
              </div>
              {resource.subtitle && (
                <p className="truncate font-mono text-[11px] text-[#737373] dark:text-[#A19E95]">
                  {resource.subtitle}
                </p>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {previewKind === 'image' && previewUrl && (
              <button
                type="button"
                onClick={() => setIsImageZoomed((z) => !z)}
                aria-label={isImageZoomed ? 'Zoom out' : 'Zoom in'}
                title={isImageZoomed ? 'Fit to screen' : 'Zoom in'}
                className="rounded-xl border border-[#EFECE6] bg-[#FBFBF9] p-1.5 text-[#737373] transition-colors hover:border-[#FFCD71] hover:bg-[#FFF7E8] hover:text-[#131313] dark:border-[#2C2A24] dark:bg-[#161512] dark:text-[#A19E95] dark:hover:border-[#F5A623] dark:hover:bg-[#2B2316] dark:hover:text-[#F5F4F0]"
              >
                {isImageZoomed ? (
                  <ZoomOut className="h-4 w-4" />
                ) : (
                  <ZoomIn className="h-4 w-4" />
                )}
              </button>
            )}
            {downloadUrl && (
              <a
                href={downloadUrl}
                download
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#FFF7E8] px-3 py-1.5 text-xs font-semibold text-[#734A00] ring-1 ring-[#FFCD71]/70 transition-colors hover:bg-[#FEEBC8] dark:bg-[#2B2316] dark:text-[#FFCD71] dark:ring-[#4A3B22] dark:hover:bg-[#382D1C]"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download</span>
              </a>
            )}
            <button
              type="button"
              onClick={() => setIsFullscreen((f) => !f)}
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen preview'}
              title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen preview'}
              className="rounded-xl border border-[#EFECE6] bg-[#FBFBF9] p-1.5 text-[#737373] transition-colors hover:border-[#FFCD71] hover:bg-[#FFF7E8] hover:text-[#131313] dark:border-[#2C2A24] dark:bg-[#161512] dark:text-[#A19E95] dark:hover:border-[#F5A623] dark:hover:bg-[#2B2316] dark:hover:text-[#F5F4F0]"
            >
              {isFullscreen ? (
                <Minimize2 className="h-4 w-4" />
              ) : (
                <Maximize2 className="h-4 w-4" />
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close preview modal"
              title="Close (Esc)"
              className="rounded-xl p-1.5 text-[#737373] transition-colors hover:bg-[#F6F6F3] hover:text-[#131313] dark:text-[#A19E95] dark:hover:bg-[#25231F] dark:hover:text-[#F5F4F0]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Embedded Viewer Body */}
        <div className="relative flex-1 overflow-hidden bg-[#F6F6F3] dark:bg-[#121210]">
          {previewUrl && !loadError ? (
            <>
              {isLoading && (
                <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-2.5 bg-[#F6F6F3]/90 dark:bg-[#121210]/90">
                  <Loader2 className="h-7 w-7 animate-spin text-[#F5A623]" />
                  <p className="text-xs font-medium text-[#737373] dark:text-[#A19E95]">
                    Loading document preview...
                  </p>
                </div>
              )}
              {previewKind === 'image' ? (
                <div
                  className={`flex h-full w-full overflow-auto p-4 ${
                    isImageZoomed
                      ? 'items-start justify-start'
                      : 'items-center justify-center'
                  }`}
                >
                  <img
                    key={previewUrl}
                    src={previewUrl}
                    alt={resource.title || 'Note image preview'}
                    onLoad={() => setIsLoading(false)}
                    onError={() => {
                      setIsLoading(false);
                      setLoadError(true);
                    }}
                    onClick={() => setIsImageZoomed((z) => !z)}
                    className={`cursor-zoom-in rounded-lg bg-white shadow-sm transition-all dark:bg-[#1C1B18] ${
                      isImageZoomed
                        ? 'max-w-none cursor-zoom-out'
                        : 'max-h-full max-w-full object-contain'
                    }`}
                  />
                </div>
              ) : (
                <iframe
                  key={previewUrl}
                  src={previewUrl}
                  title={resource.title || 'Document Preview'}
                  className={`h-full w-full border-0 bg-white dark:bg-[#1C1B18] ${
                    isFullscreen ? '' : 'rounded-b-2xl'
                  }`}
                  allow="autoplay; fullscreen"
                  onLoad={() => setIsLoading(false)}
                  onError={() => {
                    setIsLoading(false);
                    setLoadError(true);
                  }}
                />
              )}
            </>
          ) : (
            <div className="flex h-full flex-col items-center justify-center p-6 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FFF7E8] text-[#734A00] ring-1 ring-[#FFCD71] dark:bg-[#2B2316] dark:text-[#FFCD71] dark:ring-[#4A3B22]">
                <FileText className="h-6 w-6 text-[#F5A623]" />
              </div>
              <p className="mt-3 text-sm font-bold text-[#131313] dark:text-[#F5F4F0]">
                {loadError
                  ? 'Could not render this preview inline'
                  : 'Preview unavailable for this resource link'}
              </p>
              <p className="mt-1 max-w-sm text-xs text-[#737373] dark:text-[#A19E95]">
                Use Download to save the file directly to your device, or open it if it is an external folder.
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                {downloadUrl && (
                  <a
                    href={downloadUrl}
                    download
                    className="inline-flex items-center gap-2 rounded-xl bg-[#131313] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2A2A2A] dark:bg-[#FFCD71] dark:text-[#131313] dark:hover:bg-[#F5A623]"
                  >
                    <Download className="h-3.5 w-3.5 text-[#FFCD71] dark:text-[#131313]" />
                    <span>Download Resource</span>
                  </a>
                )}
                {resource.url && resource.url !== '#' && (
                  <a
                    href={resource.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#EFECE6] bg-white px-4 py-2 text-xs font-semibold text-[#131313] hover:bg-[#FFF7E8] dark:border-[#2C2A24] dark:bg-[#1C1B18] dark:text-[#F5F4F0] dark:hover:bg-[#2B2316]"
                  >
                    <span>Open Original</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
