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

export async function findMemory(token: string): Promise<string> {
  const q = encodeURIComponent(`name = '${MEMORY_NAME.replace(/'/g, "\\'")}' and trashed = false`);
  const r = await call(`${FILES}?q=${q}&spaces=drive&orderBy=modifiedTime desc&pageSize=5&fields=files(id)`, token);
  const files = ((await r.json()).files || []) as { id: string }[];
  return files[0]?.id || '';
}
export async function readMemory(token: string, id: string): Promise<string> {
  const r = await call(`${FILES}/${encodeURIComponent(id)}?alt=media`, token);
  if (Number(r.headers.get('content-length')) > 8_000_000) throw Error('Memory file too large.');
  return r.text();
}
/** Creates the memory file the first time, then updates it in place. Returns its ID. */
export async function writeMemory(token: string, id: string, memory: Memory): Promise<string> {
  const body = JSON.stringify(memory);
  if (id) {
    await call(`${UPLOAD}/${encodeURIComponent(id)}?uploadType=media&fields=id`, token, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body,
    });
    return id;
  }
  const boundary = 'studio' + crypto.randomUUID();
  const meta = JSON.stringify({
    name: MEMORY_NAME,
    mimeType: 'application/json',
    description: 'Private. Saved by the website editor’s Studio Inventory. Contains prices and sale records; do not share.',
  });
  const r = await call(`${UPLOAD}?uploadType=multipart&fields=id`, token, {
    method: 'POST',
    headers: { 'Content-Type': 'multipart/related; boundary=' + boundary },
    body: `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n--${boundary}\r\nContent-Type: application/json\r\n\r\n${body}\r\n--${boundary}--`,
  });
  return (await r.json()).id as string;
}

/** Downloads the master workbook by Drive ID (works in shared drives). */
export async function readWorkbook(token: string, id: string): Promise<File> {
  if (!/^[-\w]{10,200}$/.test(id)) throw Error('Invalid workbook ID.');
  const r = await call(`${FILES}/${id}?alt=media&supportsAllDrives=true`, token);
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
