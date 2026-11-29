import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { IndexSubjectDisclosure } from '../src/components/IndexSubjectDisclosure';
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

  assert.ok(card.includes('class="block w-full h-auto"'));
  assert.ok(!card.includes('object-cover'));
  assert.ok(!card.includes('aspect-[4/3]'));
  assert.ok(card.includes('index-card-subjects'));

  assert.ok(!card.includes('truncate'));
  assert.ok(!card.includes('Open →'));
  assert.ok(page.includes('1 entry'));
  assert.ok(page.includes('placeholder="Search the archive"'));
  assert.ok(page.includes('>Subjects</span>'));
  assert.ok(page.includes('aria-haspopup="dialog"'));
  assert.ok(page.indexOf('>Subjects</span>') < page.indexOf('<article'));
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
  assert.ok(page.includes('index-sort-trigger'));
  assert.ok(page.includes('>Subjects</span>'));
});


test('directory is the default, years remain per entry and counts belong only to the active type', () => {
 const entries = [
  {id:'one',slug:'one',title:'One',type:'work',date:'2024',status:'published',tagIds:[]},
  {id:'two',slug:'two',title:'Two',type:'project',date:'2024',status:'published',tagIds:[]},
 ] as Entry[];
 const render = (selectedType: 'all'|'project') => renderToStaticMarkup(React.createElement(IndexView,{entries,onSelectEntry(){},state:{searchQuery:'',selectedType,displayMode:'directory',sort:null}}));
 const page = render('all');
 assert.ok(page.includes('aria-label="All (2)"'));
 assert.ok(page.includes('aria-label="Projects"'));
 assert.ok(/<button(?=[^>]*aria-pressed="true")(?=[^>]*aria-label="Directory view")/.test(page));
 assert.equal((page.match(/class="index-directory-row"/g)||[]).length,2);
 assert.equal((page.match(/<td class="index-year">2024<\/td>/g)||[]).length,2);
 assert.ok(!page.includes('index-group-row'));
 assert.ok(!page.includes('index-entry-count'));
 assert.ok(!page.includes('index-sort-trigger'));
 assert.ok(!page.includes('>Directory</button>'));
 assert.ok(!page.includes('>Tiles</button>'));
 assert.equal((page.match(/role="tooltip"/g)||[]).length,2);
 assert.ok(page.includes('An evolving index<span aria-hidden="true"> · </span>'));
 assert.ok(page.includes('cataloguing developing ideas, found images, working notes and completed works.'));
 assert.ok(page.includes('index-title-italic" aria-hidden="true"'));
 assert.ok(!page.includes('<article'));
 const projects=render('project');
 assert.ok(projects.includes('aria-label="Projects (1)"'));
 assert.ok(projects.includes('aria-label="All"'));
 const defaultPage=renderToStaticMarkup(React.createElement(IndexView,{entries,onSelectEntry(){}}));
 assert.ok(/<button(?=[^>]*aria-pressed="true")(?=[^>]*aria-label="Directory view")/.test(defaultPage));
});


test('inline subjects expose padded toggle semantics and counts without modal or apply controls', () => {
 const tags=[{id:'scores',label:'scores and notation',count:8},{id:'copies',label:'copying and copies',count:10}] as (Tag&{count:number})[];
 const page=renderToStaticMarkup(React.createElement(IndexSubjectDisclosure,{id:'subjects',open:true,tags,selected:['scores'],onToggle(){}}));
 assert.ok(page.includes('aria-label="Filter by subject"'));
 assert.equal((page.match(/aria-pressed="true"/g)||[]).length,1);
 assert.equal((page.match(/aria-pressed="false"/g)||[]).length,1);
 assert.ok(page.includes('aria-hidden="true">✓</span>'));
 assert.ok(page.includes('class="subject-count">(8)</small>'));
 assert.ok(!page.includes('role="dialog"'));
 assert.ok(!page.includes('Show '));
 const collapsed=renderToStaticMarkup(React.createElement(IndexSubjectDisclosure,{id:'subjects',open:false,tags,selected:[],onToggle(){}}));
 assert.ok(collapsed.includes('hidden=""'));
});
