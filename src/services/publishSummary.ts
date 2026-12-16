import type { ArchiveBundle } from './githubPublishing';
import { equalArchiveValue } from './archiveMerge';
import { isScheduled, formatPublishAt } from './visibility';

export function summarizePublication(current: ArchiveBundle, draft: ArchiveBundle): string[] {
  const changes: string[] = [];
  function compareRecords<T extends { id: string }>(
    previous: T[], next: T[], label: string, title: (record: T) => string,
    fields: (record: T) => unknown,
  ) {
    const before = new Map(previous.map(record => [record.id, record]));
    const after = new Set(next.map(record => record.id));
    const added = next.filter(record => !before.has(record.id));
    const edited = next.filter(record => {
      const old = before.get(record.id);
      return old && !equalArchiveValue(fields(old), fields(record));
    });
    const removed = previous.filter(record => !after.has(record.id));
    for (const [action, records] of [['added', added], ['updated', edited], ['removed', removed]] as const) {
      if (records.length) {
        const names = records.slice(0, 4).map(title).join(', ');
        const more = records.length > 4 ? ` (+${records.length - 4} more)` : '';
        const noun = records.length === 1 ? label : label === 'entry' ? 'entries' : 'subjects';
        changes.push(`${records.length} ${noun} ${action} · ${names}${more}`);
      }
    }
  }
  compareRecords(
    current.entries.filter(entry => entry.status === 'published'),
    draft.entries.filter(entry => entry.status === 'published'),
    'entry', entry => entry.title,
    ({ notesForArtist, updatedAt, ...entry }) => entry,
  );
  compareRecords(current.tags, draft.tags, 'subject', tag => tag.label, tag => tag);
  const before = new Map(current.entries.map(entry => [entry.id, entry.publishAt]));
  for (const entry of draft.entries) {
    if (isScheduled(entry) && before.get(entry.id) !== entry.publishAt) changes.push(`Local reminder only, manual release required after ${formatPublishAt(entry.publishAt!)} · ${entry.title}`);
  }

  const { updatedAt: previousTime, updatedBy: previousEditor, ...previous } = current.settings;
  const { updatedAt: draftTime, updatedBy: draftEditor, ...next } = draft.settings;
  const labels: Partial<Record<keyof typeof next, string>> = {
    about: 'About', index: 'Index', footer: 'Footer', glossary: 'Inline links',
    fonts: 'Typography', typography: 'Typography', navOrder: 'Navigation', showWander: 'Navigation',
  };
  const settings = new Set<string>();
  for (const key of new Set([...Object.keys(previous), ...Object.keys(next)]) as Set<keyof typeof next>) {
    if (!equalArchiveValue(previous[key], next[key])) settings.add(labels[key] ?? 'Other site settings');
  }
  for (const label of settings) changes.push(`${label} updated`);
  return changes;
}
