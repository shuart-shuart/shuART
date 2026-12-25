import test from 'node:test';
import assert from 'node:assert/strict';
import { isListed, isPubliclyVisible } from '../src/services/visibility';

test('unlisted entries stay visible by link but leave the listings', () => {
  const page = { status: 'published' as const, unlisted: true };
  assert.equal(isPubliclyVisible(page), true);
  assert.equal(isListed(page), false);
  assert.equal(isListed({ unlisted: false }), true);
  assert.equal(isListed({}), true);
});
