import { canonicalizeEntryIds } from './entryIdentity';
import type { ArchiveBundle } from './githubPublishing';

export function equalArchiveValue(a: any, b: any): boolean {
  if (a === b) return true;
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((value, i) => equalArchiveValue(value, b[i]));
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    return [...keys].every(key => equalArchiveValue(a[key], b[key]));
  }
  return false;
}
const object = (value: any) => value && typeof value === 'object' && !Array.isArray(value);

/** Which side wins for one conflicting item: the browser draft or GitHub. */
export type ConflictChoice = 'mine' | 'github';
export type ConflictResolutions = Record<string, ConflictChoice>;

export interface MergeConflict {
  /** Stable key (entry/tag IDs) used to record a choice. */
  key: string;
  /** Readable location, e.g. `entries[How We Learn(t)].shortDescription`. */
  label: string;
  /** Draft value (undefined = deleted in the draft). */
  mine: unknown;
  /** GitHub value (undefined = deleted on GitHub). */
  github: unknown;
}

export class MergeConflictError extends Error {
  constructor(public conflicts: MergeConflict[]) {
    super(`Publishing stopped because both your draft and GitHub changed: ${conflicts.slice(0, 5).map(c => c.label).join(', ')}${conflicts.length > 5 ? ` (+${conflicts.length - 5} more)` : ''}. Choose which version to keep for each item. Your draft is retained; nothing was overwritten.`);
    this.name = 'MergeConflictError';
  }
}

// Reconcile independent fields in blocks/images when their IDs and order match.
// Additions, deletions and reorderings remain atomic and require a choice when
// both sides changed, as do competing edits to the same field.
export function mergeArchive(base: ArchiveBundle, local: ArchiveBundle, remote: ArchiveBundle, resolutions: ConflictResolutions = {}): ArchiveBundle {
  base = canonicalizeEntryIds(base);
  local = canonicalizeEntryIds(local);
  remote = canonicalizeEntryIds(remote);
  const conflicts: MergeConflict[] = [];
  function merge(old: any, draft: any, latest: any, key: string, label: string): any {
    if (equalArchiveValue(draft, latest)) return draft;
    if (equalArchiveValue(draft, old)) return latest;
    if (equalArchiveValue(latest, old)) return draft;
    if (key.endsWith('.updatedAt')) return [draft, latest].filter(value => typeof value === 'string').sort().at(-1);
    if (/\.(?:blocks|images)$/.test(key) && Array.isArray(old) && Array.isArray(draft) && Array.isArray(latest)) {
      const ids = (values: any[]) => values.map(value => object(value) && typeof value.id === 'string' ? value.id : null);
      const originalIds = ids(old);
      const unchangedOrder = originalIds.every(Boolean) && new Set(originalIds).size === originalIds.length
        && equalArchiveValue(originalIds, ids(draft)) && equalArchiveValue(originalIds, ids(latest));
      if (unchangedOrder) {
        if (resolutions[key] === 'mine') return draft;
        if (resolutions[key] === 'github') return latest;
        return old.map((value, index) => merge(value, draft[index], latest[index], `${key}[${value.id}]`, `${label}[${value.id}]`));
      }
    }
    if (object(old) && object(draft) && object(latest)) {
      const result: Record<string, any> = {};
      for (const child of new Set([...Object.keys(old), ...Object.keys(draft), ...Object.keys(latest)])) {
        const value = merge(old[child], draft[child], latest[child], `${key}.${child}`, `${label}.${child}`);
        if (value !== undefined) result[child] = value;
      }
      return result;
    }
    const choice = resolutions[key];
    if (choice === 'mine') return draft;
    if (choice === 'github') return latest;
    conflicts.push({ key, label, mine: draft, github: latest });
    return draft;
  }
  function records(kind: 'entries' | 'tags') {
    const old = new Map(base[kind].map(value => [value.id, value] as const));
    const draft = new Map(local[kind].map(value => [value.id, value] as const));
    const latest = new Map(remote[kind].map(value => [value.id, value] as const));
    const ids = (values: {id: string}[]) => values.map(value => value.id);
    const order = equalArchiveValue(ids(local[kind]), ids(base[kind])) ? remote[kind] : local[kind];
    const result: any[] = [];
    for (const id of new Set([...ids(order), ...ids(remote[kind]), ...ids(local[kind]), ...ids(base[kind])])) {
      const name = (draft.get(id) as any)?.title || (draft.get(id) as any)?.label || (latest.get(id) as any)?.title || (latest.get(id) as any)?.label || id;
      const value = merge(old.get(id), draft.get(id), latest.get(id), `${kind}[${id}]`, `${kind}[${name}]`);
      if (value !== undefined) result.push(value);
    }
    return result;
  }
  const result = { version: 3, entries: records('entries'), tags: records('tags'), settings: merge(base.settings, local.settings, remote.settings, 'settings', 'settings') };
  if (conflicts.length) throw new MergeConflictError(conflicts);
  return result;
}
