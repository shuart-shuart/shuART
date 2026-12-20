import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  APPS_MEMORY,
  buildAppsMemory,
  callKey,
  importLegacy,
  restoreAppsMemory,
  startWork,
} from '../src/components/editor/portfolio/applications';
import { headers } from '../src/components/editor/portfolio/drive';
import { MEMORY_NAME } from '../src/components/editor/portfolio/memory';

const call = ['Residency', 'CV\nStatement', 'Autumn', 'Online', 'Idea', '0', 'December'];
const work = { ...startWork(call), status: 'Preparing', proposal: 'Private draft', ids: ['HSY-001'] };

test('applications memory is its own private file, separate from inventory', () => {
  assert.notEqual(APPS_MEMORY.name, MEMORY_NAME);
  assert.match(APPS_MEMORY.name, /private/i);
});

test('applications round trip by call key with the tracker ID', () => {
  const saved = JSON.stringify(buildAppsMemory('tracker-id-123', { [callKey(call)]: work }));
  const restored = restoreAppsMemory(saved);
  assert.deepEqual(restored.works[callKey(call)], work);
  assert.equal(restored.trackerId, 'tracker-id-123');
});

test('unreadable entries are kept and written back, never deleted', () => {
  const saved = JSON.stringify({ ...buildAppsMemory('tracker-id-123', { a: work }), works: { a: work, b: { broken: true } } });
  const restored = restoreAppsMemory(saved);
  assert.deepEqual(Object.keys(restored.works), ['a']);
  const again = buildAppsMemory(restored.trackerId, restored.works, restored.held);
  assert.deepEqual(again.works.b, { broken: true });
});

test('an inventory memory file is not mistaken for applications', () => {
  assert.throws(() => restoreAppsMemory(JSON.stringify({ version: 2, objects: [] })));
  assert.equal(restoreAppsMemory(JSON.stringify({ ...buildAppsMemory('x', {}), trackerId: '../evil' })).trackerId, '');
});

test('older saves in the tracker tab come in once, without replacing newer private ones', () => {
  const key = callKey(call);
  const old = { ...work, proposal: 'Old tracker draft' };
  const rows = [headers, [key, 'r1', JSON.stringify(old)], ['other', 'r1', 'not json']];
  const first = importLegacy(rows, {});
  assert.equal(first.imported, 1);
  assert.equal(first.works[key].proposal, 'Old tracker draft');
  const kept = importLegacy(rows, { [key]: work });
  assert.equal(kept.imported, 0);
  assert.equal(kept.works[key].proposal, 'Private draft');
});
