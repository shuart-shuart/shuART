import test from 'node:test';
import assert from 'node:assert/strict';
import { isListed, isPubliclyVisible } from '../src/services/visibility';
import { pageMetadata } from '../src/services/seo';
import archive from '../src/data/archive.json';

test('unlisted entries stay visible by link but leave the listings', () => {
  const page = { status: 'published' as const, unlisted: true };
  assert.equal(isPubliclyVisible(page), true);
  assert.equal(isListed(page), false);
  assert.equal(isListed({ unlisted: false }), true);
  assert.equal(isListed({}), true);
});

test('unlisted entries ask search engines not to index them', () => {
  const { entries, tags, settings } = archive as any;
  const entry = { ...entries[0], id: 'sample', slug: 'sample', status: 'published', publishAt: undefined };
  assert.equal(pageMetadata('entry/sample', [{ ...entry, unlisted: true }], tags, settings).noindex, true);
  assert.equal(pageMetadata('entry/sample', [{ ...entry, unlisted: false }], tags, settings).noindex, false);
});
