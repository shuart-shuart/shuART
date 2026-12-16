import { unzipSync, strFromU8 } from 'fflate';
import { csvRows } from './model';

function xml(bytes: Uint8Array) {
  if (!bytes) throw Error('Missing Excel worksheet data.');
  const text = strFromU8(bytes);
  if (/<!DOCTYPE/i.test(text)) throw Error('Unsupported workbook.');
  const doc = new DOMParser().parseFromString(text, 'application/xml');
  if (doc.querySelector('parsererror')) throw Error('Invalid Excel XML.');
  return doc;
}
const tags = (el: Document | Element, key: string) => Array.from(el.getElementsByTagNameNS('*', key));
export async function table(file: File, sheet: string): Promise<string[][]> {
  if (file.size > 8_000_000) throw Error('Choose a file smaller than 8 MB.');
  if (/\.csv$/i.test(file.name)) return csvRows((await file.text()).replace(/^\uFEFF/, ''));
  let total = 0;
  const parts = unzipSync(new Uint8Array(await file.arrayBuffer()), {
    filter: (f) => {
      if (
        !/^xl\/(workbook.xml|_rels\/workbook.xml.rels|sharedStrings.xml|worksheets\/sheet\d+.xml)$/.test(
          f.name,
        )
      )
        return false;
      if ((total += f.originalSize) > 24_000_000) throw Error('Workbook too large.');
      return true;
    },
  });
  const target = tags(xml(parts['xl/workbook.xml']), 'sheet').find((s) => s.getAttribute('name') === sheet);
  if (!target) throw Error('Missing worksheet ' + sheet);
  const rid = target.getAttributeNS(
    'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
    'id',
  );
  const path =
    tags(xml(parts['xl/_rels/workbook.xml.rels']), 'Relationship')
      .find((x) => x.getAttribute('Id') === rid)
      ?.getAttribute('Target') || '';
  const strings = parts['xl/sharedStrings.xml']
    ? tags(xml(parts['xl/sharedStrings.xml']), 'si').map((x) => x.textContent || '')
    : [];
  const rows = tags(xml(parts[path.startsWith('/') ? path.slice(1) : 'xl/' + path]), 'row');
  if (rows.length > 5000) throw Error('Too many worksheet rows.');
  let width = 0;
  return rows
    .map((row) => {
      const cells: string[] = [];
      for (const cell of tags(row, 'c')) {
        const col = (cell.getAttribute('r') || '').match(/^[A-Z]+/)?.[0];
        if (!col) continue;
        const i = [...col].reduce((n, c) => 26 * n + c.charCodeAt(0) - 64, 0) - 1;
        if (i > 100) throw Error('Too many worksheet columns.');
        if (i in cells) throw Error('Duplicate worksheet cell.');
        const t = cell.getAttribute('t'),
          v = tags(cell, 'v')[0]?.textContent || '';
        cells[i] =
          t === 's'
            ? strings[Number(v)] || ''
            : t === 'inlineStr'
              ? tags(cell, 'is')[0]?.textContent || ''
              : v;
      }
      width = Math.max(width, cells.length);
      return cells;
    })
    .filter((r) => r.some(Boolean))
    .map((r) => Array.from({ length: width }, (_, i) => r[i] || ''));
}
export const encodeTable = (rows: string[][]) =>
  rows.map((row) => row.map((s) => '"' + s.replaceAll('"', '""') + '"').join(',')).join('\n');
