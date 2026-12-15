import React from 'react';
import { Tag } from '../../../types';

import type { TagsSectionModel } from './useTagsSection';

/** Searchable list of subjects with entry counts. */
export function TagList({ m }: { m: TagsSectionModel }) {
  const { searchTag, setSearchTag, setSelectedTagId, setEditingTagId, tagStats, filteredTags, activeTag, entries, tags } = m;
  return (
    <>
      {/* Left Column: Tag List (5 cols) */}
      <div className="lg:col-span-5 space-y-4">
        {/* Search box */}
        <input
          type="text"
          value={searchTag}
          onChange={(e) => setSearchTag(e.target.value)}
          placeholder="Search subjects by name or ID…"
          className="w-full border border-black/20 focus:border-black px-3.5 py-2 text-xs font-sans text-black focus:outline-none"
        />

        <div className="border border-black/15 divide-y divide-black/10 max-h-[600px] overflow-y-auto bg-white">
          {filteredTags.map((tag) => {
            const stats = tagStats.get(tag.id) || { total: 0, published: 0, draft: 0 };
            const isSelected = activeTag?.id === tag.id;
            const hasLinkedNote = Boolean(tag.linkedNoteId);

            return (
              <div
                key={tag.id}
                role="button"
                tabIndex={0}
                aria-pressed={isSelected}
                onClick={() => {
                  setSelectedTagId(tag.id);
                  setEditingTagId(null);
                }}
                onKeyDown={event => {
                  if (event.key !== 'Enter' && event.key !== ' ') return;
                  event.preventDefault();
                  setSelectedTagId(tag.id);
                  setEditingTagId(null);
                }}
                className={`p-3.5 cursor-pointer transition-colors ${
                  isSelected ? 'bg-black text-white' : 'hover:bg-black/[0.02]'
                }`}
              >
                <div className="flex justify-between items-baseline gap-2">
                  <span className="font-editorial text-base capitalize font-medium">
                    {tag.label}
                  </span>
                  <span
                    className={`text-[11px] font-mono-quiet ${
                      isSelected ? 'text-white/70' : 'text-black/50'
                    }`}
                  >
                    {stats.total} {stats.total === 1 ? 'entry' : 'entries'}
                  </span>
                </div>

                <div
                  className={`flex items-center gap-2 text-[10px] font-mono-quiet pt-1 ${
                    isSelected ? 'text-white/60' : 'text-black/40'
                  }`}
                >
                  <span>ID: {tag.id}</span>
                  {hasLinkedNote && (
                    <>
                      <span>·</span>
                      <span className={isSelected ? 'text-amber-300' : 'text-amber-800'}>
                        Note linked
                      </span>
                    </>
                  )}
                </div>

                {tag.description && (
                  <p
                    className={`text-xs line-clamp-1 mt-1 font-serif italic ${
                      isSelected ? 'text-white/80' : 'text-black/60'
                    }`}
                  >
                    {tag.description}
                  </p>
                )}
              </div>
            );
          })}

          {filteredTags.length === 0 && (
            <div className="p-8 text-center text-xs font-mono-quiet text-black/40 italic">
              No tags match search.
            </div>
          )}
        </div>
      </div>

    </>
  );
}
