import type { Entry } from '../../../types';
import { csvRows, images, type SaleObject } from './model';

export type RegisterCandidate = { catalogueId: string; title: string; parentId: string; size: string; edition: string; price: string; imageId?: string; year?: string; medium?: string };
export function parseRegisterCSV(text: string, archive: Entry[]): RegisterCandidate[] {
  const rows = csvRows(text);
  const header = (rows.shift() || []).map(v => v.replace(/^\uFEFF/, '').trim().toLowerCase());
  const required = ['catalogue id','record type','artwork / title','dimensions / duration','edition (source)','confirmed retail','currency','website reference'];
  if (required.some(k => !header.includes(k)) || new Set(header).size !== header.length || rows.length > 500 || rows.some(r => r.length !== header.length)) throw Error('Export the Catalogue worksheet as CSV (maximum 500 rows).');
  const seen = new Set<string>();
  return rows.flatMap((r, index) => {
    const get = (k: string) => (r[header.indexOf(k)] || '').trim();
    const type = get('record type').toLowerCase();
    if (type !== 'artwork') return [];
    const catalogueId = get('catalogue id'), title = get('artwork / title');
    if (!/^HSY-\d{3,}$/.test(catalogueId) || seen.has(catalogueId) || !title) throw Error('Invalid or duplicate catalogue ID at row ' + (index + 2));
    seen.add(catalogueId);
    const ref = get('website reference');
    let parentId = '';
    try {
      const url = new URL(ref);
      if (url.origin === 'https://hongshuying.art') {
        const key = decodeURIComponent(url.hash.startsWith('#entry/') ? url.hash.slice(7) : url.pathname.startsWith('/entry/') ? url.pathname.slice(7) : '');
        parentId = archive.find(e => e.id === key || e.slug === key)?.id || '';
      }
    } catch { /* Unmatched rows require manual assignment. */ }
    const size = get('dimensions / duration'), edition = get('edition (source)'), retail = get('confirmed retail'), currency = get('currency');
    const price = retail && /^[A-Z]{3}$/.test(currency) && /^\d+(?:\.\d{1,2})?$/.test(retail) ? currency + ' ' + retail : '';
    if ([title,size,edition,price].some(v => v.length > 500)) throw Error('Catalogue field exceeds 500 characters at row ' + (index + 2));
    const parent = archive.find(e => e.id === parentId);
    const normalize = (v: string) => v.trim().replace(/\s+/g,' ').toLowerCase();
    // A bilingual caption may end with the exact English catalogue title.
    const sameTitle = (v: string) => normalize(v) === normalize(title) || (/[\u3400-\u9fff]/.test(v) && normalize(v).endsWith(' '+normalize(title)));
    const matches = parent ? images(parent).filter(im => sameTitle(im.caption || '') || sameTitle(im.alt || '')) : [];
    return [{catalogueId,title,parentId,size,edition,price,year:get('year (source)').slice(0,100),medium:get('medium').slice(0,500),imageId: matches.length === 1 ? matches[0].id : undefined}];
  });
}
export function registerObject(candidate: RegisterCandidate, parentId: string, archive: Entry[]): SaleObject {
  if (!archive.some(e => e.id === parentId)) throw Error('Choose a public archive entry first.');
  return {id: crypto.randomUUID(), catalogueId: candidate.catalogueId, parentId, title: candidate.title, size: candidate.size, edition: '', price: candidate.price, availability:'unconfirmed', confirmed:false, imageId: parentId === candidate.parentId ? candidate.imageId || '' : ''};
}
