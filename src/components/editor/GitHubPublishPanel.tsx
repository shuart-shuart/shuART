import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { Entry, SiteSettings, Tag } from '../../types';
import { ArchiveBundle, DRAFT_BASE_KEY, REPOSITORY, publishArchive, readRepositoryArchive, validateArchive } from '../../services/githubPublishing';
import { MergeConflictError, type ConflictChoice, type ConflictResolutions, type MergeConflict } from '../../services/archiveMerge';
import { exportArchiveAsJSON, getDraftArchive, replaceGitHubDraft, getLegacyBrowserArchive, saveDraftArchive, PUBLISHED_ARCHIVE } from '../../services/storage';
import { restoreMissingDrafts } from '../../services/restoreDrafts';
import { canonicalizeEntryIds } from '../../services/entryIdentity';
import { heldForRelease, publicSelection } from '../../services/publicationSelection';
import { summarizePublication } from '../../services/publishSummary';

interface Props {
  unsavedSettings: boolean; entries: Entry[]; tags: Tag[]; settings: SiteSettings; onPublished: (bundle: ArchiveBundle) => void;
  /** Increment to start a publish from elsewhere (the entry editor's Save & publish). */
  publishRequest?: number;
}

const FIELD_NAMES: Record<string, string> = {
  title: 'Title', titleZh: 'Chinese title', shortDescription: 'Short description', blocks: 'Content', status: 'Status',
  publishAt: 'Publish time', date: 'Date', medium: 'Medium', dimensions: 'Dimensions', tagIds: 'Subjects', subjects: 'Subjects',
  relatedEntryIds: 'Connections', associatedProjectIds: 'Associated projects', credits: 'Credits', presentationHistory: 'Presentation history',
  annotations: 'Annotations', label: 'Name', description: 'Description', about: 'About page', footer: 'Footer', glossary: 'Inline links',
};
/** "entries[How We Learn(t)].shortDescription" -> "How We Learn(t) — Short description" */
export function conflictTitle(conflict: MergeConflict): string {
  const match = conflict.label.match(/^(entries|tags)\[(.*)\](?:\.(.*))?$/);
  if (!match) return conflict.label.split('.').map(part => FIELD_NAMES[part] || part).join(' › ');
  const [, kind, name, path] = match;
  const field = path ? path.split('.').map(part => FIELD_NAMES[part] || part).join(' › ') : kind === 'entries' ? 'Whole entry' : 'Whole subject';
  return `${kind === 'tags' ? 'Subject: ' : ''}${name} — ${field}`;
}
/** Short readable preview of a conflicting value. */
export function conflictPreview(value: unknown): string {
  if (value === undefined) return '(deleted)';
  if (typeof value === 'string') return value.trim() ? (value.length > 280 ? value.slice(0, 280) + '…' : value) : '(empty)';
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  const strings: string[] = [];
  const walk = (v: unknown) => { if (strings.join(' ').length > 280) return; if (typeof v === 'string' && v.trim() && !/^(https?:|data:|block-|[0-9a-f-]{20,})/.test(v)) strings.push(v.trim()); else if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === 'object') Object.values(v).forEach(walk); };
  walk(value);
  const text = strings.join(' · ');
  return text ? (text.length > 280 ? text.slice(0, 280) + '…' : text) : Array.isArray(value) ? `(${value.length} items)` : '(changed settings)';
}

export const GitHubPublishPanel: React.FC<Props> = ({entries, tags, settings, onPublished, unsavedSettings, publishRequest = 0}) => {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [commit, setCommit] = useState('');
  const [published, setPublished] = useState(PUBLISHED_ARCHIVE);
  const [deploymentPending, setDeploymentPending] = useState(false);
  const [conflicts, setConflicts] = useState<MergeConflict[] | null>(null);
  const [choices, setChoices] = useState<ConflictResolutions>({});
  const [pendingBackup, setPendingBackup] = useState<ArchiveBundle | null>(null);
  const restoreInput = useRef<HTMLInputElement>(null);
  const legacyDraft = useMemo(() => { try { return getLegacyBrowserArchive(); } catch { return null; } }, []);
  const changed = useMemo(
    () => summarizePublication(published, publicSelection({ version: 3, entries, tags, settings }, published)).length > 0,
    [published, entries, tags, settings],
  );
  const draftStatus = unsavedSettings ? 'Unsaved Site edits'
    : changed ? 'Draft saved · public changes pending'
      : deploymentPending ? 'Committed to GitHub · check deployment'
        : 'No pending public changes in this draft';

  async function publish(resolutions: ConflictResolutions = {}) {
    setBusy(true); setMessage('Publishing content and media…'); setCommit('');
    try {
      const result = await publishArchive({version:3,entries,tags,settings}, localStorage.getItem(DRAFT_BASE_KEY) || '', setMessage, changes => {
        const summary = changes.length ? changes.join('\n') : 'Archive formatting or metadata updated.';
        return window.confirm(`Review public changes\n\n${summary}\n\nPublish these changes to GitHub?`);
      }, resolutions);
      setConflicts(null); setChoices({});
      setCommit(result.commitSha);
      setPublished(result.publicBundle);
      if (result.changed) setDeploymentPending(true);
      onPublished(result.bundle);
      try { await replaceGitHubDraft(result.bundle, result.contentSha); }
      catch { setMessage('Committed to GitHub, but the browser draft could not be updated. Download a backup and reload from GitHub before editing further.'); return; }
      setMessage(result.changed ? 'Committed to GitHub. The public site updates after its deployment finishes.' : 'No content changes to publish.');
    } catch (error) {
      if (error instanceof MergeConflictError) {
        setConflicts(error.conflicts);
        setChoices(current => Object.fromEntries(error.conflicts.map(c => [c.key, current[c.key] || resolutions[c.key] || 'mine'])));
        setMessage(`Both your draft and GitHub changed ${error.conflicts.length === 1 ? 'the same item' : `${error.conflicts.length} of the same items`}. Choose which version to keep below. Nothing has been published yet.`);
      } else setMessage(error instanceof Error ? error.message : 'Publishing failed. Your draft is retained.');
    } finally { setBusy(false); }
  }

  async function replaceDraft(bundle: ArchiveBundle, note: string) {
    await saveDraftArchive(bundle); onPublished(bundle); setMessage(note);
  }
  function readBackup(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]; event.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const list = Array.isArray(parsed) ? parsed : parsed.entries;
        if (!Array.isArray(list)) throw new Error('This file has no list of entries.');
        const bundle = canonicalizeEntryIds({ version: 3, entries: list, tags: parsed.tags ?? tags, settings: parsed.settings ?? settings });
        validateArchive(bundle);
        setPendingBackup(bundle); setMessage('');
      } catch (error) { setMessage('Could not read this backup: ' + (error instanceof Error ? error.message : String(error))); }
    };
    reader.onerror = () => setMessage('Could not read this backup file. Please select it again.');
    reader.readAsText(file);
  }
  async function restore(mode: 'missing' | 'replace') {
    const backup = pendingBackup; if (!backup) return;
    setPendingBackup(null);
    try {
      if (mode === 'replace') {
        await replaceDraft(backup, `Your draft now matches the backup (${backup.entries.length} entries). Nothing was published. Changes on GitHub since then are merged when you publish, and any clash will ask you to choose.`);
      } else {
        const restored = restoreMissingDrafts({ version: 3, entries, tags, settings }, backup);
        if (restored.restoredCount) await replaceDraft(restored.bundle, `Added ${restored.restoredCount} missing draft${restored.restoredCount === 1 ? '' : 's'}. Everything else was kept. Nothing was published.`);
        else setMessage('No missing drafts in this backup. Your draft was kept as it is.');
      }
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Could not restore this backup.'); }
  }
  async function reload() {
    if (!window.confirm('Discard this browser’s draft and load the current content from GitHub?\n\nUnpublished edits and drafts in this browser will be lost. Download a backup first if you want to keep them.')) return;
    setBusy(true); setMessage('Loading repository content…');
    try { const snapshot = await readRepositoryArchive(); await replaceGitHubDraft(snapshot.bundle,snapshot.sha); onPublished(snapshot.bundle); setPublished(snapshot.bundle); setDeploymentPending(false); setConflicts(null); setMessage('Loaded the current content from GitHub.'); }
    catch (error) { setMessage(error instanceof Error ? error.message : 'Could not reload repository content.'); }
    finally { setBusy(false); }
  }
  async function recoverLegacy() {
    if (!legacyDraft) return;
    try {
      validateArchive(legacyDraft);
      if (!window.confirm('Replace your current draft with the browser draft saved by the previous (pre-October) editor? Download a backup first if you want to keep the current one.')) return;
      await replaceDraft(legacyDraft, 'Previous browser draft recovered. Review it, then Publish to GitHub.');
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Could not recover the previous browser draft.'); }
  }
  // Save & publish from the entry editor: runs once the saved draft has reached these props.
  const handledRequest = useRef(publishRequest);
  useEffect(() => {
    if (publishRequest === handledRequest.current) return;
    handledRequest.current = publishRequest;
    if (!busy) publish();
  });
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!menuOpen) return;
    const close = (event: PointerEvent) => { if (!menuRef.current?.contains(event.target as Node)) setMenuOpen(false); };
    const esc = (event: KeyboardEvent) => { if (event.key === 'Escape') setMenuOpen(false); };
    document.addEventListener('pointerdown', close); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', esc); };
  }, [menuOpen]);
  const statusTone = unsavedSettings ? 'bg-amber-500' : changed ? 'bg-sky-600' : deploymentPending ? 'bg-emerald-500 animate-pulse' : 'bg-emerald-600';
  const setAll = (choice: ConflictChoice) => setChoices(Object.fromEntries((conflicts || []).map(c => [c.key, choice])));

  return (
    <section className="my-5 space-y-3">
      {busy && <div role="dialog" aria-modal="true" aria-label="GitHub publishing in progress" className="fixed inset-0 z-[100] bg-white/95 flex items-center justify-center"><p className="font-editorial text-xl">{message}</p></div>}
      <div className="sticky top-0 z-30 -mx-2 px-2 py-2 bg-white/95 backdrop-blur border-y border-black/15 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="min-w-0 flex items-center gap-2 text-xs">
          <span className={`inline-block w-2 h-2 rounded-full shrink-0 ${statusTone}`} aria-hidden="true" />
          <span role="status" className="font-medium">{draftStatus}</span>
          {commit && <a href={`https://github.com/${REPOSITORY}/commit/${commit}`} target="_blank" rel="noopener noreferrer" className="text-black/60 underline decoration-dotted">commit</a>}
        </div>
        <div className="flex items-center gap-2">
          <div ref={menuRef} className="relative">
            <button type="button" aria-haspopup="true" aria-expanded={menuOpen} onClick={() => setMenuOpen(open => !open)} className="px-3 py-2 text-xs border border-black/20 hover:border-black">Backups & options ▾</button>
            {menuOpen && <div role="menu" className="absolute left-0 sm:left-auto sm:right-0 mt-1 w-80 max-w-[calc(100vw-2rem)] bg-white border border-black/20 shadow-lg z-40 p-3 space-y-2 text-xs">
              <button role="menuitem" disabled={busy} onClick={() => { setMenuOpen(false); const draft = getDraftArchive(); exportArchiveAsJSON(draft.entries, draft.settings); }} className="block w-full text-left py-1 hover:underline">Download backup</button>
              <button role="menuitem" disabled={busy || unsavedSettings} onClick={() => { setMenuOpen(false); restoreInput.current?.click(); }} className="block w-full text-left py-1 hover:underline">Restore from backup…</button>
              <button role="menuitem" disabled={busy || unsavedSettings} onClick={() => { setMenuOpen(false); reload(); }} className="block w-full text-left py-1 hover:underline">Discard draft and reload from GitHub</button>
              {legacyDraft && <button role="menuitem" disabled={busy || unsavedSettings} onClick={() => { setMenuOpen(false); recoverLegacy(); }} className="block w-full text-left py-1 hover:underline">Recover previous editor’s browser draft</button>}
              <a role="menuitem" href={`https://github.com/${REPOSITORY}/actions`} target="_blank" rel="noopener noreferrer" className="block py-1 hover:underline">Deployment status ↗</a>
              <p className="pt-2 border-t border-black/10 text-black/60 leading-relaxed">Only Published entries go to GitHub. Scheduled changes, drafts and review notes stay in this browser and your backups. The repository is public. Images and PDFs: 2 MB each; link videos externally.</p>
            </div>}
          </div>
          <button onClick={() => publish()} disabled={busy || unsavedSettings} className="px-4 py-2 bg-black text-white text-xs disabled:opacity-50">{busy ? 'Working…' : 'Publish to GitHub'}</button>
        </div>
      </div>
      {entries.some(heldForRelease) && <p role="status" className="text-sm text-amber-800">
        Scheduled changes stay in this browser, even after the reminder date. Existing public versions remain live.
        Download a private backup. When ready, edit the entry, select Published, save and publish to GitHub.
      </p>}
      <input ref={restoreInput} type="file" accept=".json,application/json" onChange={readBackup} className="hidden" aria-label="Choose a backup file to restore" />
      {message && <p role="status" className="text-sm">{message}</p>}

      {conflicts && <div className="border border-amber-600/40 bg-amber-50/40 p-4 space-y-4" aria-label="Choose versions to keep">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="font-editorial text-lg">Choose which version to keep</h3>
          <div className="text-xs space-x-3"><button type="button" className="underline decoration-dotted" onClick={() => setAll('mine')}>Keep all mine</button><button type="button" className="underline decoration-dotted" onClick={() => setAll('github')}>Keep all GitHub’s</button></div>
        </div>
        <ol className="space-y-4">
          {conflicts.map(conflict => <li key={conflict.key} className="space-y-2">
            <p className="text-sm font-medium">{conflictTitle(conflict)}</p>
            <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label={conflictTitle(conflict)}>
              {(['mine', 'github'] as const).map(side => <label key={side} className={`block border p-3 text-xs cursor-pointer ${choices[conflict.key] === side ? 'border-black bg-white' : 'border-black/20'}`}>
                <span className="flex items-center gap-2 font-medium mb-1"><input type="radio" name={conflict.key} checked={choices[conflict.key] === side} onChange={() => setChoices({ ...choices, [conflict.key]: side })} />{side === 'mine' ? 'Keep mine (this browser)' : 'Keep GitHub’s'}</span>
                <span className="block text-black/70 whitespace-pre-line break-words">{conflictPreview(side === 'mine' ? conflict.mine : conflict.github)}</span>
              </label>)}
            </div>
          </li>)}
        </ol>
        <div className="flex flex-wrap gap-3">
          <button type="button" disabled={busy} onClick={() => publish(choices)} className="px-4 py-2 bg-black text-white text-xs disabled:opacity-50">Publish with these choices</button>
          <button type="button" disabled={busy} onClick={() => { setConflicts(null); setMessage('Publishing cancelled. Your draft is unchanged.'); }} className="text-xs underline decoration-dotted">Cancel</button>
        </div>
      </div>}

      {pendingBackup && <div className="border border-black/20 p-4 space-y-3" aria-label="Restore from backup">
        <p className="text-sm">This backup has {pendingBackup.entries.length} entries ({pendingBackup.entries.filter(e => e.status === 'draft' || heldForRelease(e)).length} drafts or scheduled entries). How should it be restored? Nothing is published until you press Publish to GitHub.</p>
        <div className="flex flex-wrap gap-3 text-xs">
          <button type="button" onClick={() => restore('missing')} className="px-3 py-2 border border-black/30 hover:border-black">Add missing drafts and scheduled entries</button>
          <button type="button" onClick={() => { if (window.confirm('Replace your whole draft (entries, subjects and settings) with this backup?')) restore('replace'); }} className="px-3 py-2 border border-black/30 hover:border-black">Replace my draft with this backup</button>
          <button type="button" onClick={() => setPendingBackup(null)} className="underline decoration-dotted">Cancel</button>
        </div>
      </div>}

    </section>
  );
};
