import React from 'react';
import { Entry, Tag } from '../../../types';

import type { TagsSectionModel } from './useTagsSection';

/** Form for creating a new subject (label, ID, description, linked note). */
export function TagCreateForm({ m }: { m: TagsSectionModel }) {
  const { isCreatingNew, setIsCreatingNew, newTagLabel, newTagId, setNewTagId, newTagDescription, setNewTagDescription, newTagLinkedNoteId, setNewTagLinkedNoteId, isProcessing, noteEntries, handleNewTagLabelChange, handleSaveNewTag, entries } = m;
  return (
    <>
      {/* Create New Tag Modal / Section */}
      {isCreatingNew && (
        <div className="p-6 border border-black bg-black/[0.02] space-y-4">
          <div className="flex justify-between items-baseline border-b border-black/10 pb-2">
            <h3 className="font-editorial text-lg text-black font-medium">
              Create New Subject
            </h3>
            <button
              onClick={() => setIsCreatingNew(false)}
              className="text-xs font-mono-quiet text-black/50 hover:text-black"
            >
              [Cancel ×]
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="block text-xs font-mono-quiet text-black/60">
                Display Label *
              </label>
              <input
                type="text"
                value={newTagLabel}
                onChange={(e) => handleNewTagLabelChange(e.target.value)}
                placeholder="e.g. transcription"
                className="w-full border border-black/20 focus:border-black px-3 py-1.5 text-sm text-black focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-mono-quiet text-black/60">
                Stable subject ID (used in entries) *
              </label>
              <input
                type="text"
                value={newTagId}
                onChange={(e) => setNewTagId(e.target.value)}
                placeholder="e.g. tag-transcription"
                className="w-full border border-black/20 focus:border-black px-3 py-1.5 text-xs font-mono-quiet text-black focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-mono-quiet text-black/60">
              Description / Scope Definition (optional)
            </label>
            <input
              type="text"
              value={newTagDescription}
              onChange={(e) => setNewTagDescription(e.target.value)}
              placeholder="e.g. Transcription as embodied close looking and hand-copied texts."
              className="w-full border border-black/20 focus:border-black px-3 py-1.5 text-sm text-black focus:outline-none"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-mono-quiet text-black/60">
              Optional Linked Note Entry (Vocabulary / Concept Note)
            </label>
            <select
              value={newTagLinkedNoteId}
              onChange={(e) => setNewTagLinkedNoteId(e.target.value)}
              className="w-full border border-black/20 focus:border-black px-3 py-1.5 text-xs font-mono-quiet text-black focus:outline-none bg-white"
            >
              <option value="">— No linked note (associated entries shown alone) —</option>
              {noteEntries.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.title} (ID: {n.id})
                </option>
              ))}
            </select>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              onClick={() => setIsCreatingNew(false)}
              className="px-3 py-1.5 border border-black/30 text-xs font-mono-quiet hover:bg-black/5"
            >
              Cancel
            </button>
            <button
              onClick={handleSaveNewTag}
              disabled={isProcessing || !newTagLabel.trim()}
              className="px-4 py-1.5 bg-black text-white text-xs font-mono-quiet hover:bg-black/85 disabled:opacity-50"
            >
              Save Subject
            </button>
          </div>
        </div>
      )}

    </>
  );
}
