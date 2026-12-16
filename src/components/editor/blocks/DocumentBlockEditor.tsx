import React from 'react';
import type { ContentBlock, Entry, DocumentReaderBlock } from '../../../types';
import { uploadEntryFileToStorage } from '../../../services/mediaUploads';
import { FormattedField } from '../FormattedField';
import type { BlockUploadState } from './uploadState';

interface Props {
  block: DocumentReaderBlock;
  entryId: string;
  allEntries: Entry[];
  onUpdateBlock: (updated: ContentBlock) => void;
  upload: BlockUploadState;
}

/** Editor for a document reader block: PDF or page-image uploads, page order and download options. */
export function DocumentBlockEditor({ block, entryId, allEntries, onUpdateBlock, upload }: Props) {
  const { isUploading, setIsUploading, setUploadError, setUploadProgressMsg } = upload;
  // ---------------- Handlers for Document Reader Block ----------------
  const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
      setUploadError('Please select a valid PDF file.');
      return;
    }

    setIsUploading(true);
    setUploadError(null);
    setUploadProgressMsg(`Uploading PDF "${file.name}"…`);

    const docBlock = block as DocumentReaderBlock;

    try {
      const uploaded = await uploadEntryFileToStorage(file, entryId, 'documents');
      onUpdateBlock({
        ...docBlock,
        pdfUrl: uploaded.url,
        pdfStoragePath: uploaded.storagePath,
        pdfFileName: file.name,
        pdfFileSize: uploaded.fileSize,
        originalFileUrl: uploaded.url,
        originalFileName: file.name,
        allowDownload: docBlock.allowDownload !== undefined ? docBlock.allowDownload : true,
        title: docBlock.title || file.name.replace(/\.[^/.]+$/, ''),
      });
      setUploadProgressMsg(null);
    } catch (err: any) {
      setUploadError('PDF upload error: ' + (err.message || String(err)));
    } finally {
      setIsUploading(false);
      e.target.value = '';
    }
  };

  const handleOriginalDownloadUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    setUploadError(null);
    setUploadProgressMsg(`Uploading downloadable file "${file.name}"…`);

    const docBlock = block as DocumentReaderBlock;

    try {
      const uploaded = await uploadEntryFileToStorage(file, entryId, 'documents');
      onUpdateBlock({
        ...docBlock,
        originalFileUrl: uploaded.url,
        originalFileName: file.name,
        pdfFileSize: uploaded.fileSize,
        allowDownload: true, // Automatically enable download for the uploaded file
      });
      setUploadProgressMsg(null);
    } catch (err: any) {
      setUploadError('Download file upload error: ' + (err.message || String(err)));
    } finally {
      setIsUploading(false);
      e.target.value = '';
    }
  };

  const handlePageImagesUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setIsUploading(true);
    setUploadError(null);
    setUploadProgressMsg(`Uploading ${files.length} page scan(s)…`);

    const docBlock = block as DocumentReaderBlock;
    const currentPages = [...(docBlock.pages || [])];

    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        setUploadProgressMsg(`Uploading page scan ${i + 1} of ${files.length}…`);
        const uploaded = await uploadEntryFileToStorage(file, entryId, 'pages');
        currentPages.push({
          id: uploaded.id,
          url: uploaded.url,
          pageNumber: currentPages.length + 1,
          caption: '',
          storagePath: uploaded.storagePath,
        });
      }
      onUpdateBlock({
        ...docBlock,
        pages: currentPages,
      });
      setUploadProgressMsg(null);
    } catch (err: any) {
      setUploadError('Page upload error: ' + (err.message || String(err)));
    } finally {
      setIsUploading(false);
      e.target.value = '';
    }
  };

  const moveDocumentPage = (pageIdx: number, dir: 'up' | 'down') => {
    const docBlock = block as DocumentReaderBlock;
    const pgs = [...(docBlock.pages || [])];
    const targetIdx = dir === 'up' ? pageIdx - 1 : pageIdx + 1;
    if (targetIdx < 0 || targetIdx >= pgs.length) return;
    const temp = pgs[pageIdx];
    pgs[pageIdx] = pgs[targetIdx];
    pgs[targetIdx] = temp;
    // Update sequential page numbers
    pgs.forEach((p, i) => {
      p.pageNumber = i + 1;
    });
    onUpdateBlock({ ...docBlock, pages: pgs });
  };

  const removeDocumentPage = (pageIdx: number) => {
    const docBlock = block as DocumentReaderBlock;
    const pgs = (docBlock.pages || []).filter((_, i) => i !== pageIdx);
    pgs.forEach((p, i) => {
      p.pageNumber = i + 1;
    });
    onUpdateBlock({ ...docBlock, pages: pgs });
  };

  const updateDocumentPageCaption = (pageIdx: number, caption: string) => {
    const docBlock = block as DocumentReaderBlock;
    const pgs = (docBlock.pages || []).map((p, i) => (i === pageIdx ? { ...p, caption } : p));
    onUpdateBlock({ ...docBlock, pages: pgs });
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-[11px] font-mono-quiet text-black/60">
            Document Title *
          </label>
          <input
            type="text"
            value={(block as DocumentReaderBlock).title}
            onChange={(e) =>
              onUpdateBlock({ ...block, title: e.target.value } as DocumentReaderBlock)
            }
            placeholder="e.g. Part Time Book Club Issue 01"
            className="w-full p-2 border border-black/25 text-xs font-sans focus:outline-none focus:border-black"
            required
          />
        </div>

        <div>
          <label className="block text-[11px] font-mono-quiet text-black/60">
            Source Type
          </label>
          <select
            value={(block as DocumentReaderBlock).sourceType}
            onChange={(e) =>
              onUpdateBlock({
                ...block,
                sourceType: e.target.value as 'pdf' | 'page_images',
              } as DocumentReaderBlock)
            }
            className="w-full p-2 border border-black/25 text-xs font-mono-quiet bg-white focus:outline-none focus:border-black"
          >
            <option value="pdf">PDF document</option>
            <option value="page_images">Ordered Page Images (Zine / Scans)</option>
          </select>
        </div>
      </div>

      <label className="block space-y-1">
        <span className="block text-[11px] font-mono-quiet text-black/60">Display</span>
        <select className="w-full border border-black/25 bg-white p-2 text-xs"
          value={block.displayMode === 'download_only' ? 'download_only' : block.allowDownload === false ? 'view_only' : 'inline'}
          onChange={event => onUpdateBlock({
            ...block,
            displayMode: event.target.value === 'download_only' ? 'download_only' : 'inline',
            allowDownload: event.target.value !== 'view_only',
          })}>
          <option value="inline">Reader and download</option>
          <option value="view_only">Reader only</option>
          <option value="download_only">Download only</option>
        </select>
      </label>

      {/* Sub-form 3A: PDF Document Upload */}
      {(block as DocumentReaderBlock).sourceType === 'pdf' && (
        <div className="p-4 border border-black/15 bg-black/[0.015] space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <label className="inline-flex items-center px-4 py-2 border border-black text-xs font-mono-quiet cursor-pointer hover:bg-black hover:text-white transition-colors">
              <span>Upload PDF (up to 2 MB)</span>
              <input
                type="file"
                accept="application/pdf,.pdf"
                onChange={handlePdfUpload}
                disabled={isUploading}
                className="hidden"
              />
            </label>
            {(block as DocumentReaderBlock).pdfUrl && (
              <div className="text-xs font-mono-quiet text-black/70">
                File: <span className="font-medium text-black">{(block as DocumentReaderBlock).pdfFileName || 'document.pdf'}</span>
                {(block as DocumentReaderBlock).pdfFileSize && (
                  <span className="text-black/40 ml-1.5">({(block as DocumentReaderBlock).pdfFileSize})</span>
                )}
              </div>
            )}
          </div>

          {/* Direct PDF URL input for existing/external files */}
          <div>
            <label className="block text-[11px] font-mono-quiet text-black/60">
              Or Direct PDF URL:
            </label>
            <input
              type="text"
              value={(block as DocumentReaderBlock).pdfUrl || ''}
              onChange={(e) =>
                onUpdateBlock({
                  ...block,
                  pdfUrl: e.target.value,
                  originalFileUrl: block.originalFileUrl === block.pdfUrl ? undefined : block.originalFileUrl,
                } as DocumentReaderBlock)
              }
              placeholder="https://.../document.pdf"
              className="w-full p-1.5 border border-black/20 text-xs font-mono-quiet bg-white"
            />
          </div>
        </div>
      )}

      {/* Sub-form 3B: Page Images Upload */}
      {block.sourceType === 'page_images' && block.displayMode !== 'download_only' && (
        <div className="p-4 border border-black/15 bg-black/[0.015] space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] font-mono-quiet text-black/60">
                Page Presentation Mode *
              </label>
              <select
                value={(block as DocumentReaderBlock).pageType || 'individual_pages'}
                onChange={(e) =>
                  onUpdateBlock({
                    ...block,
                    pageType: e.target.value as 'individual_pages' | 'already_composed_spreads',
                  } as DocumentReaderBlock)
                }
                className="w-full p-2 border border-black/25 text-xs font-mono-quiet bg-white focus:outline-none focus:border-black"
              >
                <option value="individual_pages">
                  Individual Pages (allows Single or Paired Spread views)
                </option>
                <option value="already_composed_spreads">
                  Already-Composed Spreads (displays pre-composed spreads intact)
                </option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-mono-quiet text-black/60">
                Upload Pages / Spreads
              </label>
              <label className="inline-flex items-center px-4 py-2 border border-black text-xs font-mono-quiet cursor-pointer hover:bg-black hover:text-white transition-colors">
                <span>+ Upload Page Scans</span>
                <input
                  type="file"
                  multiple
                  accept="image/*"
                  onChange={handlePageImagesUpload}
                  disabled={isUploading}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {/* Ordered Page Scans List */}
          {((block as DocumentReaderBlock).pages || []).length > 0 ? (
            <div className="space-y-2 pt-2">
              <div className="text-[11px] font-mono-quiet text-black/50">
                Pages list ({((block as DocumentReaderBlock).pages || []).length} pages). Drag or use arrows to reorder:
              </div>
              <div className="max-h-64 overflow-y-auto space-y-2 border border-black/10 p-2 bg-white">
                {((block as DocumentReaderBlock).pages || []).map((page, pIdx) => (
                  <div key={page.id || pIdx} className="flex items-center gap-3 p-2 border border-black/10 bg-black/[0.01]">
                    <img
                      src={page.url}
                      alt={`Page ${pIdx + 1}`}
                      className="w-12 h-14 object-contain border border-black/15 bg-white shrink-0"
                    />
                    <div className="flex-1 text-xs font-mono-quiet space-y-1">
                      <span className="font-bold text-black mr-2">Page #{pIdx + 1}</span>
                      <FormattedField
                        placeholder="Optional page caption or folio title (supports Title Style & Hyperlinks)…"
                        value={page.caption || ''}
                        onChange={(val) => updateDocumentPageCaption(pIdx, val)}
                        allEntries={allEntries}
                      />
                    </div>
                    <div className="flex items-center gap-1 font-mono-quiet text-xs shrink-0">
                      <button
                        type="button"
                        onClick={() => moveDocumentPage(pIdx, 'up')}
                        disabled={pIdx === 0}
                        className="px-1.5 py-0.5 border border-black/20 disabled:opacity-20"
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        onClick={() => moveDocumentPage(pIdx, 'down')}
                        disabled={pIdx === ((block as DocumentReaderBlock).pages || []).length - 1}
                        className="px-1.5 py-0.5 border border-black/20 disabled:opacity-20"
                      >
                        ↓
                      </button>
                      <button
                        type="button"
                        onClick={() => removeDocumentPage(pIdx)}
                        className="px-1.5 py-0.5 border border-red-200 text-red-700"
                      >
                        ×
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="text-xs font-editorial italic text-black/40 py-2">
              No page images uploaded yet. Upload individual pages or book spreads above.
            </div>
          )}
        </div>
      )}

      {(block.displayMode === 'download_only' || block.allowDownload !== false) && (
        <div className="space-y-3">
          {block.sourceType === 'page_images' && (
            <label className="inline-flex cursor-pointer items-center border border-black/25 px-3 py-2 text-xs">
              Upload download file (up to 2 MB)
              <input type="file" onChange={handleOriginalDownloadUpload} disabled={isUploading} className="sr-only" />
            </label>
          )}
          {block.originalFileName && <p className="text-xs text-black/65">{block.originalFileName}</p>}
          <label className="block space-y-1 text-xs">
            <span>Download URL{block.pdfUrl ? ' (optional override)' : ''}</span>
            <input type="text" value={block.originalFileUrl || ''}
              onChange={event => onUpdateBlock({ ...block, originalFileUrl: event.target.value })}
              placeholder="https://…/document.pdf"
              className="w-full border border-black/20 bg-white p-2 text-xs" />
          </label>
        </div>
      )}

      {/* Description / Colophon field */}
      <div>
        <label className="block text-[11px] font-mono-quiet text-black/60">
          Document Colophon / Description (Optional)
        </label>
        <textarea
          rows={2}
          value={(block as DocumentReaderBlock).description || ''}
          onChange={(e) =>
            onUpdateBlock({ ...block, description: e.target.value } as DocumentReaderBlock)
          }
          placeholder="e.g. Risograph-printed edition of 100, 24 pages, published by 述书 / SS."
          className="w-full p-2 border border-black/25 text-xs font-sans focus:outline-none focus:border-black"
        />
      </div>
    </div>
  );
}
