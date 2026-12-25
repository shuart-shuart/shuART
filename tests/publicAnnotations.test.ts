import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { EntryDetail } from '../src/components/EntryDetail';
import { annotatedNoteRows, renderedNodeText } from '../src/services/annotationRendering';
import { createAnnotationAnchor } from '../src/services/annotations';
import { noteAnnotationModel } from '../src/components/NoteAnnotations';
import { parsedHtml } from '../src/services/glossary';
import type { Entry, NoteAnnotation } from '../src/types';

const html = '<p>First <em>marks and dust</em>.</p>\n<p>A later paragraph.</p>';
const raw = 'First marks and dust.\nA later paragraph.';
const margin: NoteAnnotation = { id: 'my-margin', placement: 'margin', date: '2026-12-15', text: 'A later thought', images: [], anchor: createAnnotationAnchor('body', raw, 6, 20) };
const addition: NoteAnnotation = { id: 'my-addition', placement: 'addition', date: '2026-12-16', text: 'A dated addition', images: [{ id: 'gif', url: 'https://example.org/loop.gif', caption: 'A sample loop' }] };
const entry: Entry = { id: 'sample', slug: 'sample', title: 'Sample', type: 'note', shortDescription: 'Lead text', fullText: '', status: 'published', createdAt: '', updatedAt: '', blocks: [{ id: 'body', type: 'html', content: html }], tagIds: [], subjects: [], relatedEntryIds: [], annotations: [addition, margin] };
const render = (value: Entry) => renderToStaticMarkup(React.createElement(EntryDetail, { entry: value, allEntries: [value], tags: [], onSelectEntry() {}, onFilterBySubject() {}, onNavigateBack() {}, onRandomWander() {}, showWander: false, isEditorLoggedIn: false, onEditEntry() {} }));

test('public annotation rows preserve formatting and attach the margin to its actual paragraph', () => {
  const rows = annotatedNoteRows(parsedHtml(html), [{ note: margin, number: 1 }], item => React.createElement('a', { href: '?annotation=' + item.note.id }, String(item.number)));
  assert.equal(rows.length, 2);
  assert.equal(rows[0].notes[0].note.id, margin.id);
  assert.equal(rows[1].notes.length, 0);
  const output = renderToStaticMarkup(React.createElement(React.Fragment, null, rows[0].content));
  assert.ok(output.includes('<em><span class="note-passage">marks and dust</span><a'));
  assert.ok(output.includes('?annotation=my-margin'));
});

test('markers selected within an existing hyperlink are rendered after the link', () => {
  const source = '<p>A <a href="https://example.org">linked quote</a> here.</p>';
  const text = renderedNodeText(parsedHtml(source));
  const note = { ...margin, anchor: createAnnotationAnchor('body', text, 2, 8) };
  const rows = annotatedNoteRows(parsedHtml(source), [{ note, number: 1 }], () => React.createElement('a', { href: '?annotation=a' }, '1'));
  const output = renderToStaticMarkup(React.createElement(React.Fragment, null, rows[0].content));
  assert.match(output, /<\/a><a href="\?annotation=a">1<\/a>/);
  assert.equal((output.match(/<a /g) || []).length, 2);
});

test('public rendering includes accessible mobile notes, dates, GIF controls and ordered additions in static HTML', () => {
  const output = render(entry);
  for (const text of ['has-note-margins', 'data-note-reference="my-margin"', 'data-mobile-note="my-margin"', 'annotation-my-margin-mobile', '15 Dec 2026', '16 Dec 2026', 'A dated addition', 'Play loop', 'GIF paused', 'public-annotation-prose', 'Hide annotations']) assert.ok(output.includes(text), text);
  assert.ok(output.indexOf('A later paragraph.') < output.indexOf('A dated addition'));
  assert.ok(!output.includes('src="https://example.org/loop.gif"'), 'SSR must not autoplay a GIF without a still preview');
});

test('missing or ambiguous passages retain their annotations as dated additions', () => {
  const changed = { ...entry, blocks: [{ id: 'body', type: 'text' as const, content: 'Replaced text' }] };
  const model = noteAnnotationModel(changed, [changed]);
  assert.equal(model.margins.length, 0);
  assert.deepEqual(model.additions.map(note => note.id), ['my-margin', 'my-addition']);
  const output = render(changed);
  assert.ok(output.includes('public-annotation-detached-quote'));
  assert.ok(output.includes('marks and dust'));
});

test('entries without annotations and unsupported publication entries retain their existing public layout', () => {
  assert.ok(!render({ ...entry, annotations: [] }).includes('annotated-note-entry'));
  assert.ok(!render({ ...entry, type: 'work', annotations: [] }).includes('annotated-note-entry'));
  assert.ok(!render({ ...entry, type: 'publication' }).includes('public-note-additions'));
});

for (const type of ['work', 'project'] as const) test(`${type} annotations render once as expandable inline notes with additions`, () => {
  const output = render({ ...entry, type });
  assert.ok(output.includes('inline-annotation-entry'));
  assert.ok(output.includes('data-mobile-note="my-margin"'));
  assert.ok(output.includes('A dated addition'));
  assert.ok(!output.includes('has-note-margins'));
  assert.ok(!output.includes('public-note-rail'));
  assert.equal((output.match(/A later thought/g) || []).length, 1);
});

