import React, { useEffect, useRef, useState } from 'react';

export type InsertKind = 'video' | 'bandcamp' | 'website' | 'html' | 'text';

const OPTIONS = [
  { id: 'images', label: 'Images…', hint: 'Choose files; they become a gallery' },
  { id: 'video', label: 'Video', hint: 'YouTube, Vimeo or Google Drive link' },
  { id: 'bandcamp', label: 'Bandcamp', hint: 'Cover art with a play button, and a title' },
  { id: 'pdf', label: 'Document (PDF)…', hint: 'Choose a PDF; it becomes a reader' },
  { id: 'website', label: 'Website', hint: 'Embedded page with an open link' },
  { id: 'html', label: 'HTML', hint: 'Your own HTML (tables, layouts)' },
  { id: 'text', label: 'Text', hint: 'A separate text block' },
] as const;

/** The Insert ▾ menu: media and blocks go where `where()` describes. */
export function InsertMenu({ label = 'Insert ▾', compact = false, where, onInsert, onImages, onPdf }: {
  label?: string; compact?: boolean; where: () => string;
  onInsert: (kind: InsertKind) => void; onImages: (files: File[]) => void; onPdf: (file: File | undefined) => void;
}) {
  const [open, setOpen] = useState(false);
  const [place, setPlace] = useState('');
  const root = useRef<HTMLDivElement>(null);
  const imageInput = useRef<HTMLInputElement>(null);
  const pdfInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    const esc = (event: KeyboardEvent) => { if (event.key === 'Escape') { event.stopPropagation(); event.preventDefault(); setOpen(false); } };
    document.addEventListener('pointerdown', close); document.addEventListener('keydown', esc, true);
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', esc, true); };
  }, [open]);
  const choose = (id: typeof OPTIONS[number]['id']) => {
    setOpen(false);
    if (id === 'images') imageInput.current?.click();
    else if (id === 'pdf') pdfInput.current?.click();
    else onInsert(id);
  };
  return (
    <div ref={root} className="relative shrink-0">
      {/* onMouseDown keeps the text cursor (and selection) where it is while the menu opens */}
      <button type="button" aria-haspopup="true" aria-expanded={open}
        onMouseDown={event => event.preventDefault()}
        onClick={() => { setPlace(where()); setOpen(value => !value); }}
        className={compact ? 'px-2 py-0.5 border border-black/20 bg-white text-[11px] font-mono-quiet text-black/70 hover:text-black hover:border-black whitespace-nowrap' : 'px-3 py-1.5 bg-black text-white text-xs font-mono-quiet hover:bg-black/85'}>{label}</button>
      {open && <div role="menu" aria-label="Insert into the entry" className="absolute right-0 mt-1 w-72 bg-white border border-black/20 shadow-lg z-20 py-1 text-xs">
        <p className="px-3 py-1.5 text-[11px] text-black/50 border-b border-black/10">Inserts {place}</p>
        {OPTIONS.map(option => <button key={option.id} type="button" role="menuitem" onMouseDown={event => event.preventDefault()} onClick={() => choose(option.id)}
          className="block w-full text-left px-3 py-1.5 hover:bg-black/5">
          <span className="font-medium">{option.label}</span> <span className="text-black/50">· {option.hint}</span>
        </button>)}
      </div>}
      <input ref={imageInput} type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" multiple className="hidden" aria-label="Choose images to insert"
        onChange={event => { const files = event.target.files ? Array.from(event.target.files) : []; event.target.value = ''; onImages(files); }} />
      <input ref={pdfInput} type="file" accept="application/pdf,.pdf" className="hidden" aria-label="Choose a PDF to insert"
        onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; onPdf(file); }} />
    </div>
  );
}
