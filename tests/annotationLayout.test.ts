import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { placeMarginNotes } from '../src/services/annotationLayout';
import { formatAnnotationDate } from '../src/services/annotations';
import { NoteBodyLayout, NoteTextBlock } from '../src/components/NoteAnnotations';
import type { Entry } from '../src/types';
import { createAnnotationAnchor } from '../src/services/annotations';
import type { NumberedAnnotation } from '../src/services/annotationRendering';

test('long annotations move other margin notes down without changing prose positions', () => {
  const layout = placeMarginNotes([
    { id: 'first', anchorTop: 20, height: 320 },
    { id: 'second', anchorTop: 80, height: 60 },
    { id: 'third', anchorTop: 600, height: 50 },
  ]);
  assert.deepEqual(layout.positions, { first: 20, second: 364, third: 600 });
  assert.equal(layout.height, 650);
  assert.equal(placeMarginNotes([]).height, 0);
});

test('dates use zero-padded day.month.year independently of locale or timezone', () => {
  assert.equal(formatAnnotationDate('2026-12-15'), '15.12.2026');
  assert.equal(formatAnnotationDate('2026-01-02'), '02.01.2026');
  assert.equal(formatAnnotationDate('2026'), '2026');
});

test('desktop notes share an independent rail; mobile disclosures stay under their paragraphs', () => {
  const block = { id: 'body', type: 'text' as const, content: 'First paragraph.\n\nSecond paragraph.' };
  const entry = { id: 'note', slug: 'note', title: 'Note', type: 'note', blocks: [block] } as Entry;
  const margin: NumberedAnnotation = { number: 1, note: { id: 'one', placement: 'margin', date: '2026-12-15', text: 'A very long annotation', images: [], anchor: createAnnotationAnchor('body', block.content, 0, 5) } };
  const text = (value: string) => value;
  const html = renderToStaticMarkup(React.createElement(NoteBodyLayout, { margins: [margin], entry, renderText: text, onOpen() {}, children: React.createElement(NoteTextBlock, { block, margins: [margin], entry, entries: [entry], renderTree: node => node, renderText: text, onOpen() {} }) }));
  assert.equal((html.match(/class="public-note-rail"/g) || []).length, 1);
  assert.ok(!html.includes('public-annotation-margin'));
  assert.ok(html.indexOf('Second paragraph.') < html.indexOf('class="public-note-rail"'));
  assert.ok(html.includes('data-mobile-note="one"'));
  assert.ok(html.includes('15.12.2026'));
  assert.match(html, /datetime="2026-12-15"/i);
});
