import test from 'node:test';
import assert from 'node:assert/strict';
import { isPubliclyVisible, isScheduled, toDateTimeLocal, fromDateTimeLocal } from '../src/services/visibility';
import { summarizePublication } from '../src/services/publishSummary';
import { pageMetadata } from '../src/services/seo';
import type { Entry } from '../src/types';
import type { ArchiveBundle } from '../src/services/githubPublishing';

const now = Date.parse('2026-12-20T10:00:00Z');
const entry = (over: Partial<Entry>) => ({ id: 'a', slug: 'a', title: 'A', type: 'work', status: 'published', shortDescription: '', tagIds: [], subjects: [], relatedEntryIds: [], createdAt: '', updatedAt: '', ...over }) as Entry;

test('scheduled entries stay hidden until their publish time; drafts never show', () => {
  assert.equal(isPubliclyVisible(entry({}), now), true);
  assert.equal(isPubliclyVisible(entry({ publishAt: '2026-12-20T10:30:00Z' }), now), false);
  assert.equal(isScheduled(entry({ publishAt: '2026-12-20T10:30:00Z' }), now), true);
  assert.equal(isPubliclyVisible(entry({ publishAt: '2026-12-20T09:59:00Z' }), now), true);
  assert.equal(isPubliclyVisible(entry({ status: 'draft' }), now), false);
  assert.equal(isScheduled(entry({ status: 'draft', publishAt: '2027-01-01T00:00:00Z' }), now), false);
});

test('datetime-local values round-trip through ISO timestamps', () => {
  const iso = fromDateTimeLocal('2026-12-24T18:30')!;
  assert.equal(toDateTimeLocal(iso), '2026-12-24T18:30');
  assert.equal(fromDateTimeLocal(''), undefined);
});

test('publish summary names scheduled entries and SEO ignores entries not yet live', () => {
  const future = new Date(Date.now() + 86400000).toISOString();
  const settings = { about: { title: '', artistName: '', biography: '', contactTitle: '', contactText: '', sections: [] } } as any;
  const current: ArchiveBundle = { version: 3, entries: [], tags: [], settings };
  const draft: ArchiveBundle = { version: 3, entries: [entry({ slug: 'soon', id: 'soon', title: 'Soon', publishAt: future })], tags: [], settings };
  assert.ok(summarizePublication(current, draft).some(line => line.startsWith('Local reminder only, manual release required after') && line.endsWith('Soon')));
  assert.notEqual(pageMetadata('entry/soon', draft.entries, [], settings).title.startsWith('Soon'), true);
});
