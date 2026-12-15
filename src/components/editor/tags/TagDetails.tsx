import React from 'react';
import { Entry, Tag } from '../../../types';

import type { TagsSectionModel } from './useTagsSection';

/** Selected subject: rename/edit, metadata, and the entries assigned to it. */
export function TagDetails({ m }: { m: TagsSectionModel }) {
  const { editingTagId, setEditingTagId, editTagLabel, setEditTagLabel, editTagDescription, setEditTagDescription, editTagLinkedNoteId, setEditTagLinkedNoteId, entryToAssociateId, setEntryToAssociateId, isProcessing, noteEntries, activeTag, activeTagEntries, unassociatedEntries, handleStartEdit, handleSaveEditTag, handleStartMerge, handleRemoveTagFromEntry, handleAddTagToEntry, entries, onSelectEntry, onEditEntry } = m;
  return (
    <>
      {/* Right Column: Tag Details & Entry Associations (7 cols) */}
      <div className="lg:col-span-7 space-y-6">
        {activeTag ? (
          <div className="p-6 border border-black/15 bg-white space-y-6">
            {/* Tag header & actions */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-baseline gap-3 pb-4 border-b border-black/10">
              <div>
                <div className="text-[10px] font-mono-quiet text-black/40 uppercase tracking-wider">
                  Subject details · ID: {activeTag.id}
                </div>
                <h3 className="font-editorial text-3xl text-black capitalize">
                  {activeTag.label}
                </h3>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleStartEdit(activeTag)}
                  className="px-3 py-1 border border-black/30 hover:border-black text-xs font-mono-quiet transition-colors"
                >
                  Rename / Edit
                </button>
                <button
                  onClick={() => handleStartMerge(activeTag)}
                  className="px-3 py-1 border border-black/30 hover:border-black text-xs font-mono-quiet transition-colors"
                >
                  Merge Subject…
                </button>
              </div>
            </div>

            {/* Inline Edit Form */}
            {editingTagId === activeTag.id && (
              <div className="p-4 border border-black/20 bg-black/[0.02] space-y-4">
                <div className="text-xs font-mono-quiet font-medium text-black">
                  Edit Subject Name & Linked Note
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-mono-quiet text-black/60">
                    Display Label (Changing preserves all associations & does not rename linked note)
                  </label>
                  <input
                    type="text"
                    value={editTagLabel}
                    onChange={(e) => setEditTagLabel(e.target.value)}
                    className="w-full border border-black/20 px-3 py-1.5 text-sm text-black focus:outline-none bg-white"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-mono-quiet text-black/60">
                    Description / Scope Definition
                  </label>
                  <input
                    type="text"
                    value={editTagDescription}
                    onChange={(e) => setEditTagDescription(e.target.value)}
                    className="w-full border border-black/20 px-3 py-1.5 text-sm text-black focus:outline-none bg-white"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-mono-quiet text-black/60">
                    Linked Note Entry
                  </label>
                  <select
                    value={editTagLinkedNoteId}
                    onChange={(e) => setEditTagLinkedNoteId(e.target.value)}
                    className="w-full border border-black/20 px-3 py-1.5 text-xs font-mono-quiet text-black bg-white focus:outline-none"
                  >
                    <option value="">— No linked note (associated entries shown alone) —</option>
                    {noteEntries.map((n) => (
                      <option key={n.id} value={n.id}>
                        {n.title} (ID: {n.id})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex justify-end gap-2 pt-1">
                  <button
                    onClick={() => setEditingTagId(null)}
                    className="px-3 py-1 border border-black/30 text-xs font-mono-quiet"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleSaveEditTag}
                    disabled={isProcessing}
                    className="px-3 py-1 bg-black text-white text-xs font-mono-quiet hover:bg-black/85"
                  >
                    Save Changes
                  </button>
                </div>
              </div>
            )}

            {/* Tag Metadata summary */}
            <div className="space-y-2 text-xs font-sans text-black/75">
              {activeTag.description && (
                <p className="font-serif italic text-sm text-black/85">
                  "{activeTag.description}"
                </p>
              )}

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 font-mono-quiet text-[11px] text-black/50">
                <span>Stable ID: <strong>{activeTag.id}</strong></span>
                <span>·</span>
                <span>
                  Linked Note:{' '}
                  {activeTag.linkedNoteId ? (
                    <button
                      onClick={() => onSelectEntry(activeTag.linkedNoteId!)}
                      className="underline text-black font-medium hover:text-black/80"
                    >
                      {entries.find((e) => e.id === activeTag.linkedNoteId)?.title || activeTag.linkedNoteId}
                    </button>
                  ) : (
                    <em>None</em>
                  )}
                </span>
              </div>
            </div>

            {/* Associated Entries list */}
            <div className="space-y-4 pt-4 border-t border-black/10">
              <div className="flex justify-between items-baseline">
                <h4 className="font-mono-quiet text-xs uppercase tracking-wider text-black">
                  Associated Entries ({activeTagEntries.length})
                </h4>
                <span className="text-[11px] font-mono-quiet text-black/40">
                  Entries containing {activeTag.id} in tagIds
                </span>
              </div>

              {activeTagEntries.length > 0 ? (
                <ul className="divide-y divide-black/10 border border-black/10 max-h-72 overflow-y-auto">
                  {activeTagEntries.map((e) => (
                    <li
                      key={e.id}
                      className="p-3 flex items-center justify-between gap-3 hover:bg-black/[0.015]"
                    >
                      <div className="space-y-0.5 truncate">
                        <button
                          onClick={() => onSelectEntry(e.slug)}
                          className="text-left font-editorial text-sm sm:text-base text-black hover:underline block truncate"
                        >
                          {e.title}
                        </button>
                        <div className="text-[10px] font-mono-quiet text-black/45 flex items-center gap-2">
                          <span className="capitalize">{e.type}</span>
                          <span>·</span>
                          <span className={e.status === 'published' ? 'text-emerald-700' : 'text-amber-700'}>
                            {e.status}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          onClick={() => onEditEntry(e)}
                          className="text-xs font-mono-quiet text-black/60 hover:text-black underline"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => handleRemoveTagFromEntry(e)}
                          disabled={isProcessing}
                          className="text-xs font-mono-quiet text-red-700 hover:underline"
                          title="Remove subject from this entry"
                        >
                          Remove
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs font-mono-quiet text-black/40 italic p-4 border border-dashed border-black/15 text-center">
                  No entries currently associated with this tag.
                </p>
              )}

              {/* Associate another entry */}
              {unassociatedEntries.length > 0 && (
                <div className="flex items-center gap-2 pt-2">
                  <select
                    value={entryToAssociateId}
                    onChange={(e) => setEntryToAssociateId(e.target.value)}
                    className="flex-1 border border-black/20 px-2.5 py-1.5 text-xs font-mono-quiet text-black bg-white focus:outline-none"
                  >
                    <option value="">— Associate an unassigned entry… —</option>
                    {unassociatedEntries.map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.title} ({e.type} · {e.status})
                      </option>
                    ))}
                  </select>
                  <button
                    onClick={handleAddTagToEntry}
                    disabled={isProcessing || !entryToAssociateId}
                    className="px-3 py-1.5 bg-black text-white text-xs font-mono-quiet hover:bg-black/85 disabled:opacity-50 shrink-0"
                  >
                    + Associate
                  </button>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="p-12 text-center text-xs font-mono-quiet text-black/40 italic border border-dashed border-black/15">
            Select a tag from the left column to view details, rename, or merge.
          </div>
        )}
      </div>
    </>
  );
}
