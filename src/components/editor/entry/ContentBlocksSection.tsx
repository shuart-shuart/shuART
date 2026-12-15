import React, { useEffect, useRef, useState } from 'react';

import { BlockEditorItem } from '../BlockEditorItem';

import type { EntryEditorModel } from './useEntryEditor';

const INSERT_OPTIONS = [
  { id: 'images', label: 'Images…', hint: 'Choose files; they become a gallery' },
  { id: 'video', label: 'Video', hint: 'YouTube, Vimeo or Google Drive link' },
  { id: 'pdf', label: 'Document (PDF)…', hint: 'Choose a PDF; it becomes a reader' },
  { id: 'website', label: 'Website', hint: 'Embedded page with an open link' },
  { id: 'html', label: 'HTML', hint: 'Your own HTML (tables, layouts)' },
  { id: 'text', label: 'Text', hint: 'A separate text block' },
] as const;

/** Section 2: the entry's content. Insert drops media where the cursor is in the text. */
export function ContentBlocksSection({ m }: { m: EntryEditorModel }) {
  const { targetId, allEntries, blocks, handleAddBlock, handleUpdateBlock, handleMoveBlock, handleRemoveBlock, rememberCursor, cursorDescription, insertStatus, insertImages, insertPdf } = m;
  const [menuOpen, setMenuOpen] = useState(false);
  const [where, setWhere] = useState('');
  const menu = useRef<HTMLDivElement>(null);
  const imageInput = useRef<HTMLInputElement>(null);
  const pdfInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!menuOpen) return;
    const close = (event: PointerEvent) => { if (!menu.current?.contains(event.target as Node)) setMenuOpen(false); };
    const esc = (event: KeyboardEvent) => { if (event.key === 'Escape') { event.stopPropagation(); event.preventDefault(); setMenuOpen(false); } };
    document.addEventListener('pointerdown', close); document.addEventListener('keydown', esc, true);
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', esc, true); };
  }, [menuOpen]);
  const choose = (id: typeof INSERT_OPTIONS[number]['id']) => {
    setMenuOpen(false);
    if (id === 'images') imageInput.current?.click();
    else if (id === 'pdf') pdfInput.current?.click();
    else handleAddBlock(id === 'video' ? 'video' : id === 'website' ? 'website' : id === 'html' ? 'html' : 'text');
  };
  return (
    <>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/10 pb-2">
          <p className="text-[11px] text-black/60 font-sans max-w-md">
            Write in the text, then use <strong>Insert</strong> to add images, video, a PDF, a website or HTML where your cursor is. Text before and after stays in place.
          </p>
          <div ref={menu} className="relative shrink-0">
            {/* onMouseDown keeps the text cursor (and selection) where it is while the menu opens */}
            <button type="button" aria-haspopup="true" aria-expanded={menuOpen}
              onMouseDown={event => event.preventDefault()}
              onClick={() => { setWhere(cursorDescription()); setMenuOpen(open => !open); }}
              className="px-3 py-1.5 bg-black text-white text-xs font-mono-quiet hover:bg-black/85">Insert ▾</button>
            {menuOpen && <div role="menu" aria-label="Insert into the entry" className="absolute right-0 mt-1 w-72 bg-white border border-black/20 shadow-lg z-20 py-1 text-xs">
              <p className="px-3 py-1.5 text-[11px] text-black/50 border-b border-black/10">Inserts {where}</p>
              {INSERT_OPTIONS.map(option => <button key={option.id} type="button" role="menuitem" onMouseDown={event => event.preventDefault()} onClick={() => choose(option.id)}
                className="block w-full text-left px-3 py-1.5 hover:bg-black/5">
                <span className="font-medium">{option.label}</span> <span className="text-black/50">· {option.hint}</span>
              </button>)}
            </div>}
            <input ref={imageInput} type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" multiple className="hidden" aria-label="Choose images to insert"
              onChange={event => { const files = event.target.files ? Array.from(event.target.files) : []; event.target.value = ''; insertImages(files); }} />
            <input ref={pdfInput} type="file" accept="application/pdf,.pdf" className="hidden" aria-label="Choose a PDF to insert"
              onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; insertPdf(file); }} />
          </div>
        </div>
        {insertStatus && <p role="status" className="text-xs font-mono-quiet text-black/70">{insertStatus}</p>}

        {/* Blocks; caret moves in body text are remembered so Insert knows where to go. */}
        <div className="space-y-6" onFocusCapture={rememberCursor} onSelectCapture={rememberCursor} onKeyUpCapture={rememberCursor} onClickCapture={rememberCursor}>
          {blocks.map((block, index) => (
            <div key={block.id} data-block-id={block.id}>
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
