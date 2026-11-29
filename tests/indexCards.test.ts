import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { IndexView } from '../src/components/IndexView';
import type { Entry, Tag } from '../src/types';

test('tiles retain complete, independent subject links within a two-line container', () => {
  const tags = ['time and the durational', 'books and bookish things', 'archives and records'].map((label, index) => ({ id: `tag-${index}`, label } as Tag));
  const entry = { id: 'test-work', slug: 'test-work', title: 'A work', type: 'work', status: 'published', images: [{ id: 'cover', url: 'https://example.org/cover.jpg' }], tagIds: tags.map(tag => tag.id) } as Entry;
  const page = renderToStaticMarkup(React.createElement(IndexView, {
    entries: [entry], tags, onSelectEntry() {}, onSelectTag() {},
    state: { searchQuery: '', selectedType: 'all', displayMode: 'cards', sort: null },
  }));
  const card = page.match(/<article\b[\s\S]*?<\/article>/)?.[0] || '';
  assert.ok(card.includes('href="/tag/tag-0/"'));
  assert.ok(card.includes('time and the durational'));
  assert.ok(card.includes('href="/tag/tag-1/"'));
  assert.ok(card.includes('books and bookish things'));
  assert.ok(!card.includes('href="/tag/tag-2/"'));
  assert.ok(card.includes('+1'));

  assert.ok(card.includes('class="block w-full h-full object-contain"'));
  assert.ok(!card.includes('object-cover'));
  assert.ok(!card.includes('aspect-[4/3]'));
  assert.ok(card.includes('index-card-subjects'));

  assert.ok(!card.includes('truncate'));
  assert.ok(!card.includes('Open →'));
  assert.ok(page.includes('1 entry'));
  assert.ok(page.includes('placeholder="Search title, term, medium or concept…"'));
  assert.ok(page.includes('Browse by subject'));
  assert.ok(page.includes('id="index-subjects"'));
  assert.ok(page.indexOf('Browse by subject') < page.indexOf('<article'));
  assert.ok(!page.includes('Search entries on mobile'));
  assert.equal((page.match(/type="search"/g) || []).length, 1);
});

test('image-less tiles have one hybrid title, their type/date and the matching hover colour', () => {
  const entry = { id: 'b-side', slug: 'b-side', title: 'b-side books', type: 'project', status: 'published', date: '2024–', tagIds: [] } as Entry;
  const page = renderToStaticMarkup(React.createElement(IndexView, {
    entries: [entry], onSelectEntry() {},
    state: { searchQuery: '', selectedType: 'all', displayMode: 'cards', sort: null },
  }));
  const card = page.match(/<article\b[\s\S]*?<\/article>/)?.[0] || '';
  assert.ok(card.includes('index-type-card'));
  assert.ok(card.includes('--entry-hover:#e9edf0'));
  assert.ok(card.includes('2024–'));
  assert.equal((card.match(/<h3\b/g) || []).length, 1);
  assert.ok(!card.includes('<img'));
  assert.ok(page.includes('index-card-grid'));
  assert.ok(page.includes('Browse by subject'));
});
