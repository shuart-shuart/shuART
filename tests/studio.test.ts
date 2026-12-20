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

import { designation, validMoney } from '../src/components/editor/portfolio/validation';
import { identityIssue, canResume } from '../src/components/editor/portfolio/inventory';
import { lines, A5, certificateName } from '../src/components/editor/portfolio/certificate';
import { parseSaleCSV } from '../src/components/editor/portfolio/model';
import { table, encodeTable } from '../src/components/editor/portfolio/workbook';
import { selectFile } from '../src/components/editor/portfolio/picker';

test('monetary format, currency precision and manual sale imports', () => {
  for (const amount of ['SGD 0', 'ZZZ 1', 'SGD -1', '100', 'SGD 1e3', 'JPY 10.01', 'SGD 3.001']) {
    assert(!validMoney(amount));
    assert.throws(() => recordMovement(o, 'Sale', '2026-04-01', 'Example', amount));
    assert.throws(() => parseSaleCSV('parentId,title,price\na,Example,' + amount, [{ id: 'a' } as Entry]));
  }
  assert(validMoney('SGD 0.50'));
  assert(validMoney('JPY 100'));
});
test('actual designations and canonical duplicate identities', () => {
  for (const value of ['3 + AP', 'AP', '0/3', '4/3', '-1', '1/0']) assert(!designation(value));
  assert.equal(designation('ap 1'), 'AP1');
  assert.equal(designation('unique'), 'UNIQUE');
  const other = { ...o, id: 'other', edition: '1 / 3' };
  assert(identityIssue(o, [o, other]));
  assert(!canResume([o, other]));
  assert.throws(() => consignmentCSV([o, other], [c], 'Example'));
  for (const bad of [
    other,
    { ...other, id: o.id, edition: '2/3' },
    { ...other, edition: '4/3' },
    { ...other, status: 'invalid' },
    { ...other, retail: 'USD -1' },
  ]) {
    assert.throws(() =>
      readChanges(JSON.stringify({ version: 1, source: 'v', objects: [o, bad], events: [] }), 'v', [c]),
    );
  }
});
test('sale cannot be restored as available', () => {
  const sale = recordMovement(o, 'Sale', '2026-04-01', 'Example', 'SGD 1');
  const data = JSON.stringify({ version: 1, source: 'v', objects: [o], events: [sale] });
  assert.throws(() => readChanges(data, 'v', [c]));
});
test('consignment is an allowlist and neutralises spreadsheet formulas', () => {
  const csv = consignmentCSV(
    [{ ...o, location: 'HIDDEN', condition: 'HIDDEN' }],
    [{ ...c, title: '=1+1' }],
    '+Example',
  );
  assert(!/HIDDEN|drive.google|private|condition|location/i.test(csv));
  assert(csv.includes("'=1+1") && csv.includes("'+Example"));
  for (const status of ['reserved', 'nfs', 'sold', 'unverified'] as const)
    assert(!consignmentCSV([{ ...o, status }], [c], 'QA').includes(o.id));
});
test('A5 geometry and line wrapping preserve graphemes, blank lines and mixed scripts', () => {
  assert.deepEqual(
    A5.map((n) => Math.round((n * 25.4) / 72)),
    [148, 210],
  );
  assert.deepEqual(
    lines('例A\n\nB', (s) => s.length <= 1),
    ['例', 'A', '', 'B'],
  );
  assert.deepEqual(
    lines('e\u0301文', (s) => s.length <= 2),
    ['e\u0301', '文'],
  );
  assert.throws(() => lines('字', () => false));
});
test('CSV worksheet round trip, oversized files and Picker without a key', async () => {
  const values = [
    ['a', 'b'],
    ['測試', 'A, "B"'],
  ];
  assert.deepEqual(await table(new File([encodeTable(values)], 'synthetic.csv'), 'Catalogue'), values);
  await assert.rejects(table(new File([new Uint8Array(8000001)], 'oversized.xlsx'), 'Catalogue'));
  await assert.rejects(selectFile('inventory', ' '));
});

test('certificate filenames keep bilingual titles and remove unsafe path characters', () => {
  assert.equal(certificateName('  Tide: 海 / I?  '), 'HONG Shu-ying_Artist Certificate_Tide 海 I.pdf');
  assert.equal(certificateName('...'), 'HONG Shu-ying_Artist Certificate_work.pdf');
  assert(Buffer.byteLength(certificateName('海'.repeat(500))) < 255);
});
