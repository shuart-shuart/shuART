import type { AnnotationAnchor, ContentBlock, Entry, NoteAnnotation } from '../types';
import { formattedBodyToHtml } from './bodyHtml';
import { htmlContentToText, sanitizeContentHtml } from './htmlContent';

export const supportsAnnotations = (type: Entry['type']) => type === 'note' || type === 'work' || type === 'project';

export const normalizeAnnotationText = (text: string) => text.replace(/\s+/g, ' ').trim();

/** Keep stored ISO dates machine-readable; use day–month order in labels. */
export function formatAnnotationDate(date: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) return date;
  const month = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][Number(match[2]) - 1];
  return month ? `${Number(match[3])} ${month} ${match[1]}` : date;
}

export function annotationPreviewHtml(block: ContentBlock, entries: Entry[] = []): string {
  if (block.type === 'text') return formattedBodyToHtml(block.content, entries);
  return block.type === 'html' ? sanitizeContentHtml(block.content) : '';
}

// Match DOM textContent, including text between adjacent inline formatting tags.
export function annotationBlockText(block: ContentBlock, entries: Entry[] = []): string {
  return normalizeAnnotationText(htmlContentToText(annotationPreviewHtml(block, entries).replace(/<[^>]*>/g, '')));
}

export function createAnnotationAnchor(blockId: string, text: string, start: number, end: number): AnnotationAnchor {
  const exact = normalizeAnnotationText(text.slice(start, end));
  if (!exact) throw new Error('Highlight a passage first.');
  const full = normalizeAnnotationText(text);
  // Whitespace at either edge of the selection must not shift the saved phrase.
  const leading = text.slice(start, end).match(/^\s*/)?.[0].length || 0;
  const position = text.slice(0, start + leading).replace(/\s+/g, ' ').replace(/^\s+/, '').length;
  if (full.slice(position, position + exact.length) !== exact) throw new Error('This selection could not be attached. Select the passage again.');
  return { blockId, exact, prefix: full.slice(Math.max(0, position - 48), position), suffix: full.slice(position + exact.length, position + exact.length + 48), start: position };
}

export function resolveAnnotationAnchor(anchor: AnnotationAnchor, text: string): number | null {
  const full = normalizeAnnotationText(text);
  const matches: number[] = [];
  if (!anchor.exact) return null;
  for (let at = full.indexOf(anchor.exact); at >= 0; at = full.indexOf(anchor.exact, at + 1)) matches.push(at);
  if (matches.length === 1) return matches[0];
  const contextual = matches.filter(at =>
    (anchor.prefix || anchor.suffix) &&
    (!anchor.prefix || full.slice(0, at).endsWith(anchor.prefix)) &&
    (!anchor.suffix || full.slice(at + anchor.exact.length).startsWith(anchor.suffix)));
  return contextual.length === 1 ? contextual[0] : null;
}

export function annotationIsAttached(note: NoteAnnotation, blocks: ContentBlock[], entries: Entry[] = []): boolean {
  if (note.placement === 'addition') return true;
  const block = blocks.find(item => item.id === note.anchor.blockId);
  return !!block && resolveAnnotationAnchor(note.anchor, annotationBlockText(block, entries)) !== null;
}

export function annotationValidationError(notes: NoteAnnotation[]): string | null {
  if (!Array.isArray(notes)) return 'Invalid annotations.';
  const ids = new Set<string>();
  for (const note of notes) {
    if (!note || typeof note.id !== 'string' || !note.id || ids.has(note.id)) return 'Annotations need unique IDs.';
    ids.add(note.id);
    if (typeof note.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(note.date)) return 'Choose a date for each annotation.';
    const parsed = new Date(note.date + 'T12:00:00Z');
    if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== note.date) return 'Choose a valid annotation date.';
    if (typeof note.text !== 'string' || !Array.isArray(note.images) || (!note.text.trim() && !note.images.length)) return 'Each annotation needs text or an image/GIF.';
    if (note.images.some(image => !image || typeof image.id !== 'string' || typeof image.url !== 'string' || !image.url)) return 'Invalid annotation image.';
    if (note.placement !== 'addition' && note.placement !== 'margin') return 'Invalid annotation placement.';
    if (note.placement === 'margin') {
      const a = note.anchor;
      if (!a || typeof a.blockId !== 'string' || !a.blockId || typeof a.exact !== 'string' || !a.exact.trim() || typeof a.prefix !== 'string' || typeof a.suffix !== 'string' || !Number.isInteger(a.start) || a.start < 0) return 'Attach each margin annotation to a passage.';
    }
  }
  return null;
}

export function localCalendarDate(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}



