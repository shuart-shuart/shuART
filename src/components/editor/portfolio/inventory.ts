import { validMoney, designation } from './validation';
import type { RegisterCandidate } from './register';
export type ObjectStatus = 'unverified' | 'available' | 'reserved' | 'consigned' | 'sold' | 'nfs';
export type InventoryObject = {
  id: string;
  catalogueId: string;
  edition: string;
  status: ObjectStatus;
  location: string;
  condition: string;
  retail: string;
  verified: boolean;
  notes?: string;
};
export function newObject(c: RegisterCandidate): InventoryObject {
  return {
    id: crypto.randomUUID(),
    catalogueId: c.catalogueId,
    edition: '',
    status: 'unverified',
    location: '',
    condition: '',
    retail: c.price,
    verified: false,
    notes: '',
  };
}
export function identityIssue(o: InventoryObject, all: InventoryObject[]) {
  const key = designation(o.edition);
  if (!key) return 'Enter Unique, 1/3 or AP 1 (actual object, not edition size).';
  if (
    all.some(
      (other) =>
        other !== o &&
        (other.id === o.id || (other.catalogueId === o.catalogueId && designation(other.edition) === key)),
    )
  )
    return 'Duplicate object ID or designation. Resolve it before verification.';
  if (o.retail && !validMoney(o.retail)) return 'Use currency and positive amount, e.g. SGD 100.';
  if (o.status === 'unverified') return 'Choose availability.';
  return '';
}
export function canResume(objects: InventoryObject[]) {
  return objects.every(
    (o) =>
      (!o.retail || validMoney(o.retail)) &&
      (!o.edition ||
        (!!designation(o.edition) &&
          !objects.some(
            (x) =>
              x !== o && x.catalogueId === o.catalogueId && designation(x.edition) === designation(o.edition),
          ))),
  );
}
export function eligible(o: InventoryObject) {
  return (
    o.verified &&
    !!designation(o.edition) &&
    validMoney(o.retail) &&
    (o.status === 'available' || o.status === 'consigned')
  );
}
export function csvCell(s: string) {
  const safe = /^[\s\u0000-\u001f]*[=+\-@]/.test(s) || /^[\t\r\n]/.test(s) ? "'" + s : s;
  return '"' + safe.replace(/"/g, '""') + '"';
}
export function csvTable(rows: string[][]) {
  return rows.map((r) => r.map(csvCell).join(',')).join('\r\n');
}
export function consignmentCSV(
  objects: InventoryObject[],
  catalogue: RegisterCandidate[],
  recipient: string,
) {
  if (
    !recipient.trim() ||
    objects.some(
      (o) =>
        eligible(o) &&
        (identityIssue(o, objects) ||
          !catalogue.some((c) => c.catalogueId === o.catalogueId && c.physical !== false)),
    )
  )
    throw Error('Check consignee and object identities.');
  return csvTable([
    [
      'Consignee',
      'Catalogue ID',
      'Object ID',
      'Artwork',
      'Year',
      'Medium',
      'Dimensions',
      'Edition',
      'Retail price',
    ],
    ...objects.filter(eligible).flatMap((o) => {
      const c = catalogue.find((x) => x.catalogueId === o.catalogueId);
      return c
        ? [
            [
              recipient,
              c.catalogueId,
              o.id,
              c.title,
              c.year || '',
              c.medium || '',
              c.size,
              o.edition,
              o.retail,
            ],
          ]
        : [];
    }),
  ]);
}
export function objectPatchCSV(objects: InventoryObject[]) {
  return csvTable([
    [
      'Session object ID',
      'Catalogue ID',
      'Edition',
      'Status',
      'Location',
      'Condition',
      'Retail price',
      'Verified',
      'Notes',
    ],
    ...objects.map((o) => [
      o.id,
      o.catalogueId,
      o.edition,
      o.status,
      o.location,
      o.condition,
      o.retail,
      o.verified ? 'yes' : 'no',
      o.notes || '',
    ]),
  ]);
}
export function imagePatchCSV(catalogue: RegisterCandidate[], urls: Record<string, string>) {
  return csvTable([
    ['Catalogue ID', 'Website parent ID', 'Image ID', 'Image link', 'Evidence'],
    ...catalogue
      .filter((c) => c.imageId && urls[c.catalogueId])
      .map((c) => [
        c.catalogueId,
        c.parentId,
        c.imageId!,
        urls[c.catalogueId],
        'Matched or manually selected; review before master update',
      ]),
  ]);
}

export type Movement = {
  id: string;
  objectId: string;
  catalogueId: string;
  edition: string;
  kind: 'Sale' | 'Consignment' | 'Return';
  date: string;
  reference: string;
  amount: string;
};
export function recordMovement(
  o: InventoryObject,
  kind: Movement['kind'],
  date: string,
  reference: string,
  amount: string,
): Movement {
  if (
    !o.verified ||
    !designation(o.edition) ||
    !date ||
    !reference.trim() ||
    (kind === 'Sale' && !validMoney(amount))
  )
    throw Error('Verify object, date, reference and sale amount (e.g. SGD 100).');
  if (
    kind === 'Return'
      ? o.status !== 'consigned'
      : kind === 'Consignment'
        ? o.status !== 'available'
        : !['available', 'reserved', 'consigned'].includes(o.status)
  )
    throw Error('Check current availability for this event.');
  return {
    id: crypto.randomUUID(),
    objectId: o.id,
    catalogueId: o.catalogueId,
    edition: o.edition,
    kind,
    date,
    reference,
    amount: kind === 'Sale' ? amount : '',
  };
}
export function movementCSV(events: Movement[]) {
  return csvTable([
    ['Event ID', 'Object ID', 'Catalogue ID', 'Designation', 'Event', 'Date', 'Reference', 'Agreed amount'],
    ...events.map((e) => [e.id, e.objectId, e.catalogueId, e.edition, e.kind, e.date, e.reference, e.amount]),
  ]);
}
export async function fingerprint(file: File) {
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', await file.arrayBuffer())), (b) =>
    b.toString(16).padStart(2, '0'),
  ).join('');
}
export function readChanges(raw: string, digest: string, catalogue: RegisterCandidate[]) {
  const parsed = JSON.parse(raw);
  if (
    !digest ||
    !parsed ||
    parsed.version !== 1 ||
    parsed.source !== digest ||
    !Array.isArray(parsed.objects) ||
    parsed.objects.length > 5000 ||
    !Array.isArray(parsed.events) ||
    parsed.events.length > 10000
  )
    throw Error('Choose the same master revision as this change set.');
  const ids = new Set<string>();
  const text = (v: unknown) => {
    if (typeof v !== 'string' || v.length > 5000) throw Error('Invalid record.');
    return v;
  };
  const objects: InventoryObject[] = parsed.objects.map((o: InventoryObject) => {
    if (
      !catalogue.some((c) => c.catalogueId === o.catalogueId && c.physical !== false) ||
      !/^[a-zA-Z0-9_-]{1,128}$/.test(text(o.id)) ||
      (o.edition && !designation(text(o.edition))) ||
      (o.retail && !validMoney(text(o.retail))) ||
      ids.has(o.id) ||
      !['unverified', 'available', 'reserved', 'consigned', 'sold', 'nfs'].includes(o.status)
    )
      throw Error('Invalid inventory object.');
    ids.add(o.id);
    return {
      id: o.id,
      catalogueId: o.catalogueId,
      status: o.status,
      edition: text(o.edition),
      location: text(o.location),
      condition: text(o.condition),
      retail: text(o.retail),
      verified: false,
      notes: o.notes === undefined ? '' : text(o.notes),
    };
  });
  if (!canResume(objects)) throw Error('Invalid price or duplicate designation.');
  const events: Movement[] = parsed.events.map((m: Movement) => {
    if (
      !objects.some(
        (o) =>
          o.id === m.objectId &&
          o.catalogueId === m.catalogueId &&
          designation(o.edition) === designation(text(m.edition)) &&
          designation(o.edition),
      ) ||
      !['Sale', 'Consignment', 'Return'].includes(m.kind) ||
      !text(m.date) ||
      !text(m.reference).trim() ||
      (m.kind === 'Sale' ? !validMoney(text(m.amount)) : m.amount !== '') ||
      !text(m.id) ||
      ids.has(m.id)
    )
      throw Error('Invalid event.');
    ids.add(m.id);
    return {
      id: m.id,
      objectId: m.objectId,
      catalogueId: m.catalogueId,
      kind: m.kind,
      edition: text(m.edition),
      date: text(m.date),
      reference: text(m.reference),
      amount: text(m.amount),
    };
  });
  for (const object of objects) {
    const last = events.filter((m) => m.objectId === object.id).at(-1);
    if (last && object.status !== movementStatus(last.kind)) throw Error('Event and status disagree.');
  }
  // Archive entry and image choices made by hand (files saved before this was added have none).
  const mappings: ImageMapping[] = Array.isArray(parsed.mappings)
    ? parsed.mappings.slice(0, 5000).flatMap((m: ImageMapping) =>
        m && catalogue.some((c) => c.catalogueId === m.catalogueId) && typeof m.parentId === 'string' && typeof m.imageId === 'string'
          ? [{ catalogueId: m.catalogueId, parentId: text(m.parentId), imageId: text(m.imageId) }]
          : [],
      )
    : [];
  return { objects, events, mappings };
}

export type ImageMapping = { catalogueId: string; parentId: string; imageId: string };
export function movementStatus(kind: Movement['kind']): ObjectStatus {
  return kind === 'Sale' ? 'sold' : kind === 'Return' ? 'available' : 'consigned';
}

/**
 * Prices offered from the workbook's historical retail note, one per amount:
 * "SGD 380 / 600" → ["SGD 380", "SGD 600"]; "SGD 960; TWD 22,000" → ["SGD 960", "TWD 22000"].
 * A bare amount takes the currency written before it. The artist chooses which, if any, to use.
 */
export function suggestPrices(historical?: string): string[] {
  const out: string[] = [];
  let currency = '';
  for (const m of (historical || '').matchAll(/(?:\b([A-Z]{3})\s*)?(?<![\w.,])([0-9]{1,3}(?:,[0-9]{3})+|[0-9]+)(?:\.([0-9]+))?\b/g)) {
    if (m[1]) currency = m[1];
    const amount = m[2].replaceAll(',', '');
    // Counts such as "sets of 3/5" are not prices.
    if (!currency || (!m[1] && Number(amount) < 10)) continue;
    const value = currency + ' ' + amount + (m[3] ? '.' + m[3] : '');
    if (validMoney(value) && !out.includes(value)) out.push(value);
  }
  return out.slice(0, 6);
}

/** What still stops an object from appearing in Certificates, in plain words. */
export function certificateIssues(o: InventoryObject, all: InventoryObject[], hasImage: boolean): string[] {
  const issues: string[] = [];
  if (!designation(o.edition)) issues.push('needs edition (Unique, 1/3, AP 1)');
  if (o.status === 'unverified') issues.push('choose availability');
  if (o.retail && !validMoney(o.retail)) issues.push('price as SGD 2400');
  const clash = designation(o.edition) && all.some((x) => x !== o && x.catalogueId === o.catalogueId && designation(x.edition) === designation(o.edition));
  if (clash) issues.push('duplicate edition');
  if (!issues.length && !o.verified) issues.push('tick verified');
  if (!hasImage) issues.push('choose an image');
  return issues;
}

/**
 * Historical retail notes by catalogue ID, read separately from the catalogue import so they
 * stay in Inventory only (never in portfolio, application or certificate data).
 */
export function historicalNotes(rows: string[][]): Record<string, string> {
  const header = (rows[0] || []).map((h) => h.replace(/^\uFEFF/, '').trim().toLowerCase());
  const id = header.indexOf('catalogue id'),
    note = header.indexOf('historical retail (source)');
  if (id < 0 || note < 0) return {};
  return Object.fromEntries(
    rows.slice(1).flatMap((r) => (/^HSY-\d{3,}$/.test((r[id] || '').trim()) && (r[note] || '').trim() ? [[r[id].trim(), r[note].trim().slice(0, 300)]] : [])),
  );
}
