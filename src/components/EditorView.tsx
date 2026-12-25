import {StudioSession, StudioPanel} from './editor/StudioSession';
import React, { useState } from 'react';
import { Entry, EntryType, EntryStatus, SiteSettings, Tag } from '../types';
import { ArchiveBundle } from '../services/githubPublishing';
import { GitHubPublishPanel } from './editor/GitHubPublishPanel';
import { heldForRelease } from '../services/publicationSelection';
import { formatPublishAt } from '../services/visibility';
import { EditorTagsSection } from './editor/EditorTagsSection';
import { EditorSettingsSection } from './editor/EditorSettingsSection';
import { EDITOR_SORTS, sortEditorEntries, type EditorSort } from '../services/editorSorting';
import { onPaperText } from '../services/onPaperTitle';
const PortfolioBuilderPilot = React.lazy(() => import('./editor/PortfolioBuilderPilot').then(m => ({default:m.PortfolioBuilderPilot})));

const StudioInventory = React.lazy(() => import('./editor/StudioInventory').then(m => ({default:m.StudioInventory})));
const StudioCertificates = React.lazy(() => import('./editor/StudioCertificates').then(m => ({default:m.StudioCertificates})));
const StudioApplications = React.lazy(() => import('./editor/StudioApplications').then(m => ({default:m.StudioApplications})));

interface EditorViewProps {
  publishRequest?: number;
  onArchivePublished: (bundle: ArchiveBundle) => void;
  entries: Entry[];
  tags: Tag[];
  siteSettings: SiteSettings;
  onUpdateSiteSettings: (settings: SiteSettings) => Promise<void> | void;
  onAddNewEntry: () => void;
  onEditEntry: (entry: Entry) => void;
  onDeleteEntry: (id: string) => Promise<void> | void;
  onToggleStatus: (id: string) => Promise<void> | void;
  onSelectEntry: (slugOrId: string) => void;
  onSaveEntry?: (entry: Entry) => Promise<void> | void;
  onBatchSaveEntries?: (entries: Entry[]) => Promise<void> | void;
  onSaveTag: (tag: Tag) => Promise<Tag[]> | void;
  onDeleteTag: (tagId: string) => Promise<void> | void;
  onMergeTags: (sourceTagId: string, targetTagId: string) => Promise<void> | void;
  onSignOut?: () => void;
  onReturnToPublic?: () => void;
}

type EditorTab = 'entries' | 'tags' | 'site' | 'portfolio' | 'inventory' | 'certificates' | 'applications';

export const EditorView: React.FC<EditorViewProps> = ({
  publishRequest = 0,
  onArchivePublished,
  entries,
  tags,
  siteSettings,
  onUpdateSiteSettings,
  onAddNewEntry,
  onEditEntry,
  onDeleteEntry,
  onToggleStatus,
  onSelectEntry,
  onSaveEntry,
  onBatchSaveEntries,
  onSaveTag,
  onDeleteTag,
  onMergeTags,
  onSignOut,
  onReturnToPublic,
}) => {
  const [activeTab, setActiveTab] = useState<EditorTab>('entries');
  const [unsavedSettings, setUnsavedSettings] = useState(false);

  // Entries tab local states
  const [filterStatus, setFilterStatus] = useState<'all' | EntryStatus>('all');
  const [filterType, setFilterType] = useState<'all' | EntryType>('all');
  const [search, setSearch] = useState('');
  const [entrySort, setEntrySort] = useState<EditorSort>('current');
  const [entryToDelete, setEntryToDelete] = useState<Entry | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleteSuccessMsg, setDeleteSuccessMsg] = useState<string | null>(null);

  const executeDelete = async (entry: Entry) => {
    setIsDeleting(true);
    setDeleteError(null);
    try {
      await onDeleteEntry(entry.id);
      setDeleteSuccessMsg(`Entry "${entry.title}" (${entry.id}) has been removed from this draft. Publish to GitHub to apply the deletion.`);
      setEntryToDelete(null);
      setTimeout(() => {
        setDeleteSuccessMsg(null);
      }, 5000);
    } catch (err: any) {
      console.error('Failed to delete entry:', err);
      setDeleteError(err?.message || 'Storage error while attempting to delete entry.');
    } finally {
      setIsDeleting(false);
    }
  };

  const filteredEntries = sortEditorEntries(entries.filter((e) => {
    if (filterStatus !== 'all' && e.status !== filterStatus) return false;
    if (filterType !== 'all' && e.type !== filterType) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      const match =
        e.title.toLowerCase().includes(q) ||
        (e.titleZh && e.titleZh.toLowerCase().includes(q)) ||
        e.type.toLowerCase().includes(q) ||
        e.shortDescription?.toLowerCase().includes(q) ||
        e.id.toLowerCase().includes(q);
      if (!match) return false;
    }
    return true;
  }), entrySort);


  const draftCount = entries.filter((e) => e.status === 'draft').length;
  const publishedCount = entries.filter((e) => e.status === 'published').length;
  const scheduledCount = entries.filter((e) => heldForRelease(e)).length;

  return (
    <div className="max-w-7xl mx-auto px-5 sm:px-8 py-8 sm:py-12 animate-fadeIn font-sans">
      {/* Console Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-baseline gap-4 pb-4">
        <div className="space-y-1">
          <h1 className="font-editorial text-3xl text-black">Editor</h1>
          <p className="text-xs text-black/60 font-mono-quiet">
            {publishedCount - scheduledCount} published · {scheduledCount} scheduled locally · {draftCount} drafts
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {onReturnToPublic && (
            <button
              onClick={onReturnToPublic}
              className="px-3 py-2 border border-black/20 hover:border-black text-xs font-mono-quiet text-black/70 hover:text-black transition-colors"
            >
              ← Public View
            </button>
          )}
          <button
            onClick={onAddNewEntry}
            className="px-4 py-2 bg-black text-white text-xs font-mono-quiet hover:bg-black/85 transition-colors"
          >
            + New Entry
          </button>
          {onSignOut && (
            <button
              onClick={onSignOut}
              className="px-3 py-2 text-xs font-mono-quiet text-black/50 hover:text-black hover:underline transition-colors"
            >
              Disconnect GitHub
            </button>
          )}
        </div>
      </div>

      <GitHubPublishPanel unsavedSettings={unsavedSettings} entries={entries} tags={tags} settings={siteSettings} onPublished={onArchivePublished} publishRequest={publishRequest} />

      {/* Editor section navigation */}
      <div className="border-b border-black/15 my-6 flex flex-wrap items-center justify-between gap-4 font-mono-quiet text-xs">
        <nav aria-label="Editor sections" className="flex flex-wrap items-center gap-x-5 sm:gap-x-8">
          <button
            onClick={() => setActiveTab('entries')}
            className={`py-3 relative transition-colors ${
              activeTab === 'entries'
                ? 'text-black font-medium border-b-2 border-black -mb-px'
                : 'text-black/50 hover:text-black'
            }`}
          >
            Entries ({entries.length})
          </button>
          <button
            onClick={() => setActiveTab('tags')}
            className={`py-3 relative transition-colors ${
              activeTab === 'tags'
                ? 'text-black font-medium border-b-2 border-black -mb-px'
                : 'text-black/50 hover:text-black'
            }`}
          >
            Subjects ({tags.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('site')}
            aria-current={activeTab === 'site' ? 'page' : undefined}
            className={`py-3 relative transition-colors ${
              activeTab === 'site'
                ? 'text-black font-medium border-b-2 border-black -mb-px'
                : 'text-black/50 hover:text-black'
            }`}
          >
            Site
          </button>
          <button type="button" onClick={() => setActiveTab('portfolio')} aria-current={activeTab === 'portfolio' ? 'page' : undefined} className={`py-3 relative transition-colors ${activeTab === 'portfolio' ? 'text-black font-medium border-b-2 border-black -mb-px' : 'text-black/50 hover:text-black'}`}>Portfolio</button>
          {([['inventory','Inventory'],['certificates','Certificates'],['applications','Applications']] as const).map(([tab,label])=><button key={tab} type="button" onClick={()=>setActiveTab(tab)} aria-current={activeTab===tab?'page':undefined} className={`py-3 relative transition-colors ${activeTab===tab?'text-black font-medium border-b-2 border-black -mb-px':'text-black/50 hover:text-black'}`}>{label}</button>)}
        </nav>

        {/* Backend & Persistence Status Badge */}
        <div className="flex items-center gap-2 text-[11px] text-black/50 py-2">
          <span
            className={`w-2 h-2 rounded-full ${
              'bg-emerald-600'
            }`}
          />
          <span>
            GitHub connected · local drafts
          </span>
        </div>
      </div>

      {/* Tab 1: Entries Management */}
      {activeTab === 'entries' && (
        <div className="space-y-6 animate-fadeIn">
          {/* Success Banner */}
          {deleteSuccessMsg && (
            <div className="p-3 bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-mono-quiet flex items-center justify-between animate-fadeIn">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-600 inline-block" />
                <span className="font-medium">Success:</span>
                <span>{deleteSuccessMsg}</span>
              </div>
              <button
                type="button"
                onClick={() => setDeleteSuccessMsg(null)}
                className="text-emerald-700 hover:underline text-[11px]"
              >
                [Dismiss]
              </button>
            </div>
          )}

          {/* Controls: Search, filters & import/export */}
          <div className="flex flex-col md:flex-row justify-between items-stretch md:items-center gap-4 bg-black/[0.015] p-4 border border-black/10">
            {/* Search */}
            <div className="flex-1 max-w-md">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search entries by title, type, description, or ID…"
                className="w-full bg-white border border-black/20 px-3 py-1.5 text-xs text-black focus:border-black focus:outline-none"
              />
            </div>

            {/* Filter pills */}
            <div className="flex flex-wrap items-center gap-3 text-xs font-mono-quiet">
              {/* Type filter */}
              <div className="flex items-center gap-1.5">
                <span className="text-black/40">Type:</span>
                <select
                  value={filterType}
                  onChange={(e) => setFilterType(e.target.value as any)}
                  className="bg-white border border-black/20 px-2 py-1 text-xs text-black focus:outline-none"
                >
                  <option value="all">All Types</option>
                  <option value="work">Works</option>
                  <option value="project">Projects</option>
                  <option value="publication">Publications</option>
                  <option value="note">Notes</option>
                </select>
              </div>

              <label className="flex items-center gap-1.5">
                <span className="text-black/60">Sort:</span>
                <select aria-label="Sort entries" value={entrySort} onChange={e => setEntrySort(e.target.value as EditorSort)} className="bg-white border border-black/20 px-2 py-1 text-xs text-black focus:outline-none">
                  {EDITOR_SORTS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
              {/* Status filter */}
              <div className="flex items-center gap-1.5">
                <span className="text-black/40">Status:</span>
                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value as any)}
                  className="bg-white border border-black/20 px-2 py-1 text-xs text-black focus:outline-none"
                >
                  <option value="all">All</option>
                  <option value="published">Published</option>
                  <option value="draft">Drafts</option>
                </select>
              </div>


            </div>
          </div>

          {/* Table of Entries */}
          <div className="overflow-x-auto border border-black/15 bg-white">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-black/15 bg-black/[0.02] text-black/40 font-mono-quiet uppercase tracking-wider">
                  <th className="py-3 px-4 font-normal">Title / Identifiers</th>
                  <th className="hidden md:table-cell py-3 px-4 font-normal">Type</th>
                  <th className="py-3 px-4 font-normal">Status</th>
                  <th className="hidden md:table-cell py-3 px-4 font-normal">Associated Projects</th>
                  <th className="hidden md:table-cell py-3 px-4 font-normal">Subjects</th>
                  <th className="py-3 px-4 font-normal text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/10">
                {filteredEntries.map((entry) => {
                  return (
                    <tr key={entry.id} className="hover:bg-black/[0.015] transition-colors">
                      {/* Title & Slug */}
                      <td className="py-3.5 px-4 align-top">
                        <div className="space-y-0.5">
                          <button
                            onClick={() => onSelectEntry(entry.slug)}
                            className="text-left font-editorial text-sm sm:text-base text-black hover:underline block leading-snug"
                          >
                            {onPaperText(entry.title)}
                          </button>
                          {entry.titleZh && entry.titleZh !== entry.title && (
                            <div className="text-xs font-editorial text-black/50">
                              {entry.titleZh}
                            </div>
                          )}
                          <div className="text-[10px] font-mono-quiet text-black/45 pt-0.5 break-all">/entry/{entry.slug}/</div>
                        </div>
                      </td>

                      {/* Type */}
                      <td className="hidden md:table-cell py-3.5 px-4 align-top font-mono-quiet capitalize text-black/70">
                        {entry.type}
                        {entry.isDevelopingWork && (
                          <div className="text-[10px] text-amber-700 italic">
                            [study]
                          </div>
                        )}
                        {entry.unlisted && (
                          <div className="text-[10px] text-black/55 italic">
                            [unlisted]
                          </div>
                        )}
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-4 align-top font-mono-quiet">
                        {(() => {
                          const scheduled = heldForRelease(entry);
                          const tone = scheduled ? 'border-sky-500/40 text-sky-800 bg-sky-50/50 hover:bg-sky-100'
                            : entry.status === 'published' ? 'border-emerald-500/40 text-emerald-800 bg-emerald-50/50 hover:bg-emerald-100'
                            : 'border-amber-500/40 text-amber-800 bg-amber-50/50 hover:bg-amber-100';
                          const dot = scheduled ? 'bg-sky-600' : entry.status === 'published' ? 'bg-emerald-600' : 'bg-amber-600';
                          return <button
                            onClick={() => onToggleStatus(entry.id)}
                            className={`inline-flex items-center gap-1.5 px-2 py-0.5 border text-[11px] transition-colors ${tone}`}
                            title={entry.status === 'published' ? 'Change to Draft (asks first)' : 'Change to Published (asks first)'}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${dot}`} />
                            <span className="capitalize">{scheduled ? 'scheduled' : entry.status}</span>
                          </button>;
                        })()}
                        {heldForRelease(entry) && <div className="mt-1 text-[11px] text-sky-800">{formatPublishAt(entry.publishAt!) || 'Check reminder date'} · local only</div>}
                      </td>

                      {/* Associated Projects */}
                      <td className="hidden md:table-cell py-3.5 px-4 align-top text-[11px] font-sans text-black/70">
                        {entry.type === 'project' ? (
                          <span className="text-black font-medium italic">Project Entry</span>
                        ) : entry.associatedProjectIds && entry.associatedProjectIds.length > 0 ? (
                          <div className="space-y-1">
                            {entry.associatedProjectIds.map((pid) => (
                              <div key={pid} className="truncate max-w-[180px]">
                                <span className="font-mono-quiet text-[10px] text-black/40">↳ </span>
                                <span className="font-medium text-black">
                                  {entries.find((e) => e.id === pid)?.title || pid}
                                </span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <span className="text-black/30 font-mono-quiet">—</span>
                        )}
                      </td>

                      {/* Tags */}
                      <td className="hidden md:table-cell py-3.5 px-4 align-top text-[11px] font-mono-quiet text-black/60 max-w-xs">
                        {entry.tagIds && entry.tagIds.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {entry.tagIds.slice(0, 3).map((tId) => (
                              <span key={tId} className="bg-black/5 px-1.5 py-0.2 rounded text-[10px]">
                                {tags.find((t) => t.id === tId)?.label || tId.replace(/^tag-/, '')}
                              </span>
                            ))}
                            {entry.tagIds.length > 3 && (
                              <span className="text-[10px] text-black/40">
                                +{entry.tagIds.length - 3}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-black/30">—</span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-3 md:px-4 align-top text-right font-mono-quiet whitespace-nowrap"><div className="flex flex-col items-end gap-1.5 md:block md:space-x-2">
                        <button
                          onClick={() => onSelectEntry(entry.slug)}
                          className="text-black/60 hover:text-black underline"
                        >
                          View
                        </button>
                        <button
                          onClick={() => onEditEntry(entry)}
                          className="text-black font-medium hover:underline"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDeleteError(null);
                            setEntryToDelete(entry);
                          }}
                          className="text-red-700/70 hover:text-red-700 underline"
                        >
                          Delete
                        </button>
                      </div></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {filteredEntries.length === 0 && (
              <div className="p-12 text-center text-sm font-editorial text-black/40 italic">
                No entries match the current search or filters.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 2: Canonical Tags Section */}
      {activeTab === 'tags' && (
        <EditorTagsSection
          entries={entries}
          tags={tags}
          onSaveTag={onSaveTag}
          onDeleteTag={onDeleteTag}
          onMergeTags={onMergeTags}
          onBatchSaveEntries={onBatchSaveEntries || ((entries) => {})}
          onSelectEntry={onSelectEntry}
          onEditEntry={onEditEntry}
        />
      )}

      {/* Kept mounted so unsaved edits survive switching tabs. */}
      <div hidden={activeTab !== 'site'}>
        <EditorSettingsSection
          onDirtyChange={setUnsavedSettings}
          tags={tags}
          siteSettings={siteSettings}
          entries={entries}
          onUpdateSiteSettings={onUpdateSiteSettings}
        />
      </div>

      <StudioSession go={setActiveTab}>
        <React.Suspense fallback={<p>Loading studio…</p>}>
          <StudioPanel active={activeTab==='inventory'}><StudioInventory/></StudioPanel>
          <StudioPanel active={activeTab==='certificates'}><StudioCertificates/></StudioPanel>
          <StudioPanel active={activeTab==='portfolio'}><PortfolioBuilderPilot/></StudioPanel>
          <StudioPanel active={activeTab==='applications'}><StudioApplications/></StudioPanel>
        </React.Suspense>
      </StudioSession>

      {/* Entry Deletion Confirmation Modal */}
      {entryToDelete && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn"
        >
          <div className="bg-white border border-black max-w-lg w-full p-6 sm:p-7 space-y-5 shadow-2xl font-sans">
            <div className="border-b border-black/10 pb-3 flex justify-between items-baseline">
              <div>
                <span className="text-[11px] font-mono-quiet uppercase tracking-wider text-red-700 font-medium">
                  Confirm Entry Deletion
                </span>
                <h3 className="font-editorial text-2xl text-black pt-0.5">
                  Delete “{entryToDelete.title}”?
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (!isDeleting) {
                    setEntryToDelete(null);
                    setDeleteError(null);
                  }
                }}
                disabled={isDeleting}
                className="text-xs font-mono-quiet text-black/50 hover:text-black disabled:opacity-40"
              >
                [× Close]
              </button>
            </div>

            {/* Entry Identifiers Card */}
            <div className="bg-black/[0.02] border border-black/15 p-3.5 space-y-1.5 text-xs font-mono-quiet">
              <div className="text-black font-sans font-medium text-sm">
                {entryToDelete.title}
                {entryToDelete.titleZh && (
                  <span className="text-black/50 font-editorial text-xs ml-2">
                    {entryToDelete.titleZh}
                  </span>
                )}
              </div>
              <div className="text-[11px] text-black/60 flex flex-wrap gap-x-4 gap-y-1">
                <span>
                  Stable ID: <strong className="text-black">{entryToDelete.id}</strong>
                </span>
                <span>
                  Slug: <strong className="text-black">#entry/{entryToDelete.slug}</strong>
                </span>
                <span>
                  Type: <strong className="capitalize text-black">{entryToDelete.type}</strong>
                </span>
                <span>
                  Status: <strong className="capitalize text-black">{entryToDelete.status}</strong>
                </span>
              </div>
            </div>

            <div className="text-xs text-black/75 space-y-2 leading-relaxed">
              <p>
                This removes the entry from your local draft. Publish to GitHub to remove it from the live site; GitHub history retains previous versions.
              </p>
              <p className="text-[11px] font-mono-quiet text-black/55">
                • References in related entries, project associations, and tag-linked notes will be cleanly unlinked without breaking other content.
                <br />
                • Uploaded media files that may be referenced or shared will not be deleted.
                <br />
                • Sample content will not be recreated.
              </p>
            </div>

            {deleteError && (
              <div className="p-3 bg-red-50 border border-red-300 text-red-900 text-xs font-mono-quiet flex items-start justify-between">
                <div>
                  <span className="font-bold">Error deleting entry:</span> {deleteError}
                </div>
                <button
                  type="button"
                  onClick={() => setDeleteError(null)}
                  className="text-red-700 hover:underline ml-3 text-[11px]"
                >
                  [Dismiss]
                </button>
              </div>
            )}

            <div className="pt-3 border-t border-black/10 flex justify-end items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setEntryToDelete(null);
                  setDeleteError(null);
                }}
                disabled={isDeleting}
                className="px-3.5 py-1.5 border border-black/20 text-xs font-mono-quiet text-black/70 hover:border-black hover:text-black transition-colors disabled:opacity-40"
              >
                Cancel (Keep Entry)
              </button>
              <button
                type="button"
                onClick={() => executeDelete(entryToDelete)}
                disabled={isDeleting}
                className={`px-4 py-1.5 text-xs font-mono-quiet font-medium transition-colors ${
                  isDeleting
                    ? 'bg-red-900/60 text-white cursor-wait'
                    : 'bg-red-700 text-white hover:bg-red-800'
                }`}
              >
                {isDeleting ? 'Deleting Entry…' : 'Remove from Draft'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

