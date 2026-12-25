import type { Entry } from '../types';
import { indexSortTitle, sortIndexEntries } from './indexSorting';

export const EDITOR_SORTS = [
  ['current', 'Current order'], ['title-asc', 'Title A–Z'], ['title-desc', 'Title Z–A'],
  ['date-desc', 'Date: newest first'], ['date-asc', 'Date: oldest first'],
  ['updated-desc', 'Last updated: newest first'], ['updated-asc', 'Last updated: oldest first'],
  ['type', 'Type A–Z'], ['status', 'Status A–Z'],
] as const;
export type EditorSort = typeof EDITOR_SORTS[number][0];
const collator = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });

/** A view-only sort: never mutates the archive or the editor's input array. */
export function sortEditorEntries(entries: Entry[], sort: EditorSort): Entry[] {
  if (sort === 'current') return [...entries];
  if (sort.startsWith('title-') || sort.startsWith('date-')) return sortIndexEntries(entries, {
    key: sort.startsWith('title-') ? 'title' : 'year',
    direction: sort.endsWith('-asc') ? 'ascending' : 'descending',
  });
  return [...entries].sort((a, b) => {
    if (sort.startsWith('updated-')) {
      const first = Date.parse(a.updatedAt), second = Date.parse(b.updatedAt);
      if (!Number.isFinite(first) || !Number.isFinite(second)) {
        if (Number.isFinite(first) !== Number.isFinite(second)) return Number.isFinite(first) ? -1 : 1;
      } else if (first !== second) return (first - second) * (sort === 'updated-asc' ? 1 : -1);
    } else {
      const comparison = collator.compare(sort === 'status' ? a.status : a.type, sort === 'status' ? b.status : b.type);
      if (comparison) return comparison;
    }
    return collator.compare(indexSortTitle(a), indexSortTitle(b)) || collator.compare(a.id, b.id);
  });
}
