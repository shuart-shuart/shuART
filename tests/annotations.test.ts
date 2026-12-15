import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { ContentBlock, Entry, NoteAnnotation } from '../src/types';
import { annotationBlockText, annotationIsAttached, annotationPreviewHtml, annotationValidationError, createAnnotationAnchor, resolveAnnotationAnchor } from '../src/services/annotations';
import { NoteAnnotationsEditor } from '../src/components/editor/NoteAnnotationsEditor';
import { prepareArchiveMedia, type ArchiveBundle } from '../src/services/githubPublishing';
import { mergeArchive } from '../src/services/archiveMerge';

const block: ContentBlock = { id: 'prose', type: 'text', content: 'A copied page carries [bold]marks and dust[/bold].' };
const anchor = createAnnotationAnchor('prose', 'A copied page carries marks and dust.', 22, 36);
const margin: NoteAnnotation = { id: 'margin', placement: 'margin', date: '2026-12-15', text: 'A later observation', images: [], anchor };
const entry: Entry = { id: 'note', slug: 'note', title: 'Note', type: 'note', fullText: '', shortDescription: '', tagIds: [], subjects: [], relatedEntryIds: [], status: 'published', createdAt: '', updatedAt: '', blocks: [block], annotations: [margin] };
const bundle: ArchiveBundle = { version: 3, entries: [entry], tags: [], settings: { showWander: true, typography: 'a', updatedAt: '' } };

test('anchors use rendered prose, retain formatting, and follow unique passages after edits', () => {
  assert.equal(annotationBlockText(block), 'A copied page carries marks and dust.');
  assert.ok(annotationIsAttached(margin, [block]));
  assert.ok(annotationIsAttached(margin, [{ ...block, content: 'Preface. ' + block.content }]));
  assert.equal(resolveAnnotationAnchor(anchor, 'The passage was deleted.'), null);
  assert.equal(annotationIsAttached(margin, []), false);
  const html = { id: 'html', type: 'html', content: '<p>Learning <em>学习</em> &amp; copies.</p><script>bad()</script>' } as const;
  assert.equal(annotationBlockText(html), 'Learning 学习 & copies.');
  assert.ok(!annotationPreviewHtml(html).includes('<script'));
});

test('repeated quotes use context and ambiguous replacements require reattachment', () => {
  const text = 'First repeated phrase. Second repeated phrase. Third.';
  const start = text.lastIndexOf('repeated');
  const saved = createAnnotationAnchor('b', text, start, start + 15);
  assert.equal(resolveAnnotationAnchor(saved, text), start);
  assert.equal(resolveAnnotationAnchor({ ...saved, prefix: '', suffix: '' }, text), null);
  const chinese = '前言。 学习笔迹 与复制。';
  const a = createAnnotationAnchor('b', chinese, chinese.indexOf('学习'), chinese.indexOf('学习') + 4);
  assert.equal(a.exact, '学习笔迹');
  assert.equal(resolveAnnotationAnchor(a, '增加前言。' + chinese), a.start + 5);
  assert.equal(createAnnotationAnchor('b', 'aa', 1, 2).start, 1);
  assert.equal(createAnnotationAnchor('b', '  Text   repeated phrase  ', 6, 25).exact, 'repeated phrase');
});

test('calendar dates, empty additions, media-only additions and unique IDs are validated', () => {
  const addition: NoteAnnotation = { id: 'addition', placement: 'addition', date: '2026-12-16', text: '', images: [{ id: 'gif', url: 'https://example.org/loop.gif' }] };
  assert.equal(annotationValidationError([addition]), null);
  assert.ok(annotationValidationError([{ ...addition, images: [] }]));
  assert.ok(annotationValidationError([{ ...margin, date: '2026-02-30' }]));
  assert.ok(annotationValidationError([margin, margin]));
});

test('annotation text and GIF uploads publish and survive independent repository edits', async () => {
  const addition: NoteAnnotation = { id: 'addition', placement: 'addition', date: '2026-12-16', text: 'A loop', images: [{ id: 'gif', url: 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==' }] };
  const local = structuredClone(bundle);
  local.entries[0].annotations!.push(addition);
  const remote = structuredClone(bundle);
  remote.entries[0].title = 'Changed independently';
  const merged = mergeArchive(bundle, local, remote);
  assert.equal(merged.entries[0].annotations!.length, 2);
  assert.equal(merged.entries[0].title, 'Changed independently');
  const prepared = await prepareArchiveMedia(merged);
  assert.equal(prepared.media.length, 1);
  assert.match(prepared.media[0].path, /\.gif$/);
  assert.match(prepared.bundle.entries[0].annotations![1].images[0].url, /^https:\/\/raw\.githubusercontent\.com\//);
  assert.equal(prepared.bundle.entries[0].annotations![0].anchor!.blockId, 'prose');
  const conflicting = structuredClone(local);
  conflicting.entries[0].annotations![0].text = 'Another edit';
  assert.throws(() => mergeArchive(bundle, local, conflicting), /Publishing stopped/);
});

test('editor exposes separate addition action and safe finished text without a nested form', () => {
  const html = renderToStaticMarkup(React.createElement('form', null, React.createElement(NoteAnnotationsEditor, { title: 'Note', entryId: 'note', blocks: [block], entries: [entry], annotations: [margin], onChange() {}, onPendingChange() {} })));
  assert.ok(html.includes('Add addition'));
  assert.ok(html.includes('data-annotation-block="prose"'));
  assert.ok(html.includes('<strong>marks and dust</strong>'));
  assert.equal((html.match(/<form/g) || []).length, 1);
  assert.ok(html.includes('Reattach to selected passage'));
});
