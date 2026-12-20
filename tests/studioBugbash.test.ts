import test from 'node:test';
import assert from 'node:assert/strict';
import { parseRegisterCSV } from '../src/components/editor/portfolio/register';
import { lines } from '../src/components/editor/portfolio/certificate';
import { readChanges } from '../src/components/editor/portfolio/inventory';

const header = 'Catalogue ID,Record type,Artwork / title,Year (source),Medium,Dimensions / duration,Edition (source),Confirmed retail,Currency,Website reference\n';

test('catalogue prices exported with thousands separators are accepted', () => {
  const rows = parseRegisterCSV(header + 'HSY-001,Artwork,Print,2024,Ink,20 cm,3,"1,200",SGD,\nHSY-002,Artwork,Book,2024,Paper,10 cm,50,"12,500.50",SGD,', []);
  assert.deepEqual(rows.map(r => r.price), ['SGD 1200', 'SGD 12500.50']);
  assert.throws(() => parseRegisterCSV(header + 'HSY-003,Artwork,Bad,2024,Ink,1 cm,1,"1,20",SGD,', []), /Invalid currency or retail amount/);
});

test('certificate text wraps between words, and between characters in Chinese', () => {
  const fit = (n: number) => (v: string) => v.length <= n;
  assert.deepEqual(lines('printed from found jianpu with the notes removed.', fit(30)), ['printed from found jianpu with', 'the notes removed.']);
  assert.ok(lines('请避免阳光直射及潮湿环境', fit(5)).every(l => l.length <= 5));
  assert.deepEqual(lines('Supercalifragilistic', fit(10)), ['Supercalif', 'ragilistic']);
});

test('saved studio changes restore archive entry and image choices', () => {
  const catalogue = [{ catalogueId: 'HSY-001', title: 'Print', parentId: '', size: '', edition: '', price: '', physical: true }];
  const saved = JSON.stringify({ version: 1, source: 'abc', objects: [], events: [], mappings: [{ catalogueId: 'HSY-001', parentId: 'entry-1', imageId: 'img-2' }, { catalogueId: 'HSY-999', parentId: 'x', imageId: 'y' }] });
  assert.deepEqual(readChanges(saved, 'abc', catalogue).mappings, [{ catalogueId: 'HSY-001', parentId: 'entry-1', imageId: 'img-2' }]);
  // Files saved before mappings existed still load.
  assert.deepEqual(readChanges(JSON.stringify({ version: 1, source: 'abc', objects: [], events: [] }), 'abc', catalogue).mappings, []);
});

import { certificateFileName } from '../src/components/editor/portfolio/certificate';
test('certificate files are named HONG Shu-ying_Artist Certificate_<work>', () => {
  assert.equal(certificateFileName('frolic'), 'HONG Shu-ying_Artist Certificate_frolic.pdf');
  assert.equal(certificateFileName('Print 印刷作品'), 'HONG Shu-ying_Artist Certificate_Print 印刷作品.pdf');
  assert.equal(certificateFileName('a/b: “c” & d?'), 'HONG Shu-ying_Artist Certificate_a b c d.pdf');
  assert.equal(certificateFileName('  '), 'HONG Shu-ying_Artist Certificate.pdf');
});
test('Chinese closing punctuation never starts a line', () => {
  const out = lines('避免阳光直射，请戴棉手套拿取。', (s) => s.length <= 6);
  assert(out.every((l) => !/^[，。]/.test(l)), JSON.stringify(out));
});
