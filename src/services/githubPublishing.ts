import { withCurrentSettings } from './aboutProfile';
import { annotationValidationError } from './annotations';
import { canonicalizeEntryIds } from './entryIdentity';
import legacyMediaUrls from '../data/legacyMediaUrls.json';
import { summarizePublication } from './publishSummary';
import { mergeArchive, type ConflictResolutions } from './archiveMerge';
import { preserveGalleryFraming } from './galleryFraming';
import { isPubliclyVisible } from './visibility';
import { heldForRelease, publicSelection, checkPublicReferences } from './publicationSelection';
import { canShrink, shrinkImageToLimit } from './imageShrink';
import type { Entry, SiteSettings, Tag } from '../types';

export interface ArchiveBundle { version: number; entries: Entry[]; tags: Tag[]; settings: SiteSettings; }
export const REPOSITORY = 'shuart-shuart/shuART';
export const CONTENT_PATH = 'src/data/archive.json';
export const DRAFT_BASE_KEY = 'shuart_github_draft_base_v3';
const API = `https://api.github.com/repos/${REPOSITORY}`;
let sessionToken = '';
let publishing = false;
export const isGitHubConnected = () => Boolean(sessionToken);
export function disconnectGitHub() { sessionToken = ''; }

export function githubFailureMessage(status: number, detail: string, path: string, method: string, remaining: string | null, reset: string | null) {
  const operation = method === 'GET' ? 'reading repository content' : path === '/git/blobs' ? 'uploading archive/media content' : path === '/git/trees' ? 'creating the content tree' : path === '/git/commits' ? 'creating the commit' : path === '/git/refs/heads/main' ? 'updating the main branch' : 'publishing content';
  const safeDetail = detail.replace(/(?:github_pat_|gh[pousr]_)[A-Za-z0-9_]+/g, '[redacted token]').slice(0, 300);
  const reason = safeDetail ? ` GitHub says: ${safeDetail}` : '';
  if (status === 403 || status === 429) {
    if (remaining === '0' || /rate limit|abuse detection/i.test(detail) || status === 429) {
      const resetAt = reset && Number.isFinite(Number(reset)) ? ` Try again after ${new Date(Number(reset) * 1000).toLocaleString()}.` : ' Wait before retrying.';
      return `GitHub rate limit blocked ${operation} (HTTP ${status}).${reason}${resetAt} Your draft is retained.`;
    }
    return `GitHub refused ${operation} (HTTP 403).${reason} Check that your fine-grained token selects shuart-shuart/shuART and Contents: Read and write, then reconnect. If those are correct, check main branch rules. Your draft is retained.`;
  }
  if (status === 409 || status === 422) return `GitHub changed during publishing or branch rules blocked the commit (HTTP ${status}, ${operation}).${reason} Your local draft is retained; check the repository before retrying.`;
  return `GitHub request failed (HTTP ${status}, ${operation}).${reason} Your local draft is retained.`;
}

async function request(path: string, method = 'GET', body?: unknown) {
  if (!sessionToken) throw new Error('Connect GitHub before publishing.');
  const response = await fetch(`${API}${path}`, {
    method,
    headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${sessionToken}`, 'X-GitHub-Api-Version': '2022-11-28', ...(body ? { 'Content-Type': 'application/json' } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  if (!response.ok) {
    if (response.status === 401) { disconnectGitHub(); throw new Error('GitHub token expired or was rejected. Reconnect to continue.'); }
    let detail = '';
    try { const failure = await response.json(); if (typeof failure.message === 'string') detail = failure.message; } catch { /* Preserve the status if GitHub returned no JSON. */ }
    throw new Error(githubFailureMessage(response.status, detail, path, method, response.headers.get('x-ratelimit-remaining'), response.headers.get('x-ratelimit-reset')));
  }
  return response.status === 204 ? null : response.json();
}

function decodeUtf8(base64: string) {
  return new TextDecoder().decode(Uint8Array.from(atob(base64.replace(/\s/g, '')), c => c.charCodeAt(0)));
}
export function validateArchive(value: unknown): asserts value is ArchiveBundle {
  const bundle = value as ArchiveBundle;
  if (!bundle || !Array.isArray(bundle.entries) || !Array.isArray(bundle.tags) || !bundle.settings || typeof bundle.settings !== 'object') throw new Error('Invalid archive: entries, tags and settings are required.');
  const glossary=bundle.settings.glossary;
  if(glossary!==undefined&&(!Array.isArray(glossary)||glossary.some(record=>!record||typeof record.id!=='string'||typeof record.destination!=='string'||!Array.isArray(record.aliases)||record.aliases.some(alias=>typeof alias!=='string')||record.suppressedPages!==undefined&&(!Array.isArray(record.suppressedPages)||record.suppressedPages.some(page=>typeof page!=='string')))))throw new Error('Invalid inline-link glossary settings.');
  const about = bundle.settings.about;
  if (about && (typeof about.biography !== 'string' || ['title','artistName','contactTitle','contactText','name','nameZh','born','tagline','cvUrl'].some(key => (about as any)[key] !== undefined && typeof (about as any)[key] !== 'string') || !Array.isArray(about.sections) || about.sections.some(section => !section || typeof section.id !== 'string' || typeof section.title !== 'string' || typeof section.text !== 'string' || !Array.isArray(section.items) || section.items.some(item => !item || typeof item.id !== 'string' || typeof item.title !== 'string' || typeof item.text !== 'string')))) throw new Error('Invalid About page settings.');
  if (about?.shortBiography !== undefined && typeof about.shortBiography !== 'string') throw new Error('Invalid short About biography.');
  if (about?.introImage && (typeof about.introImage.url !== 'string' || (about.introImage.alt !== undefined && typeof about.introImage.alt !== 'string'))) throw new Error('Invalid About image.');
  const crop = about?.introImage?.crop;
  if (crop && (!Number.isFinite(crop.ratio) || crop.ratio < 0.1 || crop.ratio > 10 || !Number.isFinite(crop.zoom) || crop.zoom < 1 || crop.zoom > 3 || !Number.isFinite(crop.x) || crop.x < 0 || crop.x > 100 || !Number.isFinite(crop.y) || crop.y < 0 || crop.y > 100)) throw new Error('Invalid About image crop.');
  if (about?.highlights && (!Array.isArray(about.highlights) || about.highlights.some(item => !item || typeof item.id !== 'string' || typeof item.title !== 'string' || typeof item.text !== 'string'))) throw new Error('Invalid About summary columns.');
  const footer = bundle.settings.footer;
  if (footer && (!Array.isArray(footer.links) || footer.links.some(link => !link || typeof link.id !== 'string' || typeof link.label !== 'string' || typeof link.url !== 'string'))) throw new Error('Invalid footer settings.');
  const ids = new Set<string>();
  const slugs = new Set<string>();
  for (const entry of bundle.entries) {
    if (!entry || typeof entry.id !== 'string' || !entry.id || typeof entry.slug !== 'string' || !entry.slug || typeof entry.title !== 'string' || typeof entry.shortDescription !== 'string' || (entry.fullText !== undefined && typeof entry.fullText !== 'string') || !Array.isArray(entry.tagIds) || !Array.isArray(entry.subjects) || !Array.isArray(entry.relatedEntryIds) || !['published', 'draft'].includes(entry.status) || !['work','project','publication','note'].includes(entry.type) || ids.has(entry.id) || slugs.has(entry.slug)) throw new Error('Invalid archive entry or duplicate entry ID/slug.');
    if (entry.annotations !== undefined) { const error = annotationValidationError(entry.annotations); if (error) throw new Error(error); }
    ids.add(entry.id); slugs.add(entry.slug);
  }
  if (bundle.tags.some(tag => !tag || typeof tag.id !== 'string' || typeof tag.label !== 'string') || new Set(bundle.tags.map(tag => tag.id)).size !== bundle.tags.length) throw new Error('Invalid or duplicate archive tags.');
}

export async function readRepositoryArchive(ref = 'main'): Promise<{ bundle: ArchiveBundle; sha: string }> {
  const file = await request(`/contents/${CONTENT_PATH}?ref=${encodeURIComponent(ref)}`);
  if (!file.content || file.encoding !== 'base64') throw new Error('The archive file could not be read.');
  const bundle = JSON.parse(decodeUtf8(file.content));
  validateArchive(bundle);
  return { bundle: withCurrentSettings(canonicalizeEntryIds(bundle)), sha: file.sha };
}
export async function connectGitHub(token: string) {
  disconnectGitHub();
  if (!token.trim().startsWith('github_pat_')) throw new Error('Use a fine-grained GitHub personal access token restricted to this repository.');
  sessionToken = token.trim();
  try {
    const repo = await request('');
    if (!repo.permissions?.push) throw new Error('This GitHub account cannot write to shuART.');
    return await readRepositoryArchive();
  } catch (error) { disconnectGitHub(); throw error; }
}

const MEDIA_TYPES: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'image/avif': 'avif', 'application/pdf': 'pdf' };
export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;
export async function stageMediaFile(file: File): Promise<string> {
  let type = file.type || (file.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : '');
  if (!MEDIA_TYPES[type]) throw new Error('Upload a JPEG, PNG, WebP, GIF, AVIF or PDF. Link videos externally.');
  if (file.size > MAX_UPLOAD_BYTES && canShrink(file) && typeof document !== 'undefined') {
    // Large photos are resized in the browser rather than rejected.
    file = await shrinkImageToLimit(file, MAX_UPLOAD_BYTES);
    type = file.type;
  }
  if (file.size > MAX_UPLOAD_BYTES) throw new Error(type === 'image/gif'
    ? 'Animated GIFs must be 2 MB or less (shrinking would lose the animation). Please reduce it, or link it as a video.'
    : 'Please reduce this file to 2 MB or less before uploading.');
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).replace(/^data:;base64,/, `data:${type};base64,`));
    reader.onerror = () => reject(new Error('Could not read this file.'));
    reader.readAsDataURL(file);
  });
}

export async function prepareArchiveMedia(bundle: ArchiveBundle, current?: ArchiveBundle): Promise<{ bundle: ArchiveBundle; media: {path: string; base64: string}[] }> {
  validateArchive(bundle);
  bundle = preserveGalleryFraming(canonicalizeEntryIds(bundle), current);
  // A remote archive already containing private records needs human review.
  // Never mistake a future record for a safe fallback or silently drop it.
  if (current?.entries.some(entry => !isPubliclyVisible(entry))) {
    throw Error('The repository contains an unreleased entry. Review the remote archive before publishing. Nothing was uploaded.');
  }
  const publicBundle = publicSelection(bundle, current);
  validateArchive(publicBundle);
  checkPublicReferences(bundle, publicBundle);
  const media = new Map<string, {path: string; base64: string}>();
  async function visit(value: any): Promise<any> {
    if (typeof value === 'string' && Object.prototype.hasOwnProperty.call(legacyMediaUrls, value)) return (legacyMediaUrls as Record<string,string>)[value];
    if (typeof value === 'string' && value.startsWith('data:')) {
      const match = value.match(/^data:([^;,]+);base64,([A-Za-z0-9+/=\s]+)$/);
      if (!match || !MEDIA_TYPES[match[1]]) throw new Error('Unsupported embedded media. Upload images or PDFs and link videos externally.');
      const base64 = match[2].replace(/\s/g, '');
      let bytes: Uint8Array;
      try { bytes = Uint8Array.from(atob(base64), c => c.charCodeAt(0)); } catch { throw new Error('An embedded media file is corrupted.'); }
      if (bytes.length > MAX_UPLOAD_BYTES) throw new Error('An embedded file exceeds the 2 MB upload limit.');
      const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes as Uint8Array<ArrayBuffer>))).map(b => b.toString(16).padStart(2, '0')).join('');
      const path = `public/media/${hash}.${MEDIA_TYPES[match[1]]}`;
      if (!media.has(path)) media.set(path, {path, base64});
      return `https://raw.githubusercontent.com/${REPOSITORY}/main/${path}`;
    }
    if (Array.isArray(value)) return Promise.all(value.map(visit));
    if (value && typeof value === 'object') {
      const result: Record<string, any> = {};
      for (const [key, child] of Object.entries(value)) result[key] = await visit(child);
      return result;
    }
    return value;
  }
  return { bundle: await visit(publicBundle), media: [...media.values()] };
}

/** Reads an earlier version of the archive by its blob SHA (the draft's baseline). */
export async function readArchiveBlob(sha: string): Promise<ArchiveBundle> {
  const blob = await request(`/git/blobs/${encodeURIComponent(sha)}`);
  if (blob.encoding !== 'base64' || !blob.content) throw new Error('The original draft baseline could not be read. Export your draft backup before reloading repository content.');
  const bundle = JSON.parse(decodeUtf8(blob.content));
  validateArchive(bundle);
  return withCurrentSettings(bundle);
}

export async function publishArchive(bundle: ArchiveBundle, expectedContentSha: string, onProgress: (message: string) => void = () => {}, confirmChanges?: (changes: string[]) => boolean, resolutions: ConflictResolutions = {}) {
  if (publishing) throw new Error('A publish is already running.');
  if (!expectedContentSha) throw new Error('Missing draft baseline. Reload the repository content before publishing.');
  publishing = true;
  try {
    onProgress('Checking repository content…');
    const head = await request('/git/ref/heads/main');
    const parentSha = head.object.sha;
    const current = await readRepositoryArchive(parentSha);
    let draft = preserveGalleryFraming(canonicalizeEntryIds(bundle), current.bundle);
    if (current.sha !== expectedContentSha) {
      const base = preserveGalleryFraming(await readArchiveBlob(expectedContentSha), current.bundle);
      draft = mergeArchive(base, draft, current.bundle, resolutions);
    }
    onProgress('Preparing content and media…');
    const prepared = await prepareArchiveMedia(draft, current.bundle);
    const publishedEntries = new Map(prepared.bundle.entries.map(entry => [entry.id, entry]));
    const localBundle: ArchiveBundle = { ...draft, entries: draft.entries.map(entry => {
      if (entry.status === 'draft' || heldForRelease(entry)) return entry;
      const published = publishedEntries.get(entry.id);
      return published ? { ...published, ...(entry.notesForArtist !== undefined ? { notesForArtist: entry.notesForArtist } : {}) } : entry;
    }) };
    const content = JSON.stringify(prepared.bundle, null, 2) + '\n';
    if (new TextEncoder().encode(content).length > 900 * 1024) throw new Error('Archive text exceeds the 900 KB editor limit. Split the archive before publishing.');
    if (!prepared.media.length && JSON.stringify(current.bundle) === JSON.stringify(prepared.bundle)) return { bundle: localBundle, contentSha: current.sha, commitSha: parentSha, changed: false, publicBundle: prepared.bundle };
    if (confirmChanges && !confirmChanges(summarizePublication(current.bundle, prepared.bundle))) {
      throw new Error('Publishing cancelled. Your draft is still saved.');
    }
    const parent = await request(`/git/commits/${parentSha}`);
    const elements: {path: string; mode: string; type: string; sha: string}[] = [];
    for (const [index, file] of prepared.media.entries()) {
      onProgress(`Uploading media ${index + 1} of ${prepared.media.length}… Keep this tab open.`);
      const blob = await request('/git/blobs', 'POST', { content: file.base64, encoding: 'base64' });
      elements.push({path:file.path,mode:'100644',type:'blob',sha:blob.sha});
    }
    onProgress('Committing archive content to GitHub…');
    const archiveBlob = await request('/git/blobs', 'POST', { content, encoding: 'utf-8' });
    elements.push({path:CONTENT_PATH,mode:'100644',type:'blob',sha:archiveBlob.sha});
    const tree = await request('/git/trees', 'POST', {base_tree:parent.tree.sha,tree:elements});
    const commit = await request('/git/commits', 'POST', {message:'Publish archive content from website editor',tree:tree.sha,parents:[parentSha]});
    await request('/git/refs/heads/main','PATCH',{sha:commit.sha,force:false});
    return { bundle:localBundle, contentSha:archiveBlob.sha, commitSha:commit.sha, changed:true, publicBundle: prepared.bundle };
  } finally { publishing = false; }
}

