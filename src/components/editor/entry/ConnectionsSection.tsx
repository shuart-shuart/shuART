import React from 'react';
import { Entry, Tag } from '../../../types';
import { ConnectionThumbnailEditor } from '../ConnectionThumbnailEditor';

import type { EntryEditorModel } from './useEntryEditor';

/** Section 3: subjects, quick-add subject, explicit connections and incoming links. */
export function ConnectionsSection({ m }: { m: EntryEditorModel }) {
  const { title, type, medium, blocks, connectionThumbnail, setConnectionThumbnail, canonicalTags, selectedTagIds, tagSearchQuery, setTagSearchQuery, newTagInput, setNewTagInput, relatedEntryIds, isSaving, saveSuccessMsg, filterPickerQuery, setFilterPickerQuery, incomingLinks, toggleTagId, handleAddNewTag, toggleRelatedEntry, availableEntriesForPicker, filteredCanonicalTags, confirmDiscard, entryToEdit, onOpenEntry } = m;
  return (
    <>
      {/* Section 3: Connections & Taxonomy */}
      <div className="space-y-5 pt-4 border-t border-black/10">
        <h3 className="font-mono-quiet text-xs uppercase tracking-wider text-black border-b border-black/10 pb-1">
          3. Canonical Tags & Connections
        </h3>

        {/* Canonical Tags Picker */}
        <div className="space-y-3">
          <div className="flex justify-between items-baseline">
            <label className="block text-xs font-mono-quiet text-black/70 font-medium">
              Canonical Tags ({selectedTagIds.length} assigned)
            </label>
            <span className="text-[10px] font-mono-quiet text-black/40">
              Stable ID system with optional linked concept notes
            </span>
          </div>

          {/* Selected Tag Chips */}
          {selectedTagIds.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 p-2.5 bg-black/[0.02] border border-black/10">
              {selectedTagIds.map((tId) => {
                const tagObj = canonicalTags.find((t) => t.id === tId);
                const label = tagObj ? tagObj.label : tId.replace(/^tag-/, '');
                return (
                  <span
                    key={tId}
                    className="inline-flex items-center gap-1.5 px-2 py-0.5 bg-white border border-black/20 text-xs font-sans text-black"
                  >
                    <span className="font-medium italic">{label}</span>
                    <span className="text-[10px] font-mono-quiet text-black/40">({tId})</span>
                    <button
                      type="button"
                      onClick={() => toggleTagId(tId)}
                      className="text-black/40 hover:text-black font-bold ml-1 text-xs"
                      title="Remove tag"
                    >
                      ×
                    </button>
                  </span>
                );
              })}
            </div>
          )}

          {/* Tag search & list */}
          <div className="space-y-2">
            <input
              type="text"
              value={tagSearchQuery}
              onChange={(e) => setTagSearchQuery(e.target.value)}
              placeholder="Search existing canonical tags…"
              className="w-full border border-black/20 focus:border-black px-3 py-1.5 text-xs text-black focus:outline-none font-sans"
            />

            <div className="border border-black/15 p-3 max-h-40 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 gap-2 bg-white">
              {filteredCanonicalTags.map((tag) => {
                const isChecked = selectedTagIds.includes(tag.id);
                return (
                  <label
                    key={tag.id}
                    className="flex items-start gap-2 text-xs text-black/85 hover:bg-black/[0.02] p-1 cursor-pointer font-sans"
                  >
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => toggleTagId(tag.id)}
                      className="rounded-none border-black/30 mt-0.5"
                    />
                    <div className="truncate">
                      <span className="font-medium italic">{tag.label}</span>
                      {tag.linkedNoteId && (
                        <span className="text-[10px] font-mono-quiet text-black/40 block truncate">
                          note: {tag.linkedNoteId}
                        </span>
                      )}
                    </div>
                  </label>
                );
              })}
            </div>

            {/* Inline Quick Add New Tag */}
            <div className="flex items-center gap-2 pt-1">
              <input
                type="text"
                value={newTagInput}
                onChange={(e) => setNewTagInput(e.target.value)}
                placeholder="Create new canonical tag label…"
                className="flex-1 border border-black/20 focus:border-black px-2.5 py-1 text-xs text-black focus:outline-none font-sans"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddNewTag();
                  }
                }}
              />
              <button
                type="button"
                onClick={handleAddNewTag}
                className="px-3 py-1 bg-black text-white hover:bg-black/80 text-xs font-mono-quiet shrink-0 transition-colors"
              >
                + Add Tag
              </button>
            </div>
          </div>
        </div>

        {entryToEdit && (
          <section aria-label="Linked from" className="space-y-2 border-t border-black/10 pt-4">
            <h3 className="text-sm font-medium">Linked from ({incomingLinks.length})</h3>
            {incomingLinks.length ? (
              <ul className="max-h-44 space-y-2 overflow-y-auto text-xs">
                {incomingLinks.map(source => (
                  <li key={source.id} className="flex flex-wrap items-baseline gap-2">
                    <button
                      type="button"
                      disabled={isSaving || !!saveSuccessMsg}
                      className="text-left underline decoration-dotted underline-offset-4"
                      onClick={() => {
                        if (confirmDiscard()) {
                          onOpenEntry(source);
                        }
                      }}
                    >
                      {source.titleZh && <span lang="zh">{source.titleZh} </span>}{source.title}
                    </button>
                    {source.status !== 'published' && <span className="text-black/60">Draft</span>}
                  </li>
                ))}
              </ul>
            ) : <p className="text-xs text-black/60">No incoming links from other entries.</p>}
          </section>
        )}

        <ConnectionThumbnailEditor blocks={blocks} selection={connectionThumbnail} onChange={setConnectionThumbnail} />

        {/* Explicit Relationships Picker */}
        <div className="space-y-2 pt-2">
          <div className="flex justify-between items-baseline">
            <label className="block text-xs font-mono-quiet text-black/70 font-medium">
              Related Entries Picker ({relatedEntryIds.length} selected)
            </label>
            <span className="text-[10px] font-mono-quiet text-black/40">
              Points explicitly to Entry IDs for automatic backlinks
            </span>
          </div>

          <input
            type="text"
            value={filterPickerQuery}
            onChange={(e) => setFilterPickerQuery(e.target.value)}
            placeholder="Filter entries in picker…"
            className="w-full border border-black/15 px-2.5 py-1 text-xs text-black focus:border-black focus:outline-none font-mono-quiet"
          />

          <div className="border border-black/15 p-3 max-h-44 overflow-y-auto space-y-1 bg-white">
            {availableEntriesForPicker.map((e) => {
              const isChecked = relatedEntryIds.includes(e.id);
              return (
                <label
                  key={e.id}
                  className="flex items-center gap-2.5 text-xs text-black/80 hover:bg-black/[0.02] p-1 cursor-pointer font-sans"
                >
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => toggleRelatedEntry(e.id)}
                    className="rounded-none border-black/30"
                  />
                  <span className="font-editorial text-sm text-black">{e.title}</span>
                  <span className="text-[10px] font-mono-quiet text-black/40 capitalize">
                    ({e.type} · ID: {e.id})
                  </span>
                </label>
              );
            })}
          </div>
        </div>
      </div>

    </>
  );
}
