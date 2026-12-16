import { CLIENT } from './google';
import { connect } from './drive';

const mime = {
  inventory: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  tracker: 'application/vnd.google-apps.spreadsheet',
  photo: 'image/jpeg,image/png,image/webp',
};
type Result = { action: string; docs?: { id: string; mimeType: string }[] };
type Builder = {
  setDeveloperKey(key: string): Builder;
  setAppId(id: string): Builder;
  setOAuthToken(token: string): Builder;
  setCallback(cb: (r: Result) => void): Builder;
  addView(view: unknown): Builder;
  build(): { setVisible(visible: boolean): void; dispose(): void };
};
type Picker = {
  PickerBuilder: new () => Builder;
  DocsView: new () => { setMimeTypes(types: string): unknown };
};
type Host = {
  google?: { picker?: Picker };
  gapi?: { load: (name: string, opts: { callback: () => void; onerror: () => void }) => void };
};
const host = globalThis as unknown as Host;
async function loadPicker() {
  if (host.google?.picker) return host.google.picker;
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => reject(Error('Picker timed out')), 20000);
    const done = () => {
      clearTimeout(timer);
      resolve();
    };
    const fail = () => {
      clearTimeout(timer);
      reject(Error('Picker unavailable'));
    };
    const init = () => (host.gapi ? host.gapi.load('picker', { callback: done, onerror: fail }) : fail());
    if (host.gapi) return init();
    const script = document.createElement('script');
    script.src = 'https://apis.google.com/js/api.js';
    script.onload = init;
    script.onerror = fail;
    document.head.append(script);
  });
  if (!host.google?.picker) throw Error('Picker unavailable');
  return host.google.picker;
}
export async function selectFile(kind: keyof typeof mime, key: string) {
  if (!key.trim()) throw Error('Configure Google Picker in this session first.');
  const [token, picker] = await Promise.all([connect(), loadPicker()]);
  const view = new picker.DocsView();
  view.setMimeTypes(mime[kind]);
  return new Promise<{ id: string; token: string } | null>((resolve, reject) => {
    const dialog = new picker.PickerBuilder()
      .setAppId(CLIENT.split('-')[0])
      .setDeveloperKey(key.trim())
      .setOAuthToken(token)
      .addView(view)
      .setCallback((result) => {
        if (result.action === 'loaded') return;
        dialog.dispose();
        if (result.action === 'cancel') return resolve(null);
        const doc = result.docs?.[0];
        if (
          result.action !== 'picked' ||
          !doc ||
          !/^[-\w]+$/.test(doc.id) ||
          !mime[kind].split(',').includes(doc.mimeType)
        )
          return reject(Error('Invalid selection'));
        resolve({ id: doc.id, token });
      })
      .build();
    dialog.setVisible(true);
  });
}
