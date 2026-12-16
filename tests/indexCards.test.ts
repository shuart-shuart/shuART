import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { IndexView } from '../src/components/IndexView';
import type { Entry, Tag } from '../src/types';

test('tiles retain complete, independent subject links within a two-line container', () => {
  const tags = ['time and the durational', 'books and bookish things', 'archives and records'].map((label, index) => ({ id: `tag-${index}`, label } as Tag));
  const entry = { id: 'test-work', slug: 'test-work', title: 'A work', type: 'work', status: 'published', images: [{ id: 'cover', url: 'https://example.org/cover.jpg' }], tagIds: tags.map(tag => tag.id) } as unknown as Entry;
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

  assert.ok(card.includes('class="artwork-image block w-full h-auto"'));
  assert.ok(!card.includes('object-cover'));
  assert.ok(!card.includes('aspect-[4/3]'));
  assert.ok(card.includes('index-card-subjects'));

  assert.ok(!card.includes('truncate'));
  assert.ok(!card.includes('Open →'));
  assert.ok(page.replace(/<[^>]+>/g,'').includes('1 entry'));
  assert.ok(page.includes('placeholder="search the index"'));
  assert.ok(page.includes('Filter by subjects'));
  assert.ok(page.includes('aria-haspopup="dialog"'));
  assert.ok(page.indexOf('Filter by subjects') < page.indexOf('<article'));
  assert.ok(!page.includes('Search entries on mobile'));
  assert.equal((page.match(/type="search"/g) || []).length, 1);
});

test('image-less tiles have one hybrid title, their type/date and the matching hover colour', () => {
  const entry = { id: 'b-side', slug: 'b-side', title: 'b-side books', type: 'project', status: 'published', date: '2024–', tagIds: [] } as unknown as Entry;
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
  assert.ok(page.includes('index-sort-trigger'));
  assert.ok(page.includes('Filter by subjects'));
});


test('directory headings retain five columns, count all matching types, and separate filters from sorting', () => {
 const entries = [
  {id:'one',slug:'one',title:'One',type:'work',date:'2024',status:'published',tagIds:[]},
  {id:'two',slug:'two',title:'Two',type:'project',date:'2024',status:'published',tagIds:[]},
  {id:'three',slug:'three',title:'Three',type:'publication',date:'2024',status:'published',tagIds:[]},
  {id:'four',slug:'four',title:'Four',type:'note',date:'2024',status:'published',tagIds:[]},
 ] as unknown as Entry[];
 const render = (selectedTypes:Entry['type'][]) => renderToStaticMarkup(React.createElement(IndexView,{entries,onSelectEntry(){},state:{searchQuery:'',selectedTypes,displayMode:'directory',sort:null}}));
 const page = render([]);
 assert.ok(/Title \(.*?<span[^>]*>4<\/span>\)/.test(page));
 assert.ok(/<button(?=[^>]*aria-pressed="true")(?=[^>]*aria-label="Directory view")/.test(page));
 assert.equal((page.match(/class="index-directory-row"/g)||[]).length,4);
 assert.equal((page.match(/<td class="index-year">2024<\/td>/g)||[]).length,4);
 assert.ok(!page.includes('index-group-row'));
 assert.ok(!page.includes('index-type-tabs'));
 assert.ok(!page.includes('index-sort-trigger'));
 assert.ok(page.includes('aria-label="Filter by type"'));
 assert.ok(page.includes('aria-label="Filter by subjects"'));
 // The view toggles carry no hover tooltip, so nothing covers the Sort button beside them.
 assert.equal((page.match(/role="tooltip"/g)||[]).length,0);
 assert.ok(page.includes('aria-label="Tiles view"'));
 assert.ok(page.includes('An evolving index<span aria-hidden="true"> · </span>'));
 assert.ok(page.includes('cataloguing developing ideas, found images, working notes and completed works.'));
 assert.ok(!page.includes('index-title-italic'));
 assert.equal((page.match(/>One<\/span>/g)||[]).length,2);
 assert.ok(!page.includes('<article'));
 const mixed=render(['work','note']);
 assert.ok(/Title \(.*?<span[^>]*>2<\/span>\)/.test(mixed));
 assert.equal((mixed.match(/class="index-directory-row"/g)||[]).length,2);
 assert.ok(mixed.includes('aria-label="Remove type filter: work"'));
 assert.ok(mixed.includes('aria-label="Remove type filter: note"'));
 const defaultPage=renderToStaticMarkup(React.createElement(IndexView,{entries,onSelectEntry(){}}));
 assert.ok(/Title \(.*?<span[^>]*>4<\/span>\)/.test(defaultPage));
});
