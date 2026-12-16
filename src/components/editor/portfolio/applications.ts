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
export function parseLog(rows: string[][], key: string) {
  const matches = rows.filter((r) => r[0] === key);
  const last = matches.at(-1);
  if (!last) return;
  const work = JSON.parse(last[2]) as Work;
  if (
    !work ||
    typeof work.id !== 'string' ||
    typeof work.links !== 'string' ||
    typeof work.proposal !== 'string' ||
    typeof work.status !== 'string' ||
    !Array.isArray(work.ids) ||
    !work.ids.every((x) => typeof x === 'string') ||
    !Array.isArray(work.tasks) ||
    !work.tasks.every((t) => typeof t.text === 'string' && typeof t.done === 'boolean')
  )
    throw Error('Invalid work log');
  return { version: last[1], work };
}
export function checkRevision(expected: string, actual: string) {
  if (expected !== actual) throw Error('Conflict');
}
