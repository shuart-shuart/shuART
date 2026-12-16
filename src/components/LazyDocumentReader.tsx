import React, { lazy, Suspense } from 'react';
import type { DocumentReaderBlock } from '../types';
import { DocumentDownload, documentDownloadUrl } from './DocumentDownload';
import { renderFormattedText } from '../services/formatting';
const Reader = lazy(() => import('./DocumentReader').then(module => ({ default: module.DocumentReader })));
export function DocumentReader({ block }: { block: DocumentReaderBlock }) {
  if (block.displayMode === 'download_only') {
    return (
      <section className="my-6 flex flex-wrap items-start justify-between gap-x-6 gap-y-2 border-y border-black/10 py-4">
        <div className="min-w-0">
          <h3 className="font-editorial text-lg text-black">{renderFormattedText(block.title)}</h3>
          {block.description && <p className="mt-1 text-sm text-black/65">{renderFormattedText(block.description)}</p>}
        </div>
        <DocumentDownload block={block} />
      </section>
    );
  }
  const url = documentDownloadUrl(block);
  if (block.sourceType === 'pdf' && !url) return null;
  return <Suspense fallback={<section className="py-6 space-y-2 text-sm text-black/65">{url && <a href={url} target="_blank" rel="noopener noreferrer" className="underline decoration-dotted">View {renderFormattedText(block.title || 'document')}</a>}{block.description && <p>{renderFormattedText(block.description)}</p>}</section>}><Reader block={block} /></Suspense>;
}
