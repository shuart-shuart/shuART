const scope = 'https://www.googleapis.com/auth/drive.file';
/** Read-only access to the owner's Drive, asked for only by Studio Inventory. */
export const DRIVE_READ = 'https://www.googleapis.com/auth/drive.readonly';
/** Read and write the owner's spreadsheets, asked for only by Studio Applications. */
export const SHEETS = 'https://www.googleapis.com/auth/spreadsheets';
// Only fixed messages and numeric HTTP status can cross into the UI.
// Never interpolate API error bodies, request URLs, user data or thrown messages.
const messages = {
  LOAD: 'Google sign-in could not load. Check your connection and browser restrictions, then retry loading.',
  AUTH: 'Sign-in failed. Retry with the account that owns the presentation.',
  BLOCKED: 'Google popup blocked. Allow popups for this site and try again.',
  CLOSED: 'Sign-in cancelled. Retry and finish the Google prompt.',
  DENIED: 'Google authorisation denied. Retry and allow access to files created by this app.',
  TIMEOUT: 'Sign-in timed out. Check the popup and try again.',
  EXPIRED: 'Access expired. Sign in again with the same account.',
  ACCESS:
    'File access denied. Check the account and allow app file access. If this continues, check API permissions.',
  CREATE: 'Slide creation could not be verified. Check Drive before retrying to avoid a duplicate.',
  DRAFT: 'Presentation incomplete. Inspect the draft in Drive. Retry with unchanged settings to verify it.',
  CHANGED: 'Draft changed in Drive. Inspect it and start a new presentation.',
  SIZE: 'Missing slide dimensions. Inspect the draft and start a new presentation.',
  IMAGE:
    'Google could not retrieve an image. Check that selected images open without sign-in. Replace or deselect unavailable images before generating again.',
  PDF: 'PDF export failed. Open the presentation, check access and retry Download PDF.',
  PDF_INVALID: 'Invalid or incomplete PDF. Retry Download PDF. If it persists, export directly from Slides.',
  PDF_SIZE: 'PDF exceeds the Drive export limit. Reduce the selection or download from Slides.',
  LIMIT: 'Google request limit reached. Wait a few minutes before retrying.',
};
type Code = keyof typeof messages;
class Diagnostic extends Error {
  constructor(code: Code, status?: number) {
    super('[PB-' + code + (status ? ' HTTP ' + status : '') + '] ' + messages[code]);
  }
}
export function diagnostic(error: unknown, fallback: Code) {
  return (error instanceof Diagnostic ? error : new Diagnostic(fallback)).message;
}
export function draftFailure(code: 'CREATE' | 'SIZE' | 'CHANGED' | 'DRAFT') {
  return new Diagnostic(code);
}
export const CLIENT = '347360406155-jutojjv0nqhrgdghppuc9goc8a0q517c.apps.googleusercontent.com';
export type TokenResponse = { access_token?: string; scope?: string; error?: string };
export type GoogleOAuth = {
  initTokenClient: (options: {
    client_id: string;
    scope: string;
    callback: (r: TokenResponse) => void;
    error_callback: (event?: { type?: string }) => void;
  }) => { requestAccessToken: (options: { prompt: string }) => void };
};
export function oauth(): GoogleOAuth | undefined {
  return (window as unknown as { google?: { accounts?: { oauth2?: GoogleOAuth } } }).google?.accounts?.oauth2;
}
let googleLoad: Promise<void> | undefined;
export function loadGoogle() {
  if (oauth()) return Promise.resolve();
  if (!googleLoad)
    googleLoad = new Promise<void>((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client';
      const timeout = setTimeout(() => s.onerror?.(new Event('error')), 15000);
      s.onload = () => {
        clearTimeout(timeout);
        if (oauth()) resolve();
        else s.onerror?.(new Event('error'));
      };
      s.onerror = () => {
        clearTimeout(timeout);
        s.onload = null;
        s.remove();
        googleLoad = undefined;
        reject(new Diagnostic('LOAD'));
      };
      document.head.append(s);
    });
  return googleLoad;
}
export function authorize(extra: string[] = []): Promise<string> {
  const scopes = [scope, ...extra];
  return new Promise((resolve, reject) => {
    const g = oauth();
    if (!g) return reject(new Diagnostic('LOAD'));
    const timer = setTimeout(() => reject(new Diagnostic('TIMEOUT')), 120000);
    g.initTokenClient({
      client_id: CLIENT,
      scope: scopes.join(' '),
      callback: (r) => {
        clearTimeout(timer);
        if (r.scope !== undefined && !scopes.every((s) => r.scope!.split(/\s+/).includes(s)))
          return reject(new Diagnostic('ACCESS'));
        return r.access_token
          ? resolve(r.access_token)
          : reject(new Diagnostic(r.error === 'access_denied' ? 'DENIED' : 'AUTH'));
      },
      error_callback: (event) => {
        clearTimeout(timer);
        reject(
          new Diagnostic(
            event?.type === 'popup_failed_to_open'
              ? 'BLOCKED'
              : event?.type === 'popup_closed'
                ? 'CLOSED'
                : 'AUTH',
          ),
        );
      },
    }).requestAccessToken({ prompt: '' });
  });
}
export async function api<T>(url: string, token: string, body?: unknown): Promise<T> {
  const r = await fetch(url, {
    signal: AbortSignal.timeout(60000),
    method: body === undefined ? 'GET' : 'POST',
    headers: {
      Authorization: 'Bearer ' + token,
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });

  const batch = url.endsWith(':batchUpdate');
  await checkResponse(r, batch || body === undefined ? 'DRAFT' : 'CREATE', batch);
  return r.json() as Promise<T>;
}
async function checkResponse(r: Response, stage: 'DRAFT' | 'CREATE' | 'PDF', batch = false) {
  if (r.ok) return;
  const status = r.status;
  if (status === 401) throw new Diagnostic('EXPIRED', status);
  if (status === 429) throw new Diagnostic('LIMIT', status);
  if (batch || stage === 'PDF') {
    const detail = await r.json().catch(() => null);
    const error = detail?.error;
    if (stage === 'PDF' && error?.errors?.[0]?.reason === 'exportSizeLimitExceeded')
      throw new Diagnostic('PDF_SIZE', status);
    if (
      batch &&
      typeof error?.message === 'string' &&
      /createImage|fetching the image|image (?:url|could not be retrieved|not found)/i.test(error.message)
    )
      throw new Diagnostic('IMAGE', status);
  }
  throw new Diagnostic(status === 403 ? 'ACCESS' : stage, status);
}
export async function pdfBlob(r: Response) {
  await checkResponse(r, 'PDF');
  const blob = await r.blob();
  if (
    blob.type.split(';')[0] !== 'application/pdf' ||
    (await blob.slice(0, 5).text()) !== '%PDF-' ||
    !(await blob.slice(-1024).text()).trimEnd().endsWith('%%EOF')
  )
    throw new Diagnostic('PDF_INVALID');
  return blob;
}
