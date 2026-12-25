import test from 'node:test';
import assert from 'node:assert/strict';
import type { Entry } from '../src/types';
import { sortEditorEntries } from '../src/services/editorSorting';

const entry = (id: string, extra: Partial<Entry>) => ({ id, title: id, type: 'work', status: 'published', updatedAt: '', ...extra } as Entry);
const a = entry('a', { title: '回 Study 10', titleZh: '回', date: '2024–2026', updatedAt: '2026-12-01T00:00:00Z' });
const b = entry('b', { title: 'Study 2', date: '2020', updatedAt: '2026-12-20T00:00:00Z', status: 'draft', type: 'project' });
const c = entry('c', { title: 'Untitled', date: '?', updatedAt: 'invalid' });
const ids = (values: Entry[]) => values.map(e => e.id);
test('editor sorting is view-only, uses natural titles and keeps undated entries last', () => {
  const values = [c, a, b];
  assert.deepEqual(ids(sortEditorEntries(values, 'title-asc')), ['b', 'a', 'c']);
  assert.deepEqual(ids(sortEditorEntries(values, 'title-desc')), ['c', 'a', 'b']);
  assert.deepEqual(ids(sortEditorEntries(values, 'date-desc')), ['a', 'b', 'c']);
  assert.deepEqual(ids(sortEditorEntries(values, 'date-asc')), ['b', 'a', 'c']);
  assert.deepEqual(ids(sortEditorEntries(values, 'current')), ['c', 'a', 'b']);
  assert.deepEqual(ids(values), ['c', 'a', 'b']);
});
test('editor timestamp, type and status sorts handle missing dates and work on filtered subsets', () => {
  assert.deepEqual(ids(sortEditorEntries([a,b,c], 'updated-desc')), ['b','a','c']);
  assert.deepEqual(ids(sortEditorEntries([a,b,c], 'updated-asc')), ['a','b','c']);
  assert.equal(sortEditorEntries([a,b,c], 'type')[0].id, 'b');
  assert.equal(sortEditorEntries([a,b,c], 'status')[0].id, 'b');
  assert.deepEqual(ids(sortEditorEntries([a,b,c].filter(e => e.status === 'draft'), 'title-asc')), ['b']);
});
