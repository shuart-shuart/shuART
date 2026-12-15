import React, { useState } from 'react';

import { BlockEditorItem } from '../BlockEditorItem';
import { InsertMenu } from './InsertMenu';

import type { EntryEditorModel } from './useEntryEditor';

/** Section 2: the entry's content. Insert drops media where the cursor is in the text. */
export function ContentBlocksSection({ m }: { m: EntryEditorModel }) {
  const { targetId, allEntries, blocks, handleAddBlock, handleUpdateBlock, handleMoveBlock, handleRemoveBlock, rememberCursor, cursorDescription, cursorForBlock, insertStatus, insertImages, insertPdf } = m;
  const [dropTarget, setDropTarget] = useState<string | null>(null);
  const isFileDrag = (event: React.DragEvent) => event.dataTransfer.types.includes('Files');
  const dropFiles = (blockId: string, event: React.DragEvent) => {
    event.preventDefault(); setDropTarget(null);
    const files = Array.from(event.dataTransfer.files);
    const images = files.filter(file => file.type.startsWith('image/'));
    const pdf = files.find(file => file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf'));
    if (images.length) insertImages(images, cursorForBlock(blockId));
    else if (pdf) insertPdf(pdf, cursorForBlock(blockId));
  };
  return (
    <>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/10 pb-2">
          <p className="text-[11px] text-black/60 font-sans max-w-md">
            Write in the text, then use <strong>Insert</strong> to add images, video, a PDF, a website or HTML where your cursor is. You can also drop images or a PDF onto a text box.
          </p>
          <InsertMenu where={cursorDescription} onInsert={kind => handleAddBlock(kind)} onImages={files => insertImages(files)} onPdf={file => insertPdf(file)} />
        </div>
        {insertStatus && <p role="status" className="text-xs font-mono-quiet text-black/70">{insertStatus}</p>}

        {/* Blocks; caret moves in body text are remembered so Insert knows where to go. */}
        <div className="space-y-6" onFocusCapture={rememberCursor} onSelectCapture={rememberCursor} onKeyUpCapture={rememberCursor} onClickCapture={rememberCursor}>
          {blocks.map((block, index) => (
            <div key={block.id} data-block-id={block.id}
              onDragOver={block.type === 'text' ? event => { if (isFileDrag(event)) { event.preventDefault(); setDropTarget(block.id); } } : undefined}
              onDragLeave={block.type === 'text' ? event => { if (!event.currentTarget.contains(event.relatedTarget as Node)) setDropTarget(null); } : undefined}
              onDrop={block.type === 'text' ? event => dropFiles(block.id, event) : undefined}
              className={dropTarget === block.id ? 'outline outline-2 outline-dashed outline-black/50 outline-offset-4' : undefined}>
              <BlockEditorItem
                block={block}
                index={index}
                totalBlocks={blocks.length}
                entryId={targetId}
                allEntries={allEntries}
                onUpdateBlock={handleUpdateBlock}
                onMoveBlock={handleMoveBlock}
                onRemoveBlock={handleRemoveBlock}
              />
              {block.type === 'text' && <div className="flex justify-end -mt-2 pr-5">
                <InsertMenu compact label="Insert here ▾"
                  where={() => { const cursor = cursorForBlock(block.id); return cursor && cursor.caret < block.content.length ? `at your cursor in block ${index + 1}` : `at the end of block ${index + 1}`; }}
                  onInsert={kind => handleAddBlock(kind, cursorForBlock(block.id))}
                  onImages={files => insertImages(files, cursorForBlock(block.id))}
                  onPdf={file => insertPdf(file, cursorForBlock(block.id))} />
              </div>}
            </div>
          ))}

          {blocks.length === 0 && (
            <div className="p-8 text-center border border-dashed border-black/20 text-xs font-editorial italic text-black/40 space-y-3">
              <p>No content yet.</p>
              <button type="button" onClick={() => handleAddBlock('text')} className="px-3 py-1.5 border border-black/30 not-italic font-sans">Start writing</button>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
