import type { AnnotationAnchor } from '../types';
import { createAnnotationAnchor } from './annotations';

/** Read a live DOM selection, including paragraph/root boundary selections. */
export function readAnnotationSelection(preview: HTMLElement, selection: Selection | null): AnnotationAnchor | null {
  if (!selection?.rangeCount || selection.isCollapsed) return null;
  const selected = selection.getRangeAt(0);
  const matches: AnnotationAnchor[] = [];
  for (const block of preview.querySelectorAll<HTMLElement>('[data-annotation-block]')) {
    if (!selected.intersectsNode(block)) continue;
    const bounds = preview.ownerDocument.createRange();
    bounds.selectNodeContents(block);
    const clipped = selected.cloneRange();
    // Range constants are numeric so this helper also works across windows.
    if (clipped.compareBoundaryPoints(0, bounds) < 0) clipped.setStart(bounds.startContainer, bounds.startOffset);
    if (clipped.compareBoundaryPoints(2, bounds) > 0) clipped.setEnd(bounds.endContainer, bounds.endOffset);
    if (!clipped.toString().trim()) continue;
    const before = bounds.cloneRange();
    before.setEnd(clipped.startContainer, clipped.startOffset);
    const start = before.toString().length;
    matches.push(createAnnotationAnchor(block.dataset.annotationBlock!, block.textContent || '', start, start + clipped.toString().length));
  }
  if (matches.length > 1) throw new Error('Highlight a passage within a single text block.');
  return matches[0] || null;
}

/** Touch handles and drags can finish after the pointer leaves the preview. */
export function watchAnnotationSelection(document: Document, capture: () => void): () => void {
  const events = ['selectionchange', 'pointerup', 'keyup'] as const;
  for (const name of events) document.addEventListener(name, capture);
  return () => { for (const name of events) document.removeEventListener(name, capture); };
}
