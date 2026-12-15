import React, { useState } from 'react';
import type { ContentBlock, Entry, EntryImage, NoteAnnotation } from '../types';
import { annotationBlockText, annotationIsAttached, annotationPreviewHtml, resolveAnnotationAnchor } from '../services/annotations';
import { annotatedNoteRows, type NumberedAnnotation } from '../services/annotationRendering';
import { getEntryBlocks } from '../services/blockUtils';
import { parsedHtml } from '../services/glossary';
import { routePath } from '../services/routes';
import { useReducedMotion } from '../services/useReducedMotion';
import { imageSource } from '../services/imageVariants';
import { ArtworkImage } from './ArtworkImage';

export const annotationId = (id: string, mobile = false) => `annotation-${encodeURIComponent(id)}${mobile ? '-mobile' : ''}`;
export const annotationLink = (entry: Entry, id: string) => `${routePath('entry/' + entry.slug)}?annotation=${encodeURIComponent(id)}`;
export const annotationDate = (date: string) => new Date(date + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

export function noteAnnotationModel(entry: Entry, entries: Entry[]) {
  const blocks: ContentBlock[] = [...(entry.shortDescription ? [{ id: 'entry-short-description', type: 'text' as const, content: entry.shortDescription }] : []), ...getEntryBlocks(entry)];
  const annotations = entry.type === 'note' ? entry.annotations || [] : [];
  const attached = annotations.filter(note => note.placement === 'margin' && annotationIsAttached(note, blocks, entries));
  attached.sort((a, b) => {
    if (a.placement !== 'margin' || b.placement !== 'margin') return 0;
    const aBlock = blocks.findIndex(block => block.id === a.anchor.blockId);
    const bBlock = blocks.findIndex(block => block.id === b.anchor.blockId);
    return aBlock - bBlock || (resolveAnnotationAnchor(a.anchor, annotationBlockText(blocks[aBlock], entries)) || 0) - (resolveAnnotationAnchor(b.anchor, annotationBlockText(blocks[bBlock], entries)) || 0) || a.date.localeCompare(b.date) || a.id.localeCompare(b.id);
  });
  const margins: NumberedAnnotation[] = attached.map((note, index) => ({ note: note as NumberedAnnotation['note'], number: index + 1 }));
  const ids = new Set(attached.map(note => note.id));
  // Keep a detached annotation readable rather than silently losing its content.
  const additions = annotations.filter(note => !ids.has(note.id)).sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  return { annotations, margins, additions, latest: annotations.map(note => note.date).sort().at(-1) };
}

function AnnotationFigure({ image, onOpen, renderText }: { image: EntryImage; onOpen: (image: EntryImage) => void; renderText: (text: string) => React.ReactNode }) {
  const reduced = useReducedMotion();
  const [wantsPlay, setWantsPlay] = useState<boolean | null>(null);
  const gif = /\.gif(?:$|[?#])/i.test(image.url) || /^data:image\/gif;/i.test(image.url);
  const playing = gif && (wantsPlay ?? !reduced);
  const still = imageSource(image.url, true);
  const hasStill = still.src !== still.original;
  return <figure className="public-annotation-figure">
    {(!gif || playing || hasStill) ? <button type="button" className="public-annotation-image cursor-zoom-in" onClick={() => onOpen(image)} aria-label="Enlarge annotation image">
      {gif ? <img src={playing ? imageSource(image.url).original : still.src} alt={image.alt || image.caption || 'Annotation image'} loading="lazy" /> : <ArtworkImage src={image.url} alt={image.alt || image.caption || 'Annotation image'} loading="lazy" />}
    </button> : <div className="public-annotation-gif-placeholder" role="img" aria-label={image.alt || 'Paused GIF'}>GIF paused</div>}
    <div className="public-annotation-caption-row">{(image.caption || image.credit) && <figcaption>{image.caption && renderText(image.caption)}{image.caption && image.credit && ' · '}{image.credit && renderText(image.credit)}</figcaption>}{gif && <button type="button" className="public-annotation-pause" aria-pressed={playing} onClick={() => setWantsPlay(!playing)}>{playing ? 'Pause loop' : 'Play loop'}</button>}</div>
  </figure>;
}

export function AnnotationContent({ note, entry, number, mobile = false, onOpen, renderText }: { note: NoteAnnotation; entry: Entry; number?: number; mobile?: boolean; onOpen: (image: EntryImage) => void; renderText: (text: string) => React.ReactNode }) {
  return <div className="public-annotation-content" id={annotationId(note.id, mobile)} tabIndex={-1}>
    <div className="public-annotation-date">{number !== undefined && <span>{number} · </span>}<time dateTime={note.date}>{annotationDate(note.date)}</time><a href={annotationLink(entry, note.id)} data-note-reference={note.id} aria-label="Link to this annotation">#</a></div>
    {note.text && <div className="public-annotation-prose">{note.text.split(/\n\s*\n/).map((part, index) => <p key={index} className="whitespace-pre-line">{renderText(part)}</p>)}</div>}
    {note.images.map(image => <AnnotationFigure key={image.id} image={image} onOpen={onOpen} renderText={renderText} />)}
  </div>;
}

export function NoteTextBlock({ block, margins, entry, entries, renderTree, renderText, onOpen }: { block: ContentBlock; margins: NumberedAnnotation[]; entry: Entry; entries: Entry[]; renderTree: (node: React.ReactNode) => React.ReactNode; renderText: (text: string) => React.ReactNode; onOpen: (image: EntryImage) => void }) {
  const relevant = margins.filter(item => item.note.anchor.blockId === block.id);
  const tree = parsedHtml(annotationPreviewHtml(block, entries));
  const rows = annotatedNoteRows(tree, relevant, item => <sup className="public-annotation-reference"><a href={annotationLink(entry, item.note.id)} data-note-reference={item.note.id} aria-label={`Read annotation ${item.number}`}>{item.number}</a></sup>);
  return <div className={block.id === 'entry-short-description' ? 'public-note-lead' : 'public-note-text'}>
    {rows.map((row, index) => <section className="note-text-row" key={index}>
      <div className="note-text-main"><div className="html-content">{renderTree(row.content)}</div>
        {row.notes.map(item => <details key={item.note.id} className="public-annotation-mobile" data-mobile-note={item.note.id}>
          <summary>{item.number} · {annotationDate(item.note.date)}</summary>
          <AnnotationContent {...item} entry={entry} mobile onOpen={onOpen} renderText={renderText} />
        </details>)}
      </div>
      <aside className="public-annotation-margin">{row.notes.map(item => <AnnotationContent key={item.note.id} {...item} entry={entry} onOpen={onOpen} renderText={renderText} />)}</aside>
    </section>)}
  </div>;
}

export function NoteAdditions({ notes, entry, renderText, onOpen }: { notes: NoteAnnotation[]; entry: Entry; renderText: (text: string) => React.ReactNode; onOpen: (image: EntryImage) => void }) {
  if (!notes.length) return null;
  return <section className="public-note-additions" aria-label="Additions"><h2>Additions</h2>{notes.map(note => <article key={note.id}>
    {note.placement === 'margin' && <blockquote className="public-annotation-detached-quote">{note.anchor.exact}</blockquote>}
    <AnnotationContent note={note} entry={entry} onOpen={onOpen} renderText={renderText} />
  </article>)}</section>;
}

export function focusPublicAnnotation(id: string, smooth: boolean) {
  const mobile = window.matchMedia('(max-width: 859px)').matches;
  const target = mobile ? document.getElementById(annotationId(id, true)) || document.getElementById(annotationId(id)) : document.getElementById(annotationId(id));
  if (!target) return;
  const details = target.closest('details');
  if (details) details.open = true;
  target.focus({ preventScroll: true });
  target.scrollIntoView({ block: 'nearest', behavior: smooth && !window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'instant' });
}
