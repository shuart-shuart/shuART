import type { Entry } from '../types';
import type { ArchiveBundle } from './githubPublishing';
import { withoutLegacyBodyFields } from './blockUtils';
import { isPubliclyVisible } from './visibility';

// A scheduled time is a reminder. A browser clock, including an incorrect one,
// cannot release local work. Only selecting Published clears the reminder.
export function heldForRelease(entry: Pick<Entry, 'status' | 'publishAt'>) {
  return entry.status === 'published' && entry.publishAt !== undefined;
}

export function publicSelection(draft: ArchiveBundle, current?: ArchiveBundle): ArchiveBundle {
  const live = new Map(current?.entries.filter((e) => isPubliclyVisible(e)).map((e) => [e.id, e]));
  const entries: Entry[] = [];
  for (const entry of draft.entries) {
    if (entry.status !== 'published') continue;
    // A scheduled revision can have a new slug. Retain the last public copy
    // under its original ID until that revision is explicitly released.
    const source = heldForRelease(entry)
      ? [entry.id, ...(entry.aliases || [])].map((id) => live.get(id)).find(Boolean)
      : entry;
    if (!source) continue;
    const { notesForArtist, ...publicFields } = source;
    entries.push(withoutLegacyBodyFields(publicFields));
  }
  const local = draft.entries.filter((e) => e.status === 'draft' || heldForRelease(e));
  const privateTags = new Set(local.flatMap((e) => e.tagIds));
  const publicTags = new Set(entries.flatMap((e) => e.tagIds));
  const existing = new Map(current?.tags.map((t) => [t.id, t]));
  const tags = draft.tags.flatMap((tag) => {
    if (!privateTags.has(tag.id) || publicTags.has(tag.id)) return [tag];
    const old = existing.get(tag.id);
    return old ? [old] : [];
  });
  return { version: 3, entries, tags, settings: draft.settings };
}

// Run on the final merged selection, before *any* Git blob write. Public
// fields are independently editable, so reject cross-links instead of silently
// dropping edits or copying private attachments into shared site settings.
export function checkPublicReferences(draft: ArchiveBundle, selected: ArchiveBundle) {
  const held = draft.entries.filter((e) => e.status === 'draft' || heldForRelease(e));
  if (!held.length) return;
  const ids = new Set(held.flatMap((e) => [e.id, ...(e.aliases || [])]).map((id) => id.toLowerCase()));
  for (const e of selected.entries) {
    for (const id of [e.id, ...(e.aliases || [])]) ids.delete(id.toLowerCase());
  }
  const blocked = (id: string) => ids.has(id.trim().toLowerCase());
  const stop = () => {
    throw Error(
      'A public connection, subject or link points to a local draft or scheduled entry. Remove the public link or release the entry first. Nothing was uploaded.',
    );
  };
  for (const e of selected.entries) {
    if (e.relatedEntryIds.some(blocked) || e.associatedProjectIds?.some(blocked)) stop();
  }
  if (selected.tags.some((t) => t.linkedNoteId && blocked(t.linkedNoteId))) stop();

  const privateMedia = new Set<string>();
  function strings(value: unknown, visit: (s: string) => void) {
    if (typeof value === 'string') visit(value);
    else if (value && typeof value === 'object')
      Object.values(value).forEach((child) => strings(child, visit));
  }
  strings(held, (value) => {
    if (value.startsWith('data:')) privateMedia.add(value);
  });
  strings(selected, (value) => {
    if (value.startsWith('data:')) {
      if (privateMedia.has(value))
        throw Error(
          'An upload is shared with a draft or scheduled entry. Remove it from public content before publishing. Nothing was uploaded.',
        );
      return;
    }
    for (const match of value.matchAll(/(?:\[\[|entry\/)([^\]|"'<>)?#\n]+)/gi)) {
      let target = match[1].split('/')[0];
      try {
        target = decodeURIComponent(target);
      } catch {
        /* literal link */
      }
      if (blocked(target) || blocked(target.split(/\s/)[0])) stop();
    }
  });
}
