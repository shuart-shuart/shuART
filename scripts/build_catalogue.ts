/**
 * Builds the public catalogue (src/data/catalogue.json) from the private
 * inventory workbook, keeping only fields meant for the public.
 *
 *   npx tsx scripts/build_catalogue.ts "/path/to/Artwork Inventory and Sales Register — HSY.xlsx"
 *
 * The workbook itself stays outside this repository (see its START HERE sheet).
 * Never add prices, availability, locations, condition, buyers, certificates,
 * object IDs, catalogue IDs, Drive links, sources or review notes here.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { unzipSync, strFromU8 } from 'fflate';
import { encodeTable } from '../src/components/editor/portfolio/workbook';
import { parseRegisterCSV } from '../src/components/editor/portfolio/register';
import { csvRows } from '../src/components/editor/portfolio/model';
import type { Entry } from '../src/types';
import { publicCatalogueWork, type CatalogueData } from '../src/services/catalogue';

const input = process.argv[2];
if (!input) {
  console.error('Usage: npx tsx scripts/build_catalogue.ts <workbook.xlsx | Catalogue.csv>');
  process.exit(1);
}
const archive = JSON.parse(readFileSync('src/data/archive.json', 'utf8'));
const entries: Entry[] = archive.entries.filter((e: Entry) => e.status === 'published');
const rows = /\.csv$/i.test(input)
  ? csvRows(readFileSync(input, 'utf8').replace(/^\uFEFF/, ''))
  : xlsxSheet(readFileSync(input), 'Catalogue');
const csv = encodeTable(rows);
const header = rows[0].map((h) => h.trim().toLowerCase());
const col = (row: string[], name: string) => (row[header.indexOf(name)] || '').trim();
const byId = new Map(csvRows(csv).slice(1).map((r) => [col(r, 'catalogue id'), r]));

const works = parseRegisterCSV(csv, entries, true).flatMap((c) => {
  const row = byId.get(c.catalogueId)!;
  const work = publicCatalogueWork({
    recordType: c.recordType || '',
    title: c.title,
    series: col(row, 'parent series'),
    year: c.year || '',
    medium: c.medium || '',
    dimensions: c.size,
    edition: c.edition,
    entryId: c.parentId,
    imageId: c.imageId || '',
  });
  return work ? [work] : [];
});
const data: CatalogueData = { works };
writeFileSync('src/data/catalogue.json', JSON.stringify(data, null, 2) + '\n');
console.log(`Wrote ${works.length} public catalogue records (${works.filter((w) => w.entryId).length} linked to entries, ${works.filter((w) => w.imageId).length} with their own image).`);

/** Reads one worksheet's cell text; tolerates namespace prefixes (x:sheet) used by Google exports. */
function xlsxSheet(bytes: Uint8Array, name: string): string[][] {
  const parts = unzipSync(bytes);
  const text = (path: string) => (parts[path] ? strFromU8(parts[path]) : '');
  const attr = (tag: string, key: string) => tag.match(new RegExp('\\s' + key + '="([^"]*)"'))?.[1] ?? '';
  const decode = (v: string) =>
    v.replace(/&(lt|gt|quot|apos|amp|#x[0-9a-f]+|#\d+);/gi, (_, e: string) =>
      e === 'lt' ? '<' : e === 'gt' ? '>' : e === 'quot' ? '"' : e === 'apos' ? "'" : e === 'amp' ? '&'
        : String.fromCodePoint(e[1] === 'x' ? parseInt(e.slice(2), 16) : Number(e.slice(1))));
  const sheet = [...text('xl/workbook.xml').matchAll(/<(?:\w+:)?sheet\s[^>]*>/g)].map((m) => m[0]).find((t) => decode(attr(t, 'name')) === name);
  if (!sheet) throw Error('Missing worksheet ' + name);
  const rid = attr(sheet, 'r:id');
  const rel = [...text('xl/_rels/workbook.xml.rels').matchAll(/<(?:\w+:)?Relationship\s[^>]*>/g)].map((m) => m[0]).find((t) => attr(t, 'Id') === rid);
  const target = attr(rel || '', 'Target');
  const path = target.startsWith('/') ? target.slice(1) : 'xl/' + target;
  const runs = (xml: string) => [...xml.matchAll(/<(?:\w+:)?t(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?t>/g)].map((m) => decode(m[1])).join('');
  const strings = [...text('xl/sharedStrings.xml').matchAll(/<(?:\w+:)?si>([\s\S]*?)<\/(?:\w+:)?si>/g)].map((m) => runs(m[1]));
  let width = 0;
  const out = [...text(path).matchAll(/<(?:\w+:)?row[\s>][\s\S]*?<\/(?:\w+:)?row>/g)].map((row) => {
    const cells: string[] = [];
    for (const c of row[0].matchAll(/<(?:\w+:)?c(\s[^>]*?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?c>)/g)) {
      const col = attr(c[1], 'r').match(/^[A-Z]+/)?.[0];
      if (!col) continue;
      const i = [...col].reduce((n, ch) => 26 * n + ch.charCodeAt(0) - 64, 0) - 1;
      const body = c[2] || '';
      const v = decode(body.match(/<(?:\w+:)?v>([\s\S]*?)<\/(?:\w+:)?v>/)?.[1] ?? '');
      const t = attr(c[1], 't');
      cells[i] = t === 's' ? strings[Number(v)] ?? '' : t === 'inlineStr' ? runs(body) : v;
    }
    width = Math.max(width, cells.length);
    return cells;
  });
  return out.filter((r) => r.some(Boolean)).map((r) => Array.from({ length: width }, (_, i) => r[i] || ''));
}
