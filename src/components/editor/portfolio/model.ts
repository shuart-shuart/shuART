import { validMoney, designation } from './validation';
import type { Entry, EntryImage, AboutContent } from '../../../types';
export function images(e: Entry): EntryImage[] {
  const gallery = (e.blocks || []).flatMap((b) => (b.type === 'image_gallery' ? b.images : []));
  return (gallery.length ? gallery : e.images || []).filter((i) => /^https:\/\//.test(i.url));
}
export function localDate() {
  const d = new Date();
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('-');
}
export const PRESETS = [
  { name: 'Residency', limit: 15, images: 3 },
  { name: 'Exhibition', limit: 20, images: 4 },
  { name: 'Publishing', limit: 15, images: 4 },
  { name: 'Moving image', limit: 10, images: 3 },
];
export const CONTENT_FIELDS = [
  ['year', 'Year'],
  ['medium', 'Medium'],
  ['dimensions', 'Dimensions'],
  ['history', 'Presentation history'],
  ['credits', 'Production credits'],
  ['captions', 'Image captions'],
  ['photoCredits', 'Photography credits'],
  ['links', 'Artwork URL'],
] as const;
export type Field = (typeof CONTENT_FIELDS)[number][0];
export type ContentOptions = Record<Field, boolean>;
export const DEFAULT_CONTENT: ContentOptions = {
  year: true,
  medium: true,
  dimensions: true,
  history: false,
  credits: false,
  captions: true,
  photoCredits: true,
  links: false,
};
export type DescriptionMode = 'none' | 'short' | 'full' | 'custom';
export type Override = {
  description?: DescriptionMode;
  text?: string;
  fields?: Partial<ContentOptions>;
  imageIds?: string[];
};
export type Config = {
  version: 1;
  sequence: string[];
  preset: number;
  limit: number;
  maxImages: number;
  recipient: string;
  title: string;
  date: string;
  descriptionMode: DescriptionMode;
  content: ContentOptions;
  overrides: Record<string, Override>;
  extras: Extras;
};
export type HistoryItem = { id: string; title: string; created: string; pages: number; config: Config };
export const HISTORY_KEY = 'studio.portfolio.history.v1';
export function fileName(title: string, date: string) {
  return (
    ('Hong Shu-ying — ' + title + ' — ' + date)
      .replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_')
      .trim()
      .slice(0, 160) || 'portfolio'
  );
}
export function record(v: unknown): Record<string, unknown> {
  return v !== null && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
}
export function mode(v: unknown): v is DescriptionMode {
  return v === 'none' || v === 'short' || v === 'full' || v === 'custom';
}
export function bounded(v: unknown, min: number, max: number, fallback: number) {
  return typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max, Math.floor(v))) : fallback;
}
export function validateConfig(raw: unknown, archive: Entry[], about?: AboutContent): Config {
  const x = record(raw);
  if (
    x.mode === 'sales' ||
    x.saleObjects ||
    x.saleFields ||
    x.version !== 1 ||
    !Array.isArray(x.sequence) ||
    x.sequence.some((id) => typeof id !== 'string')
  )
    throw Error('Not a supported portfolio configuration.');
  const str = (v: unknown, fallback = '', max = 20000) =>
    typeof v === 'string'
      ? v.length <= max
        ? v
        : (() => {
            throw Error('Configuration field too long.');
          })()
      : fallback;
  const sequence = Array.from(
    new Set(
      x.sequence.filter((id): id is string => typeof id === 'string' && archive.some((e) => e.id === id)),
    ),
  );
  const content = { ...DEFAULT_CONTENT };
  const input = record(x.content);
  for (const [k] of CONTENT_FIELDS) if (typeof input[k] === 'boolean') content[k] = input[k] as boolean;
  const overrides: Record<string, Override> = {};
  const src = record(x.overrides);
  for (const e of archive) {
    const o = record(src[e.id]);
    if (!Object.keys(o).length) continue;
    const f = record(o.fields);
    const fields: Partial<ContentOptions> = {};
    for (const [k] of CONTENT_FIELDS) if (typeof f[k] === 'boolean') fields[k] = f[k] as boolean;
    overrides[e.id] = {
      fields,
      description: mode(o.description) ? o.description : undefined,
      text: str(o.text),
      imageIds: Array.isArray(o.imageIds)
        ? Array.from(
            new Set(
              o.imageIds.filter(
                (id): id is string => typeof id === 'string' && images(e).some((im) => im.id === id),
              ),
            ),
          )
        : undefined,
    };
  }
  const extra = record(x.extras);
  return {
    version: 1,
    sequence,
    preset: bounded(x.preset, 0, PRESETS.length - 1, 0),
    limit: bounded(x.limit, 2, 100, 15),
    maxImages: bounded(x.maxImages, 1, 8, 3),
    recipient: str(x.recipient, '', 500),
    title: str(x.title, 'Selected works', 500),
    date: /^\d{4}-\d{2}-\d{2}$/.test(str(x.date)) ? str(x.date) : localDate(),
    descriptionMode: mode(x.descriptionMode) ? x.descriptionMode : 'short',
    content,
    overrides,
    extras: {
      items: Array.isArray(extra.items)
        ? options(about)
            .filter((o) => (extra.items as unknown[]).includes(o.id))
            .map((o) => o.id)
        : undefined,
      compact: extra.compact === true,
      bio: extra.bio === true,
      statement: extra.statement === true,
      highlights: extra.highlights === true,
    },
  };
}
export function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob),
    a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export type SaleObject = {
  id: string;
  parentId: string;
  title: string;
  size: string;
  edition: string;
  price: string;
  availability: 'unconfirmed' | 'available' | 'reserved' | 'sold' | 'nfs';
  confirmed: boolean;
  catalogueId?: string;
  imageId?: string;
};
export type SaleFields = { size: boolean; edition: boolean; price: boolean; availability: boolean };
export const SALE_FIELDS = [
  ['size', 'Size'],
  ['edition', 'Edition'],
  ['price', 'Retail price'],
  ['availability', 'Availability'],
] as const;
export function saleText(o: SaleObject, f: SaleFields) {
  return [
    f.size && o.size ? 'Size: ' + o.size : '',
    f.edition && o.edition ? 'Edition: ' + o.edition : '',
    f.price && o.confirmed && o.availability !== 'nfs' && o.price ? 'Retail price: ' + o.price : '',
    f.availability && o.confirmed
      ? 'Availability: ' +
        {
          available: 'Available',
          reserved: 'Reserved',
          sold: 'Sold',
          nfs: 'Not for sale',
          unconfirmed: 'To be confirmed',
        }[o.availability]
      : '',
  ]
    .filter(Boolean)
    .join('\n');
}
export function csvRows(t: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [],
    cell = '',
    quoted = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (c === '"') {
      if (quoted && t[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = !quoted;
    } else if (c === ',' && !quoted) {
      row.push(cell);
      cell = '';
    } else if ((c === '\n' || c === '\r') && !quoted) {
      if (c === '\r' && t[i + 1] === '\n') i++;
      row.push(cell);
      if (row.some((v) => v.trim())) rows.push(row);
      row = [];
      cell = '';
    } else cell += c;
  }
  if (quoted) throw Error('Unclosed quotation in CSV.');
  row.push(cell);
  if (row.some((v) => v.trim())) rows.push(row);
  return rows;
}
export function parseSaleCSV(t: string, archive: Entry[]): SaleObject[] {
  const rows = csvRows(t);
  const header = (rows.shift() || []).map((v) =>
    v
      .replace(/^\uFEFF/, '')
      .trim()
      .toLowerCase(),
  );
  const required = ['parentid', 'title'];
  if (required.some((k) => !header.includes(k)))
    throw Error('CSV requires parentId and title columns. Use the supplied template.');
  if (
    !rows.length ||
    new Set(header).size !== header.length ||
    header.some((k) => !['parentid', 'title', 'size', 'edition', 'price'].includes(k)) ||
    rows.some((r) => r.length !== header.length || r.some((v) => v.length > 500))
  )
    throw Error('Invalid CSV. Check template columns and field lengths (500 maximum).');
  if (rows.length > 500) throw Error('Import is limited to 500 objects.');
  return rows.map((r, i) => {
    const get = (k: string) => (r[header.indexOf(k)] || '').trim().slice(0, 500);
    const parentId = get('parentid'),
      title = get('title');
    if (!archive.some((e) => e.id === parentId) || !title)
      throw Error('Row ' + (i + 2) + ': unknown parentId or missing title.');
    if ((get('price') && !validMoney(get('price'))) || (get('edition') && !designation(get('edition'))))
      throw Error('Row ' + (i + 2) + ': use a price such as SGD 100 and an edition such as 1/3 or Unique.');
    return {
      id: crypto.randomUUID(),
      parentId,
      title,
      size: get('size'),
      edition: get('edition'),
      price: get('price'),
      availability: 'unconfirmed',
      confirmed: false,
    };
  });
}
export type Page =
  | { kind: 'cover' }
  | { kind: 'sale'; entry: Entry; object: SaleObject; images: EntryImage[] }
  | { kind: 'text'; title: string; text: string }
  | { kind: 'intro' | 'full' | 'pair'; entry: Entry; images: EntryImage[] };
export function chosenImages(entry: Entry, maxImages: number, overrides: Record<string, Override>) {
  const all = images(entry);
  const ids = overrides[entry.id]?.imageIds;
  return (
    ids === undefined
      ? all
      : ids.map((id) => all.find((im) => im.id === id)).filter((im): im is EntryImage => !!im)
  ).slice(0, maxImages);
}
export function compose(
  entries: Entry[],
  maxImages: number,
  overrides: Record<string, Override>,
  extras: Extras,
  about?: AboutContent,
): Page[] {
  const pages: Page[] = [{ kind: 'cover' }];
  for (const entry of entries) {
    const im = chosenImages(entry, maxImages, overrides);
    pages.push({ kind: 'intro', entry, images: im.slice(0, 1) });
    for (let i = 1; i < im.length; i += 2)
      pages.push({ kind: im.length - i === 1 ? 'full' : 'pair', entry, images: im.slice(i, i + 2) });
  }
  for (const option of options(about))
    if (included(extras, option)) pages.push({ kind: 'text', title: option.title, text: option.text });
  return pages;
}
export function plain(t: string) {
  return t
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\[\/?title\]/g, '')
    .replace(/<[^>]*>/g, '');
}
export function description(e: Entry, mode: DescriptionMode, o?: Override) {
  return mode === 'custom'
    ? o?.text || ''
    : mode === 'short'
      ? e.shortDescription
      : mode === 'full'
        ? plain(
            (e.blocks || [])
              .filter((b) => b.type === 'text')
              .map((b) => b.content)
              .join('\n\n') ||
              e.fullText ||
              e.shortDescription,
          )
        : '';
}
export function info(e: Entry, mode: DescriptionMode, content: ContentOptions, o?: Override) {
  const f = { ...content, ...o?.fields };
  const meta = [f.year ? e.date : '', f.medium ? e.medium : '', f.dimensions ? e.dimensions : '']
    .filter(Boolean)
    .join('\n');
  const h = f.history
    ? (e.presentationHistory || [])
        .map((h) => [h.title, h.venue, h.location, h.date].filter(Boolean).join(' · '))
        .join('\n')
    : '';
  const c = f.credits
    ? (e.credits || []).map((c) => [c.customRole || c.role, c.name].filter(Boolean).join(': ')).join('\n')
    : '';
  return [
    meta,
    description(e, o?.description || mode, o),
    h ? 'Presentation history\n' + h : '',
    c,
    f.links ? 'https://hongshuying.art/entry/' + encodeURIComponent(e.slug) : '',
  ]
    .filter(Boolean)
    .join('\n\n');
}

export type Extras = {
  bio: boolean;
  statement: boolean;
  highlights: boolean;
  items?: string[];
  compact?: boolean;
};
export type Option = { group: 'bio' | 'statement' | 'highlights'; id: string; title: string; text: string };
export function options(about?: AboutContent): Option[] {
  const result: Option[] = [];
  if (about?.shortBiography)
    result.push({ group: 'bio', id: 'bio', title: 'Artist biography', text: plain(about.shortBiography) });
  for (const section of about?.sections || [])
    if (section.role === 'statement')
      for (const item of section.items)
        result.push({
          group: 'statement',
          id: 'statement-' + section.id + '-' + item.id,
          title: 'Artist statement',
          text: plain([item.title, item.text].filter(Boolean).join('\n\n')),
        });
  for (const h of about?.highlights || [])
    result.push({
      group: 'highlights',
      id: 'highlight-' + h.id,
      title: h.title,
      text: plain(h.text) + (about?.cvUrl ? '\n\nFull CV: ' + about.cvUrl : ''),
    });
  return result;
}
export function included(extras: Extras, o: Option) {
  return extras.items?.includes(o.id) ?? extras[o.group];
}
export function readHistory(archive: Entry[], about?: AboutContent): HistoryItem[] {
  try {
    const rows: unknown = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
    if (!Array.isArray(rows)) return [];
    return rows.slice(0, 30).flatMap((row) => {
      try {
        if (
          typeof row.id !== 'string' ||
          !/^[-\w]+$/.test(row.id) ||
          typeof row.created !== 'string' ||
          !Number.isInteger(row.pages)
        )
          return [];
        const config = validateConfig(row.config, archive, about);
        return [
          {
            id: row.id,
            created: new Date(row.created).toISOString(),
            pages: row.pages,
            title: fileName(config.title, config.date),
            config,
          },
        ];
      } catch {
        return [];
      }
    });
  } catch {
    return [];
  }
}
