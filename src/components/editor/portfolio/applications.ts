export const columns = [
  'Call',
  'Application info needed',
  'Show when/how',
  'HOW',
  'Idea',
  'Cost',
  'Deadline',
];
export function parseCalls(rows: string[][]) {
  const [header, ...body] = rows;
  const ix = columns.map((k) => header?.findIndex((s) => s.trim() === k) ?? -1);
  if (ix.includes(-1)) throw Error('Choose the Open Calls worksheet with its seven original headers.');
  return body.map((row) => ix.map((i) => row[i] || '')).filter((row) => row[0].trim());
}
export type Work = {
  id: string;
  status: string;
  proposal: string;
  ids: string[];
  tasks: { text: string; done: boolean }[];
  links: string;
};
export function startWork(call: string[]): Work {
  return {
    id: crypto.randomUUID(),
    status: 'Considering',
    proposal: call[4],
    ids: [],
    links: '',
    tasks: call[1]
      .split(/\r?\n/)
      .filter((s) => s.trim())
      .map((text) => ({ text, done: false })),
  };
}
export function validWork(work: unknown): work is Work {
  const w = work as Work;
  return (
    !!w &&
    typeof w.id === 'string' &&
    typeof w.links === 'string' &&
    typeof w.proposal === 'string' &&
    typeof w.status === 'string' &&
    Array.isArray(w.ids) &&
    w.ids.every((x) => typeof x === 'string') &&
    Array.isArray(w.tasks) &&
    w.tasks.every((t) => !!t && typeof t.text === 'string' && typeof t.done === 'boolean')
  );
}
/** Reads the latest saved version of one call from the tracker's old "Studio Applications" tab. */
export function parseLog(rows: string[][], key: string) {
  const matches = rows.filter((r) => r[0] === key);
  const last = matches.at(-1);
  if (!last) return;
  const work = JSON.parse(last[2]);
  if (!validWork(work)) throw Error('Invalid work log');
  return { version: last[1], work };
}
export function checkRevision(expected: string, actual: string) {
  if (expected !== actual) throw Error('Conflict');
}
/** Same identity as before: call name and deadline. */
export const callKey = (row: string[]) => JSON.stringify([row[0], row[6]]);

/**
 * Applications memory: one private JSON file in the editor owner's Google Drive, like the
 * inventory memory. Proposals, statuses, shortlists and links stay there, never in the
 * shared tracker, and never on GitHub.
 */
export const APPS_MEMORY = {
  name: 'Studio applications memory (private).json',
  description: 'Private. Saved by the website editor’s Studio Applications. Contains proposals and application notes; do not share.',
};
export type AppsMemory = {
  version: 1;
  kind: 'applications';
  savedAt: string;
  /** Drive file ID of the tracker spreadsheet, so another device can open it. */
  trackerId: string;
  /** Applications by call key, including calls no longer in the tracker (kept, never deleted). */
  works: Record<string, Work>;
};
export function buildAppsMemory(trackerId: string, works: Record<string, Work>, held: Record<string, unknown> = {}): AppsMemory {
  // Unreadable entries are written back untouched rather than lost.
  return { version: 1, kind: 'applications', savedAt: new Date().toISOString(), trackerId, works: { ...(held as Record<string, Work>), ...works } };
}
export function restoreAppsMemory(raw: string) {
  const parsed = JSON.parse(raw) as Partial<AppsMemory>;
  if (!parsed || parsed.version !== 1 || parsed.kind !== 'applications' || typeof parsed.works !== 'object' || !parsed.works)
    throw Error('Unknown applications memory file.');
  const works: Record<string, Work> = {};
  const held: Record<string, unknown> = {};
  for (const [key, work] of Object.entries(parsed.works)) {
    if (validWork(work)) works[key] = work;
    else held[key] = work;
  }
  return {
    works,
    held,
    trackerId: typeof parsed.trackerId === 'string' && /^[-\w]{10,200}$/.test(parsed.trackerId) ? parsed.trackerId : '',
    savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : '',
  };
}
/**
 * Brings in applications saved by the old "Save version to tracker" button, for calls that the
 * private memory does not have yet. Unreadable rows are skipped.
 */
export function importLegacy(rows: string[][], works: Record<string, Work>) {
  const next = { ...works };
  let imported = 0;
  for (const key of new Set(rows.slice(1).map((r) => r[0]).filter(Boolean))) {
    if (next[key]) continue;
    try {
      const saved = parseLog(rows, key);
      if (saved) {
        next[key] = saved.work;
        imported++;
      }
    } catch {
      /* skip */
    }
  }
  return { works: next, imported };
}
