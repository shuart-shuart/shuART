import React from 'react';

import { BlockEditorItem } from '../BlockEditorItem';

import type { EntryEditorModel } from './useEntryEditor';

/** Section 2: the ordered content blocks and the add-block toolbar. */
export function ContentBlocksSection({ m }: { m: EntryEditorModel }) {
  const { targetId, type, blocks, handleAddBlock, handleUpdateBlock, handleMoveBlock, handleRemoveBlock } = m;
  return (
    <>
      {/* Section 2: Ordered Content Blocks (Text, Galleries, Document Readers, Videos) */}
      <div className="space-y-5 pt-4 border-t border-black/10">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-black/10 pb-2">
          <div>
            <h3 className="font-mono-quiet text-xs uppercase tracking-wider text-black">
              2. Ordered Content Blocks ({blocks.length})
            </h3>
            <p className="text-[11px] text-black/60 font-sans">
              Each entry is composed of an ordered sequence of blocks: prose text, documentation galleries, interactive document readers (PDF & page spreads), and video embeds.
            </p>
          </div>

          {/* Add block toolbar */}
          <div className="flex flex-wrap items-center gap-1.5 font-mono-quiet text-xs shrink-0">
            <button type="button" onClick={() => handleAddBlock('html')} className="px-2.5 py-1 border border-black/30 text-[11px]">+ HTML</button>
            <button type="button" onClick={() => handleAddBlock('website')} className="px-2.5 py-1 border border-black/30 text-[11px]">+ Website</button>
            <button
              type="button"
              onClick={() => handleAddBlock('text')}
              className="px-2.5 py-1 bg-black text-white hover:bg-black/85 text-[11px] transition-colors"
            >
              + Text
            </button>
            <button
              type="button"
              onClick={() => handleAddBlock('image_gallery')}
              className="px-2.5 py-1 border border-black/30 hover:border-black text-[11px] transition-colors"
            >
              + Gallery
            </button>
            <button
              type="button"
              onClick={() => handleAddBlock('document_reader')}
              className="px-2.5 py-1 border border-black/30 hover:border-black text-[11px] transition-colors"
            >
              + Document Reader
            </button>
            <button
              type="button"
              onClick={() => handleAddBlock('video')}
              className="px-2.5 py-1 border border-black/30 hover:border-black text-[11px] transition-colors"
            >
              + Video
            </button>
          </div>
        </div>

        {/* List of Ordered Block Editors */}
        <div className="space-y-6">
          {blocks.map((block, index) => (
            <BlockEditorItem
              key={block.id}
              block={block}
              index={index}
              totalBlocks={blocks.length}
              entryId={targetId}
              onUpdateBlock={handleUpdateBlock}
              onMoveBlock={handleMoveBlock}
              onRemoveBlock={handleRemoveBlock}
            />
          ))}

          {blocks.length === 0 && (
            <div className="p-8 text-center border border-dashed border-black/20 text-xs font-editorial italic text-black/40">
              No content blocks yet. Use the buttons above to add text, an image gallery, a document reader, or a video embed.
            </div>
          )}
        </div>
      </div>

    </>
  );
}
