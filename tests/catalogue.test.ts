import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { publicCatalogueWork, publicEdition, catalogueGroups, type CatalogueData } from '../src/services/catalogue';

const data: CatalogueData = JSON.parse(readFileSync('src/data/catalogue.json', 'utf8'));
const archive = JSON.parse(readFileSync('src/data/archive.json', 'utf8'));
const ALLOWED = ['kind', 'title', 'series', 'year', 'medium', 'dimensions', 'edition', 'entryId', 'imageId'].sort();

test('public catalogue holds only allow-listed fields', () => {
  assert.ok(data.works.length > 0);
  for (const work of data.works) assert.deepEqual(Object.keys(work).sort(), ALLOWED);
  const text = JSON.stringify(data);
  for (const banned of [/HSY-\d/, /drive\.google/, /\bSGD\b|\bUSD\b|\$\s?\d/, /NFS|not for sale|sold|unverified|reserved|consign/i, /certificate/i, /guide/i])
    assert.doesNotMatch(text, banned);
});

test('every public work links to a published entry', () => {
  const published = new Set(archive.entries.filter((e: any) => e.status === 'published').map((e: any) => e.id));
  for (const work of data.works) assert.ok(published.has(work.entryId), work.title);
});

test('private notes and guide figures are dropped from editions', () => {
  assert.equal(publicEdition('1 + 1 AP (AP NFS)'), '1 + 1 AP');
  assert.equal(publicEdition('450 (2024 guide)'), '');
  assert.equal(publicEdition('3 + AP per print'), '3 + AP per print');
});

test('only artworks and publications with a page are public', () => {
  const row = { title: 'x', series: '', year: '2020', medium: '', dimensions: '', edition: '', entryId: 'e', imageId: '' };
  assert.equal(publicCatalogueWork({ ...row, recordType: 'Retired' }), null);
  assert.equal(publicCatalogueWork({ ...row, recordType: 'Series' }), null);
  assert.equal(publicCatalogueWork({ ...row, recordType: 'Artwork', entryId: '' }), null);
  assert.equal(publicCatalogueWork({ ...row, recordType: 'Publication', series: 'Publications' })?.series, '');
});

test('groups are ordered newest first', () => {
  const groups = catalogueGroups(data, archive.entries);
  const years = groups.map((g) => g.latest);
  assert.deepEqual(years, [...years].sort((a, b) => b - a));
  assert.equal(groups.reduce((n, g) => n + g.works.length, 0), data.works.length);
});
