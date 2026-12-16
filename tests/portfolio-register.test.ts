import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseRegisterCSV, registerObject } from '../src/components/editor/portfolio/register';
import type { Entry } from '../src/types';
const archive = [
  {
    id: 'example',
    slug: 'example',
    images: [
      { id: 'a', url: 'https://example.com/a.jpg', caption: '例 Example print' },
      { id: 'b', url: 'https://example.com/b.jpg', caption: 'Other' },
    ],
  },
] as Entry[];
const header =
  'Catalogue ID,Record type,Artwork / title,Dimensions / duration,Edition (source),Confirmed retail,Currency,Website reference,Historical retail (source),Review notes';
const row =
  'HSY-001,Artwork,Example print,20 cm,3 + AP,100,SGD,https://hongshuying.art/#entry/example,999,PRIVATE';
test('only approved catalogue fields are imported and object starts unconfirmed', () => {
  const [c] = parseRegisterCSV(header + '\n' + row, archive);
  assert.equal(c.parentId, 'example');
  assert.equal(c.imageId, 'a');
  assert.equal(c.price, 'SGD 100');
  assert.ok(!JSON.stringify(c).includes('PRIVATE'));
  assert.ok(!JSON.stringify(c).includes('999'));
  const o = registerObject(c, 'example', archive);
  assert.equal(o.confirmed, false);
  assert.equal(o.availability, 'unconfirmed');
  assert.equal(o.edition, '');
});
test('duplicate identifiers rejected', () =>
  assert.throws(() => parseRegisterCSV(header + '\n' + row + '\n' + row, archive)));
test('non-artwork records excluded', () =>
  assert.deepEqual(parseRegisterCSV(header + '\n' + row.replace(',Artwork,', ',Publication,'), archive), []));
test('unmatched parent needs explicit assignment; no fallback photo', () => {
  const [c] = parseRegisterCSV(
    header +
      '\n' +
      row.replace('https://hongshuying.art/#entry/example', 'https://example.com/#entry/example'),
    archive,
  );
  assert.equal(c.parentId, '');
  assert.throws(() => registerObject(c, '', archive));
  assert.equal(registerObject(c, 'example', archive).imageId, '');
});
test('historic and malformed prices never become retail', () => {
  const [c] = parseRegisterCSV(header + '\n' + row.replace(',100,SGD,', ',,SGD,'), archive);
  assert.equal(c.price, '');
});

test('reject malformed schema, prices and hidden duplicate IDs across record types', () => {
  for (const invalid of [
    row.replace('100,SGD', '0,SGD'),
    row.replace('100,SGD', '100,ZZZ'),
    row.replace('100,SGD', '100.25,JPY'),
    row.replace('Artwork,', ','),
    row + '\n' + row.replace('Artwork', 'Publication'),
    row + ',extra',
  ]) {
    assert.throws(() => parseRegisterCSV(header + '\n' + invalid, archive));
  }
  assert.throws(() => parseRegisterCSV(header.replace('Currency', 'Confirmed retail') + '\n' + row, archive));
});

test('skip retired IDs even in studio and never pick a configuration price automatically', () => {
  const retired = row.replace('Artwork', 'Retired');
  assert.deepEqual(parseRegisterCSV(header + '\n' + retired, archive, true), []);
  const schedule = row.replace('100,SGD', '"2,300 full set; 400 component",SGD');
  const [c] = parseRegisterCSV(header + '\n' + schedule, archive, true);
  assert.equal(c.price, '');
  assert.throws(() => parseRegisterCSV(header + '\n' + schedule.replace('400 component', 'invalid'), archive, true));
});
