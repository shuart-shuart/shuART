import { authorize, loadGoogle, DRIVE_READ, SHEETS } from './google';
import { checkRevision, parseCalls, parseLog, type Work } from './applications';

// Tokens live only in an individual operation. Never persist signed URLs or API errors.
export async function connect() {
  await loadGoogle();
  return authorize();
}
/** Sign-in for Studio Inventory: also reads the workbook and images by their Drive links. */
export async function connectRead() {
  await loadGoogle();
  return authorize([DRIVE_READ]);
}
/** Sign-in for Studio Applications: reads and appends to the tracker spreadsheet by its link. */
export async function connectSheets() {
  await loadGoogle();
  return authorize([SHEETS]);
}
export function fileId(url: string) {
  const m = url
    .trim()
    .match(
      /^https:\/\/(?:docs\.google\.com\/(?:spreadsheets|document)|drive\.google\.com\/file)\/d\/([\w-]+)(?:\/|$)/,
    );
  if (!m) throw Error('Invalid link');
  return m[1];
}
export async function readFile(url: string, grant?: string) {
  const id = fileId(url),
    token = grant ?? (await connectRead());
  const r = await fetch('https://www.googleapis.com/drive/v3/files/' + id + '?alt=media&supportsAllDrives=true', {
    headers: { Authorization: 'Bearer ' + token },
  });
  if (!r.ok) throw Error('Unavailable');
  return new File([await r.blob()], 'Catalogue.xlsx');
}
async function sheets(id: string, token: string, path: string, body?: unknown) {
  const r = await fetch('https://sheets.googleapis.com/v4/spreadsheets/' + id + path, {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  if (!r.ok) throw Error('Unavailable');
  return r.json();
}
export const headers = [
  'Call key',
  'Revision',
  'Application JSON',
  'Call',
  'Deadline',
  'Status',
  'Outstanding tasks',
  'Selected artwork IDs',
  'Document links',
  'Application ID',
  'Saved (UTC)',
];
export function logRow(key: string, version: string, work: Work, call: string[]) {
  return [
    key,
    version,
    JSON.stringify(work),
    call[0],
    call[6],
    work.status,
    work.tasks
      .filter((t) => !t.done)
      .map((t) => t.text)
      .join('\n'),
    work.ids.join(', '),
    work.links,
    work.id,
    new Date().toISOString(),
  ];
}
export async function tracker(id: string, token: string) {
  const meta = await sheets(id, token, '?fields=sheets(properties(sheetId,title))');
  const log = meta.sheets.find(
    (s: { properties: { title: string } }) => s.properties.title === 'Studio Applications',
  );
  const calls = parseCalls((await sheets(id, token, "/values/'Open%20Calls'!A1:G5000")).values || []);
  const rows: string[][] = log
    ? (await sheets(id, token, "/values/'Studio%20Applications'!A1:K5000")).values || []
    : [];
  if (log && rows[0]?.join('|') !== headers.join('|')) throw Error('Unknown sheet');
  return { calls, rows, logId: log?.properties.sheetId as number | undefined };
}
export const callKey = (row: string[]) => JSON.stringify([row[0], row[6]]);
export async function saveWork(id: string, call: string[], expected: string, work: Work) {
  const token = await connectSheets();
  const { calls, rows, logId } = await tracker(id, token);
  const key = callKey(call),
    matches = calls.filter((c) => callKey(c) === key);
  if (matches.length !== 1 || JSON.stringify(matches[0]) !== JSON.stringify(call) || rows.length >= 4999)
    throw Error('Conflict');
  checkRevision(expected, parseLog(rows, key)?.version || '');
  const version = crypto.randomUUID(),
    sheetId = logId ?? crypto.getRandomValues(new Uint32Array(1))[0] % 2000000000;
  const values = (row: string[]) => ({
    values: row.map((stringValue) => ({ userEnteredValue: { stringValue } })),
  });
  // A unique named range for each consumed revision makes simultaneous saves
  // of that revision collide inside the same atomic Sheets batch.
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key + '|' + expected));
  const name =
    'Studio_revision_' + Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
  await sheets(id, token, ':batchUpdate', {
    requests: [
      ...(logId === undefined
        ? [{ addSheet: { properties: { sheetId, title: 'Studio Applications' } } }]
        : []),
      {
        addNamedRange: {
          namedRange: {
            name,
            range: { sheetId, startRowIndex: 0, endRowIndex: 1, startColumnIndex: 0, endColumnIndex: 1 },
          },
        },
      },
      {
        appendCells: {
          sheetId,
          fields: 'userEnteredValue',
          rows: [...(logId === undefined ? [values(headers)] : []), values(logRow(key, version, work, call))],
        },
      },
    ],
  });
  const confirmed = await tracker(id, token);
  if (parseLog(confirmed.rows, key)?.version !== version) throw Error('Save not confirmed');
  return version;
}

// Object URLs stay outside public archive data, configuration JSON and Slides.
export async function privateImage(url: string, grant?: string) {
  const token = grant ?? (await connectRead());
  const response = await fetch('https://www.googleapis.com/drive/v3/files/' + fileId(url) + '?alt=media&supportsAllDrives=true', {
    headers: { Authorization: 'Bearer ' + token },
  });
  if (!response.ok || Number(response.headers.get('content-length')) > 25000000) throw Error('Unavailable');
  return localImage(await response.blob());
}
export async function localImage(blob: Blob) {
  if (!/^image\/(png|jpeg|webp|gif)$/.test(blob.type) || blob.size > 25000000) throw Error('Unsupported image');
  const image = await createImageBitmap(blob);
  image.close();
  return URL.createObjectURL(blob);
}
