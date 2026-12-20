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

import { suggestPrices, certificateIssues } from '../src/components/editor/portfolio/inventory';
test('historical retail notes offer each priced amount', () => {
  assert.deepEqual(suggestPrices('SGD 380 / 600'), ['SGD 380', 'SGD 600']);
  assert.deepEqual(suggestPrices('SGD 960; TWD 22,000'), ['SGD 960', 'TWD 22000']);
  assert.deepEqual(suggestPrices('TWD 8,000 mounted'), ['TWD 8000']);
  assert.deepEqual(suggestPrices('SGD 5,000 full / 1,000 video or lightbox set'), ['SGD 5000', 'SGD 1000']);
  assert.deepEqual(suggestPrices('TWD 1,500 small / 1,800 large; 4,200/6,500 sets of 3/5'), ['TWD 1500', 'TWD 1800', 'TWD 4200', 'TWD 6500']);
  assert.deepEqual(suggestPrices('price on request'), []);
  assert.deepEqual(suggestPrices(undefined), []);
});
test('certificate readiness lists what is missing in order', () => {
  const blank = newObject(c);
  assert.deepEqual(certificateIssues(blank, [blank], false), ['needs edition (Unique, 1/3, AP 1)', 'choose availability', 'choose an image']);
  const nearly = { ...blank, edition: '1/3', status: 'available' as const };
  assert.deepEqual(certificateIssues(nearly, [nearly], true), ['tick verified']);
  const ready = { ...nearly, verified: true };
  assert.deepEqual(certificateIssues(ready, [ready], true), []);
});
import { historicalNotes } from '../src/components/editor/portfolio/inventory';
test('historical notes are read by catalogue ID, separately from the import', () => {
  const rows = [['Catalogue ID', 'Artwork / title', 'Historical retail (source)'], ['HSY-001', 'A', 'SGD 1,200'], ['HSY-002', 'B', ''], ['bad', 'C', 'SGD 5']];
  assert.deepEqual(historicalNotes(rows), { 'HSY-001': 'SGD 1,200' });
  assert.deepEqual(historicalNotes([['Catalogue ID']]), {});
});
import { writeMemory, MemoryConflict } from '../src/components/editor/portfolio/memory';
test('a save stops instead of overwriting a file changed elsewhere, unless forced', async () => {
  const calls: string[] = [];
  const original = globalThis.fetch;
  globalThis.fetch = (async (url: string, init?: RequestInit) => {
    calls.push((init?.method || 'GET') + ' ' + url);
    if (url.includes('fields=version,modifiedTime')) return new Response(JSON.stringify({ version: '7', modifiedTime: '2026-12-21T02:00:00Z' }));
    return new Response(JSON.stringify({ id: 'MEM', version: '8' }));
  }) as typeof fetch;
  try {
    const memory = buildMemory('workbook-id-123', 'v1', [], [], [c]);
    await assert.rejects(writeMemory('T', 'MEM', '6', memory), MemoryConflict);
    assert(!calls.some((x) => x.startsWith('PATCH')));
    assert.deepEqual(await writeMemory('T', 'MEM', '7', memory), { id: 'MEM', version: '8' });
    assert.deepEqual(await writeMemory('T', 'MEM', '1', memory, true), { id: 'MEM', version: '8' });
  } finally {
    globalThis.fetch = original;
  }
});
