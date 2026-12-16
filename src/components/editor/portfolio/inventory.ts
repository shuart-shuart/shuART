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
  };
}
export function eligible(o: InventoryObject) {
  return (
    o.verified &&
    !!o.edition.trim() &&
    !!o.retail.trim() &&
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
  if (!o.verified || !o.edition.trim() || !date || !reference.trim() || (kind === 'Sale' && !amount.trim()))
    throw Error('Verify object, date, reference and sale amount.');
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
    parsed.version !== 1 ||
    parsed.source !== digest ||
    !Array.isArray(parsed.objects) ||
    !Array.isArray(parsed.events)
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
      !text(o.id) ||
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
    };
  });
  const events: Movement[] = parsed.events.map((m: Movement) => {
    if (
      !objects.some((o) => o.id === m.objectId && o.catalogueId === m.catalogueId) ||
      !['Sale', 'Consignment', 'Return'].includes(m.kind) ||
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
  return { objects, events };
}
