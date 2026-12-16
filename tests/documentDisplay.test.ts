import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { DocumentReader } from '../src/components/LazyDocumentReader';
import { documentDownloadUrl } from '../src/components/DocumentDownload';
import type { DocumentReaderBlock } from '../src/types';

const document: DocumentReaderBlock = {
  id: 'notes',
  type: 'document_reader',
  sourceType: 'pdf',
  title: 'some annotated notes',
  description: 'Download a copy.',
  pdfUrl: 'https://raw.githubusercontent.com/shuart-shuart/shuART/main/public/media/notes.pdf',
  pdfFileName: 'notes.pdf',
};

test('download-only documents render a file link without mounting the inline reader', () => {
  const html = renderToStaticMarkup(createElement(DocumentReader, { block: { ...document, displayMode: 'download_only' } }));
  assert.match(html, /some annotated notes/);
  assert.match(html, /Download a copy/);
  assert.match(html, /href="https:\/\/raw\.githubusercontent\.com\/shuart-shuart\/shuART\/main\/public\/media\/notes\.pdf" download="notes\.pdf"/);
  assert.doesNotMatch(html, /Loading document|Document reader for|iframe|canvas/);
  assert.match(renderToStaticMarkup(createElement(DocumentReader, { block: document })), /View some annotated notes/);
});

test('download URLs prefer the attached file and reject unsupported schemes', () => {
  assert.equal(documentDownloadUrl({ ...document, originalFileUrl: 'https://example.com/original.pdf' }), 'https://example.com/original.pdf');
  assert.equal(documentDownloadUrl({ ...document, originalFileUrl: 'javascript:alert(1)' }), undefined);
  assert.equal(documentDownloadUrl({ ...document, pdfUrl: ' ' }), undefined);
});
