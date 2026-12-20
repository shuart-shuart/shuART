import { authorize, loadGoogle, DRIVE_READ } from './google';
export { callKey } from './applications';

// Tokens live only in an individual operation. Never persist signed URLs or API errors.
export async function connect() {
  await loadGoogle();
  return authorize();
}
/** Sign-in for Studio Inventory and Applications: also reads the workbook, tracker and images by their Drive links. */
export async function connectRead() {
  await loadGoogle();
  return authorize([DRIVE_READ]);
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
/** Header row of the tracker's old "Studio Applications" tab, which is now only read to bring older saves in. */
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
