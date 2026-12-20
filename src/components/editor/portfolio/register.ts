import { validMoney } from './validation';
import type { Entry } from '../../../types';
import { csvRows, images, type SaleObject } from './model';

export type RegisterCandidate = {
  catalogueId: string;
  title: string;
  parentId: string;
  size: string;
  edition: string;
  price: string;
  imageId?: string;
  year?: string;
  medium?: string;
  imageLink?: string;
  physical?: boolean;
  recordType?: string;
};
export function parseRegisterCSV(
  text: string,
  archive: Entry[],
  includeReferences = false,
): RegisterCandidate[] {
  const rows = csvRows(text);
  const header = (rows.shift() || []).map((v) =>
    v
      .replace(/^\uFEFF/, '')
      .trim()
      .toLowerCase(),
  );
  const required = [
    'catalogue id',
    'record type',
    'artwork / title',
    'dimensions / duration',
    'edition (source)',
    'confirmed retail',
    'currency',
    'website reference',
  ];
  if (
    required.some((k) => !header.includes(k)) ||
    new Set(header).size !== header.length ||
    rows.length > 500 ||
    rows.some((r) => r.length !== header.length)
  )
    throw Error('Export the Catalogue worksheet as CSV (maximum 500 rows).');
  const seen = new Set<string>();
  return rows.flatMap((r, index) => {
    const get = (k: string) => (r[header.indexOf(k)] || '').trim();
    const type = get('record type').toLowerCase();
    if (!type) throw Error('Missing record type at row ' + (index + 2));
    const catalogueId = get('catalogue id'),
      title = get('artwork / title');
    if (!/^HSY-\d{3,}$/.test(catalogueId) || seen.has(catalogueId) || !title)
      throw Error('Invalid or duplicate catalogue ID at row ' + (index + 2));
    seen.add(catalogueId);
    if (type === 'retired' || (!includeReferences && type !== 'artwork')) return [];
    const ref = get('website reference');
    let parentId = '';
    try {
      const url = new URL(ref);
      if (url.origin === 'https://hongshuying.art') {
        const key = decodeURIComponent(
          url.hash.startsWith('#entry/')
            ? url.hash.slice(7)
            : url.pathname.startsWith('/entry/')
              ? url.pathname.slice(7)
              : '',
        ).replace(/\/$/, '');
        parentId = archive.find((e) => e.id === key || e.slug === key)?.id || '';
      }
    } catch {
      /* Unmatched rows require manual assignment. */
    }
    const size = get('dimensions / duration'),
      edition = get('edition (source)'),
      retail = get('confirmed retail'),
      currency = get('currency');
    // Configuration schedules require a fresh, explicit amount for the selected object.
    const options = retail.split(';').map((part) => part.trim());
    const schedule = options.length > 1 && options.every((part) => {
      const match = /^([1-9]\d{0,2}(?:,\d{3})+|[1-9]\d*)\s+\p{L}[^;]*$/u.exec(part);
      return match && validMoney(currency + ' ' + match[1].replaceAll(',', ''));
    });
    // Excel often exports amounts with thousands separators ("1,200").
    const amount = /^[1-9]\d{0,2}(?:,\d{3})+(?:\.\d+)?$/.test(retail) ? retail.replaceAll(',', '') : retail;
    const price = amount && !schedule ? currency + ' ' + amount : '';
    if ((price && !validMoney(price)) || (currency && !validMoney(currency + ' 1')))
      throw Error('Invalid currency or retail amount at row ' + (index + 2));
    if (
      [title, size, edition, get('medium')].some((v) => v.length > 500) ||
      get('year (source)').length > 100
    )
      throw Error('Catalogue field too long at row ' + (index + 2));
    const parent = archive.find((e) => e.id === parentId);
    const normalize = (v: string) => v.trim().replace(/\s+/g, ' ').toLowerCase();
    // A bilingual caption may end with the exact English catalogue title.
    const sameTitle = (v: string) =>
      normalize(v) === normalize(title) ||
      (/[\u3400-\u9fff]/.test(v) && normalize(v).endsWith(' ' + normalize(title)));
    const matches = parent
      ? images(parent).filter((im) => sameTitle(im.caption || '') || sameTitle(im.alt || ''))
      : [];
    const imageLink = get('image link');
    const known = parent ? images(parent).find((im) => im.url === imageLink) : undefined;
    return [
      {
        catalogueId,
        title,
        parentId,
        size,
        edition,
        price,
        physical: type === 'artwork',
        recordType: get('record type'),
        imageLink: /^https:\/\/drive\.google\.com\/file\/d\/[\w-]+\/view$/.test(imageLink)
          ? imageLink
          : undefined,
        year: get('year (source)'),
        medium: get('medium'),
        imageId: known?.id ?? (matches.length === 1 ? matches[0].id : undefined),
      },
    ];
  });
}
export function registerObject(candidate: RegisterCandidate, parentId: string, archive: Entry[]): SaleObject {
  if (!archive.some((e) => e.id === parentId)) throw Error('Choose a public archive entry first.');
  return {
    id: crypto.randomUUID(),
    catalogueId: candidate.catalogueId,
    parentId,
    title: candidate.title,
    size: candidate.size,
    edition: '',
    price: candidate.price,
    availability: 'unconfirmed',
    confirmed: false,
    imageId: parentId === candidate.parentId ? candidate.imageId || '' : '',
  };
}

// Application entries contain only selected public imagery and descriptive fields.
// Never spread a private workbook row or inventory object into this representation.
export function applicationEntries(candidates: RegisterCandidate[], archive: Entry[]): Entry[] {
  return candidates.flatMap((c) => {
    if (c.physical === false) return [];
    const parent = archive.find((e) => e.id === c.parentId);
    const image = parent && images(parent).find((i) => i.id === c.imageId);
    if (!parent || !image) return [];
    return [
      {
        ...parent,
        id: 'catalogue-' + c.catalogueId,
        title: c.title,
        titleZh: undefined,
        date: c.year || parent.date,
        dimensions: c.size,
        medium: c.medium || parent.medium,
        shortDescription: '',
        fullText: '',
        blocks: [],
        images: [image],
        presentationHistory: [],
        credits: [],
      },
    ];
  });
}
