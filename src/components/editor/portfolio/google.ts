export const CLIENT = '347360406155-jutojjv0nqhrgdghppuc9goc8a0q517c.apps.googleusercontent.com';
export type TokenResponse = { access_token?: string; error?: string };
export type GoogleOAuth = {
  initTokenClient: (options: {
    client_id: string;
    scope: string;
    callback: (r: TokenResponse) => void;
    error_callback: () => void;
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
        reject(new Error('Google sign-in could not load.'));
      };
      document.head.append(s);
    });
  return googleLoad;
}
export function authorize(): Promise<string> {
  return new Promise((resolve, reject) => {
    const g = oauth();
    if (!g) return reject(new Error('Google sign-in is still loading. Try again.'));
    const timer = setTimeout(() => reject(new Error('Sign-in timed out. Allow popups and retry.')), 120000);
    g.initTokenClient({
      client_id: CLIENT,
      scope: 'https://www.googleapis.com/auth/drive.file',
      callback: (r) => {
        clearTimeout(timer);
        return r.access_token
          ? resolve(r.access_token)
          : reject(new Error('Sign-in cancelled or denied. Retry and allow file access.'));
      },
      error_callback: () => {
        clearTimeout(timer);
        reject(new Error('Google sign-in was cancelled or blocked.'));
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

  checkResponse(r);
  return r.json() as Promise<T>;
}
export function checkResponse(r: Response) {
  if ([401, 403].includes(r.status))
    throw Error('Access expired or denied. Sign in again with the same account and allow access.');
  if (!r.ok) throw Error('Google request failed (' + r.status + '). Check the selected images and retry.');
}
export async function pdfBlob(r: Response) {
  checkResponse(r);
  const blob = await r.blob();
  if (
    blob.type.split(';')[0] !== 'application/pdf' ||
    (await blob.slice(0, 5).text()) !== '%PDF-' ||
    !(await blob.slice(-1024).text()).trimEnd().endsWith('%%EOF')
  )
    throw Error('Invalid or incomplete PDF. Retry export.');
  return blob;
}
