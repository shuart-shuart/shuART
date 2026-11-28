import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { IndexView } from '../src/components/IndexView';
import type { Entry, Tag } from '../src/types';

test('tile subjects have separate links, complete labels and an entry link for remaining subjects', () => {
  const tags = ['time and the durational', 'books and bookish things', 'archives and records'].map((label, index) => ({ id: `tag-${index}`, label } as Tag));
  const entry = { id: 'test-work', slug: 'test-work', title: 'A work', type: 'work', status: 'published', tagIds: tags.map(tag => tag.id) } as Entry;
  const page = renderToStaticMarkup(React.createElement(IndexView, {
    entries: [entry], tags, onSelectEntry() {}, onSelectTag() {},
    state: { searchQuery: '', selectedType: 'all', displayMode: 'cards', sort: null },
  }));
  const card = page.match(/<article\b[\s\S]*?<\/article>/)?.[0] || '';
  assert.ok(card.includes('href="#tag/tag-0"'));
  assert.ok(card.includes('time and the durational'));
  assert.ok(card.includes('href="#tag/tag-1"'));
  assert.ok(card.includes('books and bookish things'));
  assert.ok(!card.includes('href="#tag/tag-2"'));
  assert.ok(card.includes('aria-label="View all 3 subjects for A work"'));
  assert.ok(card.includes('>+1</a>'));
  assert.ok(!card.includes('truncate'));
  assert.ok(!card.includes('Open →'));
});
