import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { AnnotationAnchor, ContentBlock, Entry, EntryImage, NoteAnnotation } from '../../types';
import { annotationIsAttached, annotationPreviewHtml, annotationValidationError, localCalendarDate, formatAnnotationDate } from '../../services/annotations';
import { readAnnotationSelection, watchAnnotationSelection } from '../../services/annotationSelection';
import { uploadEntryImageToStorage } from '../../services/mediaUploads';
import { FormattedField } from './FormattedField';
import { renderFormattedText } from '../../services/formatting';

interface Props {
  title: string;
  entryId: string;
  blocks: ContentBlock[];
  entries: Entry[];
  annotations: NoteAnnotation[];
  onChange: (annotations: NoteAnnotation[]) => void;
  onPendingChange: (pending: boolean) => void;
  footerTarget?: HTMLElement | null;
  active?: boolean;
  inline?: boolean;
}

export function NoteAnnotationsEditor({ title, entryId, blocks, entries, annotations, onChange, onPendingChange, footerTarget, active = true, inline = false }: Props) {
  const id = useId();
  const preview = useRef<HTMLDivElement>(null);
  const composer = useRef<HTMLDivElement>(null);
  const selectedRef = useRef<AnnotationAnchor | null>(null);
  const [selected, setSelected] = useState<AnnotationAnchor | null>(null);
  const [draft, setDraft] = useState<NoteAnnotation | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const sorted = [...annotations].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));

  useEffect(() => { onPendingChange(!!draft || uploading); }, [draft, uploading, onPendingChange]);

  const captureSelection = useCallback(() => {
    if (!preview.current) return null;
    try {
      const anchor = readAnnotationSelection(preview.current, window.getSelection());
      if (!anchor) return null;
      selectedRef.current = anchor;
      setSelected(anchor); setError('');
      setMessage('Passage selected. Add an annotation or attach an existing annotation to it.');
      return anchor;
    } catch (err) {
      selectedRef.current = null; setSelected(null); setError((err as Error).message);
      return null;
    }
  }, []);

  useEffect(() => watchAnnotationSelection(document, captureSelection), [captureSelection]);
  const selectionSource = blocks.filter(block => block.type === 'text' || block.type === 'html').map(block => `${block.id}:${block.content}`).join('\n');
  useEffect(() => { selectedRef.current = null; setSelected(null); }, [selectionSource]);

  function preserveSelection(event: React.PointerEvent<HTMLButtonElement>) {
    captureSelection();
    if (event.pointerType === 'mouse') event.preventDefault();
  }

  function open(placement: 'margin' | 'addition', existing?: NoteAnnotation) {
    if (draft) { setError('Add or cancel the open annotation before starting another.'); return; }
    const anchor = placement === 'margin' && !existing ? captureSelection() || selectedRef.current : null;
    if (placement === 'margin' && !existing && !anchor) { setMessage('Highlight a passage in the completed text, then use the annotation button beside Save.'); preview.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); return; }
    setError(''); setMessage('');
    const base = { id: crypto.randomUUID(), date: localCalendarDate(), text: '', images: [] };
    setDraft(existing ? { ...existing, images: existing.images.map(image => ({ ...image })) } : placement === 'margin' ? { ...base, placement, anchor: anchor! } : { ...base, placement });
    requestAnimationFrame(() => composer.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
  }

  async function upload(event: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files || []);
    event.target.value = '';
    if (!files.length || !draft) return;
    setUploading(true); setError('');
    try {
      // Stage all files before updating the composer; failed batches leave it unchanged.
      const images: EntryImage[] = [];
      for (const file of files) {
        if (!file.type.startsWith('image/')) throw new Error('Choose an image or GIF.');
        images.push(await uploadEntryImageToStorage(file, entryId));
      }
      setDraft(current => current ? { ...current, images: [...current.images, ...images] } : current);
    } catch (err) { setError((err as Error).message); }
    finally { setUploading(false); }
  }

  function saveAnnotation() {
    if (!draft || uploading) return;
    const invalid = annotationValidationError([draft]);
    if (invalid) { setError(invalid); return; }
    const saved = { ...draft, text: draft.text.trim() };
    onChange(annotations.some(note => note.id === saved.id) ? annotations.map(note => note.id === saved.id ? saved : note) : [...annotations, saved]);
    setDraft(null); onPendingChange(false); selectedRef.current = null; setSelected(null); setError('');
    setMessage(saved.placement === 'addition' ? 'Addition added beneath the entry. Save the entry to keep it in your browser draft.' : 'Annotation added. Save the entry to keep it in your browser draft.');
    requestAnimationFrame(() => document.getElementById(`${id}-${saved.id}`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
  }

  const renderNote = (note: NoteAnnotation) => <article key={note.id} id={`${id}-${note.id}`} className="note-annotation-card">
    <p className="note-annotation-date">{note.placement === 'margin' ? inline ? 'Annotation' : 'Margin' : 'Addition'} · <time dateTime={note.date}>{formatAnnotationDate(note.date)}</time></p>
    {note.placement === 'margin' && <blockquote>{note.anchor.exact}</blockquote>}
    {!annotationIsAttached(note, blocks, entries) && <p role="status" className="text-amber-800">Passage changed or removed. Highlight its new location, then choose Reattach; or move this annotation to Additions.</p>}
    {note.text && <div className="note-annotation-text whitespace-pre-wrap">{renderFormattedText(note.text, { allEntries: entries })}</div>}
    {note.images.map(image => <figure key={image.id}><img src={image.url} alt={image.alt || image.caption || 'Annotation image'} loading="lazy" />{image.caption && <figcaption>{image.caption}</figcaption>}</figure>)}
    <div className="note-annotation-actions">
      <button type="button" disabled={!!draft} onClick={() => open(note.placement, note)}>Edit</button>
      {note.placement === 'margin' && <>
        <button type="button" disabled={!selected || !!draft} onPointerDown={preserveSelection} onClick={() => { onChange(annotations.map(item => item.id === note.id ? { ...note, anchor: selected! } : item)); setMessage('Annotation reattached.'); }}>Reattach to selected passage</button>
        <button type="button" disabled={!!draft} onClick={() => { const { anchor, ...rest } = note; onChange(annotations.map(item => item.id === note.id ? { ...rest, placement: 'addition' } : item)); }}>Move to Additions</button>
      </>}
      <button type="button" disabled={!!draft} onClick={() => onChange(annotations.filter(item => item.id !== note.id))}>Delete</button>
    </div>
  </article>;

  const controls = active && <div className="annotation-footer-controls">
    {selected && !draft && <p className="note-annotation-selection" title={selected.exact}>Selected: “{selected.exact}”</p>}
    {message && <p role="status">{message}</p>}
    {error && <p role="alert" className="text-red-800">{error}</p>}
    {draft ? <>
      <p className="text-black/60">Add or cancel this annotation before saving the entry.</p>
      <div className="note-annotation-actions"><button type="button" disabled={uploading} onClick={() => { setDraft(null); onPendingChange(false); setError(''); }}>Cancel annotation</button><button type="button" disabled={uploading} onClick={saveAnnotation}>{annotations.some(note => note.id === draft.id) ? 'Update annotation' : draft.placement === 'addition' ? 'Add addition' : 'Add annotation'}</button></div>
    </> : <div className="note-annotation-actions"><button type="button" disabled={!selected} onPointerDown={preserveSelection} onClick={() => open('margin')}>{inline ? 'Add annotation' : 'Add margin annotation'}</button><button type="button" onClick={() => open('addition')}>Add addition</button></div>}
  </div>;
  const composerPanel = draft && <div ref={composer} className="note-annotation-composer" aria-label="Annotation composer">
      <h3>{annotations.some(note => note.id === draft.id) ? 'Edit' : 'New'} {draft.placement === 'margin' ? inline ? 'annotation' : 'margin annotation' : 'addition'}</h3>
      {draft.placement === 'margin' && <blockquote>{draft.anchor.exact}</blockquote>}
      <label htmlFor={`${id}-date`}>Date</label><input id={`${id}-date`} type="date" value={draft.date} onChange={event => setDraft({ ...draft, date: event.target.value })} />
      <FormattedField label="Annotation text (optional)" value={draft.text} onChange={text => setDraft({ ...draft, text })} multiline basicFormatting allEntries={entries} />
      <label htmlFor={`${id}-media`}>Images / GIFs (optional, up to 2 MB each)</label><input id={`${id}-media`} type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" multiple disabled={uploading} onChange={upload} />
      {uploading && <p role="status">Preparing media…</p>}
      {draft.images.map(image => <figure key={image.id}><img src={image.url} alt={image.alt || 'Selected annotation media'} />
        <label>Caption<input value={image.caption || ''} onChange={event => setDraft({ ...draft, images: draft.images.map(item => item.id === image.id ? { ...item, caption: event.target.value } : item) })} /></label>
        <label>Image description<input value={image.alt || ''} onChange={event => setDraft({ ...draft, images: draft.images.map(item => item.id === image.id ? { ...item, alt: event.target.value } : item) })} /></label>
        <button type="button" disabled={uploading} onClick={() => setDraft({ ...draft, images: draft.images.filter(item => item.id !== image.id) })}>Remove image</button>
      </figure>)}
    </div>;

  return <div className={`note-annotations-editor${inline ? ' inline-annotations-editor' : ''}`}>
    <div className="note-annotation-toolbar">
      <p>Highlight a passage in the completed text, then use the annotation buttons beside Save. {inline ? 'Annotations expand beneath the passage on all screen sizes.' : 'Margin annotations appear alongside the text on desktop.'} Additions appear below the entry.</p>
    </div>
    <div className="note-annotation-columns">
      <div><h3 className="font-editorial text-2xl">{title || 'Untitled entry'}</h3>
        <div ref={preview} tabIndex={0} aria-label="Completed entry text — highlight a passage to annotate" onMouseUp={captureSelection} onTouchEnd={captureSelection} onKeyUp={captureSelection} onClick={event => { if ((event.target as Element).closest('a')) event.preventDefault(); }}>
          {blocks.map(block => block.type === 'text' || block.type === 'html'
            ? <div key={block.id} data-annotation-block={block.id} className="html-content note-annotation-preview" dangerouslySetInnerHTML={{ __html: annotationPreviewHtml(block, entries) }} />
            : block.type === 'image_gallery' ? <div key={block.id}>{block.images.map(image => <figure key={image.id}><img src={image.url} alt={image.alt || image.caption || ''} />{image.caption && <figcaption>{image.caption}</figcaption>}</figure>)}</div>
            : <p key={block.id} className="text-black/60">[{block.type.replaceAll('_', ' ')} block]</p>)}
        </div>
        {!blocks.some(block => block.type === 'text' || block.type === 'html') && <p>Add a text or HTML block in Content before attaching a margin annotation.</p>}
        <section aria-label="Additions beneath the entry"><h3 className="font-editorial text-xl mt-8">Additions</h3>{sorted.filter(note => note.placement === 'addition').map(renderNote)}</section>
      </div>
      <aside aria-label={inline ? 'Passage annotations' : 'Margin annotations'}><h3 className="font-editorial text-xl">{inline ? 'Passage annotations' : 'Margin annotations'}</h3>{sorted.filter(note => note.placement === 'margin').map(renderNote)}{!annotations.some(note => note.placement === 'margin') && <p>No annotations yet.</p>}</aside>
    </div>
    {composerPanel}
    {footerTarget ? createPortal(controls, footerTarget) : controls}
  </div>;
}


