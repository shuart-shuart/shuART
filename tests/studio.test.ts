import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  readChanges,
  recordMovement,
  newObject,
  consignmentCSV,
  eligible,
} from '../src/components/editor/portfolio/inventory';
import { applicationEntries } from '../src/components/editor/portfolio/register';
import {
  parseCalls,
  startWork,
  parseLog,
  checkRevision,
  columns,
} from '../src/components/editor/portfolio/applications';
import { fileId } from '../src/components/editor/portfolio/drive';
import type { Entry } from '../src/types';
const c = {
  catalogueId: 'HSY-999',
  parentId: 'series',
  imageId: 'ref',
  title: 'Print',
  price: 'SGD 9876',
  size: 'A4',
  edition: '3 + AP',
  imageLink: 'https://drive.google.com/file/d/private/view',
};
const o = { ...newObject(c), verified: true, edition: '1/3', status: 'available' as const };
test('specification alone creates no verified edition', () => {
  const pending = newObject(c);
  assert.equal(pending.edition, '');
  assert(!eligible(pending));
  assert.throws(() => recordMovement(pending, 'Sale', '2026-01-01', 'example', 'SGD 1'));
});
test('return requires a recorded consignment and transaction stays private', () => {
  assert.throws(() => recordMovement(o, 'Return', '2026-01-01', 'QA', ''));
  const movement = recordMovement(o, 'Consignment', '2026-01-01', 'TEST-REF', '');
  assert.equal(movement.objectId, o.id);
  assert(!consignmentCSV([o], [c], 'QA').includes('TEST-REF'));
  assert(!consignmentCSV([{ ...o, status: 'sold' }], [c], 'QA').includes('SGD'));
});
test('object restoration refuses mismatched revisions and resets verification', () => {
  const data = JSON.stringify({ version: 1, source: 'v1', objects: [o], events: [] });
  assert.throws(() => readChanges(data, 'v2', [c]));
  assert.throws(() => readChanges(data, 'v1', []));
  const restored = readChanges(data, 'v1', [c]).objects[0];
  assert.equal(restored.id, o.id);
  assert(!restored.verified);
});
test('individual artwork only includes matched public imagery and no pricing', () => {
  const series = {
    id: 'series',
    title: 'Parent',
    images: [
      { id: 'ref', url: 'https://example.org/a' },
      { id: 'other', url: 'https://example.org/b' },
    ],
  } as Entry;
  const result = applicationEntries([c], [series]);
  assert.equal(result[0].images?.length, 1);
  assert(!/9876|private|3 \+ AP/.test(JSON.stringify(result)));
  assert.deepEqual(applicationEntries([{ ...c, imageId: undefined }], [series]), []);
});
test('tracker preserves source notes and refuses a stale version', () => {
  const call = parseCalls([columns, ['Call A', 'CV\nBio', '', '', 'Old notes', '0', 'May']])[0];
  const work = startWork(call);
  work.proposal = 'Revised';
  assert.equal(call[4], 'Old notes');
  assert.equal(work.tasks.length, 2);
  const latest = parseLog([['key', 'v2', JSON.stringify(work)]], 'key')!;
  assert.equal(latest.work.id, work.id);
  assert.throws(() => checkRevision('v1', latest.version));
  assert.throws(() => parseCalls([['Call']]));
});
test('a user supplied Drive URL cannot redirect authorisation', () => {
  assert.throws(() => fileId('https://example.org/file/d/demo/view'));
  assert.equal(fileId('https://docs.google.com/spreadsheets/d/demo/edit'), 'demo');
});

import { headers, logRow, callKey } from '../src/components/editor/portfolio/drive';
test('tracker columns restore the application and expose only outstanding tasks in the summary', () => {
  const call = ['Test', 'CV\nStatement', 'Autumn', 'Online', 'Draft', '0', 'December'];
  const work = startWork(call);
  work.tasks[0].done = true;
  work.ids = ['HSY-999'];
  const row = logRow(callKey(call), 'rev1', work, call);
  assert.equal(row.length, headers.length);
  assert.equal(row[6], 'Statement');
  assert.equal(row[7], 'HSY-999');
  assert.deepEqual(parseLog([headers, row], callKey(call))?.work, work);
});
