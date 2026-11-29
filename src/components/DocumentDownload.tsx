import React, { useState } from 'react';
import { Download } from 'lucide-react';
import type { DocumentReaderBlock } from '../types';
import { publicAssetUrl } from '../services/publicAssetUrl';

export function documentDownloadUrl(block: DocumentReaderBlock) {
  const source = block.originalFileUrl?.trim() || block.pdfUrl?.trim();
  if (!source) return undefined;
  const localMedia = /^https:\/\/raw\.githubusercontent\.com\/shuart-shuart\/shuART\/main\/public\/media\/([^/?#]+)$/i.exec(source);
  const path = localMedia ? `/media/${localMedia[1]}` : source;
  const url = publicAssetUrl(path);
  try {
    const resolved = new URL(url || '', 'https://hongshuying.art');
    return ['http:', 'https:'].includes(resolved.protocol) || /^data:application\/pdf;base64,/i.test(path) ? url : undefined;
  } catch {
    return undefined;
  }
}

export function DocumentDownload({ block }: { block: DocumentReaderBlock }) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const url = documentDownloadUrl(block);
  if (!url) return null;
  const filename = block.originalFileName || block.pdfFileName || 'document.pdf';

  async function handleDownload(event: React.MouseEvent<HTMLAnchorElement>) {
    const link = event.currentTarget;
    if (link.protocol === 'data:' || link.origin === window.location.origin) return;
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setFailed(false);
    try {
      const response = await fetch(link.href);
      if (!response.ok) throw new Error('Download unavailable');
      const objectUrl = URL.createObjectURL(await response.blob());
      const download = document.createElement('a');
      download.href = objectUrl;
      download.download = filename;
      document.body.appendChild(download);
      download.click();
      download.remove();
      setTimeout(() => URL.revokeObjectURL(objectUrl), 30000);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className="space-y-1">
      <a href={url} download={filename} onClick={handleDownload} aria-busy={busy}
        className="inline-flex min-h-10 items-center gap-1.5 text-sm text-black underline decoration-dotted underline-offset-4 hover:decoration-solid">
        <Download size={15} aria-hidden="true" />
        {busy ? 'Preparing download…' : `Download${block.pdfFileSize ? ` (${block.pdfFileSize})` : ''}`}
      </a>
      {failed && <span role="status" className="block text-xs text-black/65">
        Direct download is unavailable. <a href={url} target="_blank" rel="noreferrer" className="underline">Open file in a new tab</a>.
      </span>}
    </span>
  );
}
