import React, { useState } from 'react';

import { BlockEditorItem } from '../BlockEditorItem';
import { InsertMenu } from './InsertMenu';
import { PlainTextPreview } from './PlainTextPreview';
import { blockMarkerLabel } from '../../../services/blockSource';

import type { EntryEditorModel } from './useEntryEditor';

/** Section 2: the entry's content. Insert drops media where the cursor is in the text. */
export function ContentBlocksSection({ m }: { m: EntryEditorModel }) {
  const { contentView, openPlainText, backToVisual, sourceText, changeSource, sourceProblem, sourceMissing, targetId, allEntries, blocks, handleAddBlock, handleUpdateBlock, handleMoveBlock, handleRemoveBlock, rememberCursor, cursorDescription, cursorForBlock, insertStatus, insertImages, insertPdf } = m;
  const [dropTarget, setDropTarget] = useState<string | null>(null);
  const [showPreview, setShowPreview] = useState(true);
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
        <div className="flex items-center gap-0 border border-black/20 w-fit text-xs font-mono-quiet" role="radiogroup" aria-label="Content view">
          <button type="button" role="radio" aria-checked={contentView === 'visual'} onClick={() => contentView === 'plain' && backToVisual()} className={`px-3 py-1 ${contentView === 'visual' ? 'bg-black text-white' : 'text-black/60 hover:text-black'}`}>Visual</button>
          <button type="button" role="radio" aria-checked={contentView === 'plain'} onClick={() => contentView === 'visual' && openPlainText()} className={`px-3 py-1 border-l border-black/20 ${contentView === 'plain' ? 'bg-black text-white' : 'text-black/60 hover:text-black'}`}>Plain text</button>
        </div>

        {contentView === 'plain' ? <div className="space-y-2">
          <p className="text-[11px] text-black/60 max-w-prose">
            The whole content as one text. Images, video, documents, websites and HTML appear as marker lines like <code>⟦#2 Gallery · 13 images⟧</code>: cut and paste a marker to move it, or delete it to remove that item. Formatting shows as codes here (e.g. <code>[bold]…[/bold]</code>); the preview beside it shows the result.
          </p>
          <div className="flex justify-end text-[11px]"><label className="flex items-center gap-1.5"><input type="checkbox" checked={showPreview} onChange={event => setShowPreview(event.target.checked)} /> Show preview</label></div>
          <div className={showPreview ? 'grid gap-3 md:grid-cols-2 items-start' : ''}>
            <div>
              <label className="sr-only" htmlFor="entry-plain-text">Entry content as plain text</label>
              <textarea id="entry-plain-text" value={sourceText} onChange={event => changeSource(event.target.value)} spellCheck
                rows={Math.min(40, Math.max(12, sourceText.split('\n').length + 2))}
                className="w-full border border-black/25 focus:border-black p-3 text-sm leading-relaxed font-mono-quiet focus:outline-none" />
            </div>
            {showPreview && <PlainTextPreview blocks={blocks} allEntries={allEntries} />}
          </div>
          {sourceProblem && <p role="alert" className="text-xs text-red-700">{sourceProblem}</p>}
          {!sourceProblem && sourceMissing.length > 0 && <p role="status" className="text-xs text-amber-800">
            Removed from the text: {sourceMissing.map(block => blockMarkerLabel(block)).join('; ')}. You will be asked to confirm before saving or switching back.
          </p>}
        </div> : <>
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
        </>}
      </div>
    </>
  );
}
