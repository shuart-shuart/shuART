import type { Entry } from '../types';
import { images } from '../components/editor/portfolio/model';

/** One public catalogue record. Every field here is shown on the public site. */
export type CatalogueWork = {
  kind: 'artwork' | 'publication';
  title: string;
  series: string;
  year: string;
  medium: string;
  dimensions: string;
  edition: string;
  entryId: string;
  imageId: string;
};
export type CatalogueData = { works: CatalogueWork[] };

const clean = (v: string) => v.replace(/\s+/g, ' ').trim();

/**
 * Edition as published: the size only. Notes in brackets (such as which proofs are
 * not for sale) are private, and a figure marked as a guide is not an edition size.
 */
export function publicEdition(source: string): string {
  if (/guide/i.test(source)) return '';
  return clean(source.replace(/\([^)]*\)/g, ''));
}

/** Allow-lists the fields of one workbook row; returns null for records that are not public works. */
export function publicCatalogueWork(row: {
  recordType: string; title: string; series: string; year: string; medium: string;
  dimensions: string; edition: string; entryId: string; imageId: string;
}): CatalogueWork | null {
  const type = row.recordType.trim().toLowerCase();
  if (type !== 'artwork' && type !== 'publication') return null;
  // Only works that already have a published page on the site.
  if (!row.entryId) return null;
  const series = clean(row.series);
  return {
    kind: type,
    title: clean(row.title),
    series: series === 'Publications' ? '' : series,
    year: clean(row.year),
    medium: clean(row.medium),
    dimensions: clean(row.dimensions),
    edition: publicEdition(row.edition),
    entryId: row.entryId,
    imageId: row.imageId,
  };
}

export type CatalogueGroup = { entry?: Entry; key: string; works: CatalogueWork[]; latest: number };

const latestYear = (v: string) => Math.max(0, ...(v.match(/\d{4}/g) || []).map(Number));

/** Groups works by their project page, newest first; works keep the workbook's order within a group. */
export function catalogueGroups(data: CatalogueData, entries: Entry[]): CatalogueGroup[] {
  const groups = new Map<string, CatalogueGroup>();
  for (const work of data.works) {
    const entry = entries.find((e) => e.id === work.entryId);
    const key = entry?.id || 'work:' + work.title;
    const group = groups.get(key) || { entry, key, works: [], latest: 0 };
    group.works.push(work);
    group.latest = Math.max(group.latest, latestYear(work.year));
    groups.set(key, group);
  }
  return [...groups.values()].sort((a, b) => b.latest - a.latest);
}

/** The work's own image on its project page, if one was matched by caption. */
export function workImage(work: CatalogueWork, entry?: Entry) {
  return entry && work.imageId ? images(entry).find((i) => i.id === work.imageId) : undefined;
}
export function coverImage(entry?: Entry) {
  return entry ? images(entry)[0] : undefined;
}
