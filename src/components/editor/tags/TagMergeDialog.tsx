import React from 'react';
import { Tag } from '../../../types';

import type { TagsSectionModel } from './useTagsSection';

/** Merges one subject into another, with a preview of affected entries. */
export function TagMergeDialog({ m }: { m: TagsSectionModel }) {
  const { isMerging, setIsMerging, mergeSourceId, setMergeSourceId, mergeTargetId, setMergeTargetId, setShowMergeConfirmation, isProcessing, mergeAffectedEntries, handleExecuteMerge, entries, tags } = m;
  return (
    <>
      {/* Merge Subjects Dialog */}
      {isMerging && (
        <div className="p-6 border border-black bg-amber-50/50 space-y-4">
          <div className="flex justify-between items-baseline border-b border-black/10 pb-2">
            <h3 className="font-editorial text-lg text-black font-medium">
              Merge Subjects
            </h3>
            <button
              onClick={() => setIsMerging(false)}
              className="text-xs font-mono-quiet text-black/50 hover:text-black"
            >
              [Cancel ×]
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="block text-xs font-mono-quiet text-black/60">
                Source subject (will be replaced and deleted)
              </label>
              <select
                value={mergeSourceId}
                onChange={(e) => {
                  setMergeSourceId(e.target.value);
                  setShowMergeConfirmation(false);
                }}
                className="w-full border border-black/20 px-3 py-1.5 text-xs font-mono-quiet bg-white text-black focus:outline-none"
              >
                <option value="">— Select source subject —</option>
                {tags.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label} ({t.id})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-mono-quiet text-black/60">
                Target subject (will receive all associations)
              </label>
              <select
                value={mergeTargetId}
                onChange={(e) => {
                  setMergeTargetId(e.target.value);
                  setShowMergeConfirmation(false);
                }}
                className="w-full border border-black/20 px-3 py-1.5 text-xs font-mono-quiet bg-white text-black focus:outline-none"
              >
                <option value="">— Select destination subject —</option>
                {tags
                  .filter((t) => t.id !== mergeSourceId)
                  .map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label} ({t.id})
                    </option>
                  ))}
              </select>
            </div>
          </div>

          {/* Merge Preview */}
          {mergeSourceId && mergeTargetId && (
            <div className="p-4 bg-white border border-black/15 space-y-3">
              <div className="flex justify-between items-baseline">
                <span className="text-xs font-mono-quiet font-medium text-black">
                  Preview Affected Entries ({mergeAffectedEntries.length})
                </span>
                <span className="text-[11px] font-mono-quiet text-black/50">
                  Tag ID "{mergeSourceId}" will be replaced with "{mergeTargetId}"
                </span>
              </div>

              {mergeAffectedEntries.length > 0 ? (
                <ul className="divide-y divide-black/10 text-xs font-sans max-h-48 overflow-y-auto">
                  {mergeAffectedEntries.map((e) => (
                    <li key={e.id} className="py-2 flex justify-between items-center">
                      <div>
                        <span className="font-editorial font-medium text-black">{e.title}</span>
                        <span className="text-[10px] font-mono-quiet text-black/40 ml-2 capitalize">
                          ({e.type})
                        </span>
                      </div>
                      <span className="text-[10px] font-mono-quiet text-black/60 uppercase">
                        {e.status}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs font-mono-quiet text-black/40 italic">
                  No entries currently reference source tag "{mergeSourceId}".
                </p>
              )}

              <div className="pt-2 flex justify-end gap-3">
                <button
                  onClick={() => setIsMerging(false)}
                  className="px-3 py-1.5 border border-black/30 text-xs font-mono-quiet"
                >
                  Cancel
                </button>
                <button
                  onClick={handleExecuteMerge}
                  disabled={isProcessing}
                  className="px-4 py-1.5 bg-red-700 text-white text-xs font-mono-quiet hover:bg-red-800 disabled:opacity-50"
                >
                  Confirm & Execute Merge
                </button>
              </div>
            </div>
          )}
        </div>
      )}

    </>
  );
}
