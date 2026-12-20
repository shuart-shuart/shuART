import { readChanges, type InventoryObject, type Movement, type ImageMapping } from './inventory';
import type { RegisterCandidate } from './register';

/**
 * Inventory memory: one private JSON file in the editor owner's Google Drive.
 * The drive.file scope only lets this editor see files it created or that were
 * picked in it, so the file is found by name among those. It never goes to GitHub.
 */
export const MEMORY_NAME = 'Studio inventory memory (private).json';
const FILES = 'https://www.googleapis.com/drive/v3/files';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files';

export type Memory = {
  version: 2;
  savedAt: string;
  /** Drive file ID of the master workbook, so another device can open it. */
  workbookId: string;
  /** SHA-256 of the workbook these objects were last checked against. */
  source: string;
  objects: InventoryObject[];
  events: Movement[];
  mappings: ImageMapping[];
};

export class DriveError extends Error {
  constructor(public status: number) {
    super(status === 401 ? 'expired' : 'drive ' + status);
  }
}
async function call(url: string, token: string, init: RequestInit = {}) {
  const r = await fetch(url, {
    ...init,
    signal: AbortSignal.timeout(60000),
    headers: { ...(init.headers || {}), Authorization: 'Bearer ' + token },
  });
  if (!r.ok) throw new DriveError(r.status);
  return r;
}

export function buildMemory(
  workbookId: string,
  source: string,
  objects: InventoryObject[],
  events: Movement[],
  catalogue: RegisterCandidate[],
  held: { objects: InventoryObject[]; events: Movement[] } = { objects: [], events: [] },
): Memory {
  return {
    version: 2,
    savedAt: new Date().toISOString(),
    workbookId,
    source,
    objects: [...objects, ...held.objects],
    events: [...events, ...held.events],
    mappings: catalogue.map((c) => ({ catalogueId: c.catalogueId, parentId: c.parentId, imageId: c.imageId || '' })),
  };
}

/**
 * Restores memory against the catalogue now loaded. Records are matched by catalogue ID
 * (issued IDs are never renumbered), so a newer workbook still restores. Verification
 * is kept only when the workbook is unchanged since it was given.
 */
export function restoreMemory(raw: string, digest: string, catalogue: RegisterCandidate[]) {
  const parsed = JSON.parse(raw) as Partial<Memory>;
  if (!parsed || parsed.version !== 2 || typeof parsed.source !== 'string') throw Error('Unknown memory file.');
  const known = new Set(catalogue.filter((c) => c.physical !== false).map((c) => c.catalogueId));
  const objects = (parsed.objects || []).filter((o) => known.has(o?.catalogueId));
  const kept = new Set(objects.map((o) => o.id));
  const events = (parsed.events || []).filter((m) => kept.has(m?.objectId));
  const restored = readChanges(
    JSON.stringify({ version: 1, source: digest, objects, events, mappings: parsed.mappings || [] }),
    digest,
    catalogue,
  );
  const unchanged = parsed.source === digest;
  const verified = new Map(objects.map((o) => [o.id, o.verified === true]));
  return {
    ...restored,
    objects: restored.objects.map((o) => ({ ...o, verified: unchanged && !!verified.get(o.id) })),
    workbookId: typeof parsed.workbookId === 'string' && /^[-\w]{10,200}$/.test(parsed.workbookId) ? parsed.workbookId : '',
    savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : '',
    // Records no longer in the workbook are carried along untouched, never deleted.
    held: {
      objects: (parsed.objects || []).filter((o) => !known.has(o?.catalogueId)),
      events: (parsed.events || []).filter((m) => !kept.has(m?.objectId)),
    },
    unchanged,
  };
}

export async function findMemory(token: string, name = MEMORY_NAME): Promise<string> {
  const q = encodeURIComponent(`name = '${name.replace(/'/g, "\\'")}' and trashed = false`);
  const r = await call(`${FILES}?q=${q}&spaces=drive&orderBy=modifiedTime desc&pageSize=5&fields=files(id)`, token);
  const files = ((await r.json()).files || []) as { id: string }[];
  return files[0]?.id || '';
}
/** Raised when the memory file was saved somewhere else (another browser or device) since this page read it. */
export class MemoryConflict extends Error {
  constructor(public modifiedTime: string) {
    super('changed elsewhere');
  }
}
async function meta(token: string, id: string) {
  const r = await call(`${FILES}/${encodeURIComponent(id)}?fields=version,modifiedTime`, token);
  return (await r.json()) as { version: string; modifiedTime: string };
}
export async function readMemory(token: string, id: string): Promise<{ text: string; version: string }> {
  const { version } = await meta(token, id);
  const r = await call(`${FILES}/${encodeURIComponent(id)}?alt=media`, token);
  if (Number(r.headers.get('content-length')) > 8_000_000) throw Error('Memory file too large.');
  return { text: await r.text(), version };
}
/**
 * Saves the memory file and returns its ID and new version. Unless `force` is set, it first
 * checks that nobody saved since `expected` (the version this page last read or wrote) and
 * throws MemoryConflict instead of overwriting.
 */
export async function writeMemory(
  token: string,
  id: string,
  expected: string,
  memory: object,
  force = false,
  file: { name: string; description: string } = {
    name: MEMORY_NAME,
    description: 'Private. Saved by the website editor’s Studio Inventory. Contains prices and sale records; do not share.',
  },
): Promise<{ id: string; version: string }> {
  const body = JSON.stringify(memory);
  if (!id) {
    // Another browser may have created the file since this page looked.
    const existing = await findMemory(token, file.name);
    if (existing && !force) throw new MemoryConflict((await meta(token, existing)).modifiedTime);
    id = existing;
  }
  if (id) {
    if (!force) {
      const now = await meta(token, id);
      if (now.version !== expected) throw new MemoryConflict(now.modifiedTime);
    }
    const r = await call(`${UPLOAD}/${encodeURIComponent(id)}?uploadType=media&fields=id,version`, token, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body,
    });
    const out = await r.json();
    return { id: out.id, version: String(out.version) };
  }
  const boundary = 'studio' + crypto.randomUUID();
  const info = JSON.stringify({ name: file.name, mimeType: 'application/json', description: file.description });
  const r = await call(`${UPLOAD}?uploadType=multipart&fields=id,version`, token, {
    method: 'POST',
    headers: { 'Content-Type': 'multipart/related; boundary=' + boundary },
    body: `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${info}\r\n--${boundary}\r\nContent-Type: application/json\r\n\r\n${body}\r\n--${boundary}--`,
  });
  const out = await r.json();
  return { id: out.id, version: String(out.version) };
}

/** Downloads the master workbook by Drive ID (works in shared drives). A Google Sheet is exported as Excel. */
export async function readWorkbook(token: string, id: string): Promise<File> {
  if (!/^[-\w]{10,200}$/.test(id)) throw Error('Invalid workbook ID.');
  let r: Response;
  try {
    r = await call(`${FILES}/${id}?alt=media&supportsAllDrives=true`, token);
  } catch (e) {
    // Drive refuses a direct download of a native Google Sheet (403), so export it instead.
    if (!(e instanceof DriveError) || e.status !== 403) throw e;
    const xlsx = encodeURIComponent('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    r = await call(`${FILES}/${id}/export?mimeType=${xlsx}`, token);
  }
  if (Number(r.headers.get('content-length')) > 8_000_000) throw Error('Workbook too large.');
  return new File([await r.blob()], 'Catalogue.xlsx');
}

/** Drive file ID from a catalogue "Image link" (https://drive.google.com/file/d/<id>/view). */
export function imageFileId(link?: string) {
  return link?.match(/^https:\/\/drive\.google\.com\/file\/d\/([-\w]+)\/view$/)?.[1] || '';
}
export async function readImage(token: string, id: string): Promise<Blob> {
  const r = await call(`${FILES}/${id}?alt=media&supportsAllDrives=true`, token);
  if (Number(r.headers.get('content-length')) > 25_000_000) throw Error('Image too large.');
  return r.blob();
}
