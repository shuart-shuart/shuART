import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newObject, recordMovement } from '../src/components/editor/portfolio/inventory';
import { buildMemory, restoreMemory, imageFileId, MEMORY_NAME } from '../src/components/editor/portfolio/memory';

const c = {
  catalogueId: 'HSY-999',
  parentId: 'series',
  imageId: 'ref',
  title: 'Print',
  price: 'SGD 100',
  size: 'A4',
  edition: '3 + AP',
  imageLink: 'https://drive.google.com/file/d/abcdefghijk/view',
};
const gone = { ...c, catalogueId: 'HSY-998' };
const o = { ...newObject(c), verified: true, edition: '1/3', status: 'available' as const, location: 'Studio shelf', notes: 'Frame chipped' };

test('memory round trip keeps notes, location and verification for an unchanged workbook', () => {
  const saved = JSON.stringify(buildMemory('workbook-id-123', 'v1', [o], [], [c]));
  const restored = restoreMemory(saved, 'v1', [c]);
  assert.equal(restored.objects[0].notes, 'Frame chipped');
  assert.equal(restored.objects[0].location, 'Studio shelf');
  assert.equal(restored.objects[0].verified, true);
  assert.equal(restored.workbookId, 'workbook-id-123');
  assert.equal(restored.unchanged, true);
});

test('a newer workbook still restores by catalogue ID but asks for re-verification', () => {
  const saved = JSON.stringify(buildMemory('workbook-id-123', 'v1', [o], [], [c]));
  const restored = restoreMemory(saved, 'v2', [c]);
  assert.equal(restored.objects.length, 1);
  assert.equal(restored.objects[0].verified, false);
  assert.equal(restored.unchanged, false);
});

test('records missing from the workbook are held and written back, never deleted', () => {
  const other = { ...newObject(gone), edition: '2/3', status: 'available' as const, verified: true };
  const sale = recordMovement(other, 'Sale', '2026-01-01', 'INV-1', 'SGD 100');
  const saved = JSON.stringify(buildMemory('workbook-id-123', 'v1', [o, { ...other, status: 'sold' }], [sale], [c, gone]));
  const restored = restoreMemory(saved, 'v1', [c]);
  assert.deepEqual(restored.objects.map((x) => x.catalogueId), ['HSY-999']);
  assert.equal(restored.held.objects.length, 1);
  assert.equal(restored.held.events.length, 1);
  const again = buildMemory('workbook-id-123', 'v1', restored.objects, restored.events, [c], restored.held);
  assert.equal(again.objects.length, 2);
  assert.equal(again.events.length, 1);
});

test('unknown files and bad workbook IDs are refused', () => {
  assert.throws(() => restoreMemory(JSON.stringify({ version: 1, source: 'v1', objects: [], events: [] }), 'v1', [c]));
  const saved = { ...buildMemory('x', 'v1', [], [], [c]), workbookId: '../../evil' };
  assert.equal(restoreMemory(JSON.stringify(saved), 'v1', [c]).workbookId, '');
});

test('image links resolve to Drive IDs only for plain Drive file links', () => {
  assert.equal(imageFileId(c.imageLink), 'abcdefghijk');
  assert.equal(imageFileId('https://example.com/file/d/abc/view'), '');
  assert.match(MEMORY_NAME, /private/);
});
