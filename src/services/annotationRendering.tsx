import React from 'react';
import type { NoteAnnotation } from '../types';
import { resolveAnnotationAnchor } from './annotations';

export type MarginAnnotation = NoteAnnotation & { placement: 'margin' };
export interface NumberedAnnotation { note: MarginAnnotation; number: number }

export function renderedNodeText(node: React.ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(renderedNodeText).join('');
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) return renderedNodeText(node.props.children);
  return '';
}

/** Map normalized quote offsets back to the original rendered text nodes. */
export function annotationTextRange(text: string, note: MarginAnnotation): { start: number; end: number } | null {
  const at = resolveAnnotationAnchor(note.anchor, text);
  if (at === null) return null;
  const offsets: number[] = [];
  let whitespace: number | null = null;
  for (let index = 0; index < text.length; index++) {
    if (/\s/.test(text[index])) { if (offsets.length && whitespace === null) whitespace = index; continue; }
    if (whitespace !== null) { offsets.push(whitespace); whitespace = null; }
    offsets.push(index);
  }
  const end = at + note.anchor.exact.length - 1;
  return offsets[at] !== undefined && offsets[end] !== undefined ? { start: offsets[at], end: offsets[end] + 1 } : null;
}

export interface AnnotatedRow { content: React.ReactNode; notes: NumberedAnnotation[] }

/** Keep authored links/formatting intact, including quotes spanning inline tags. */
export function annotatedNoteRows(nodes: React.ReactNode, annotations: NumberedAnnotation[], reference: (annotation: NumberedAnnotation) => React.ReactNode): AnnotatedRow[] {
  const fullText = renderedNodeText(nodes);
  const ranges = annotations.flatMap(annotation => {
    const range = annotationTextRange(fullText, annotation.note);
    return range ? [{ ...range, annotation }] : [];
  });
  let offset = 0;
  const transform = (node: React.ReactNode, deferred?: NumberedAnnotation[]): React.ReactNode => {
    if (typeof node === 'string' || typeof node === 'number') {
      const text = String(node), start = offset, end = start + text.length;
      offset = end;
      const cuts = [...new Set([start, end, ...ranges.flatMap(range => [range.start, range.end]).filter(at => at > start && at < end)])].sort((a, b) => a - b);
      return cuts.slice(0, -1).map((at, index) => {
        const next = cuts[index + 1];
        const active = ranges.filter(range => range.start < next && range.end > at);
        const value = text.slice(at - start, next - start);
        const ending = ranges.filter(range => range.end === next).map(range => range.annotation);
        if (deferred) deferred.push(...ending);
        return <React.Fragment key={at}>{active.length ? <span className="note-passage">{value}</span> : value}{!deferred && ending.map(item => <React.Fragment key={item.note.id}>{reference(item)}</React.Fragment>)}</React.Fragment>;
      });
    }
    if (Array.isArray(node)) return node.map((child, index) => <React.Fragment key={index}>{transform(child, deferred)}</React.Fragment>);
    if (!React.isValidElement<{ children?: React.ReactNode }>(node)) return node;
    const interactive = node.type === 'a' || node.type === 'button' || node.type === 'summary';
    // Place the reference after an authored link, never inside another anchor.
    const queue = deferred || (interactive ? [] : undefined);
    const content = node.props.children === undefined ? node : React.cloneElement(node, {}, transform(node.props.children, queue));
    return !deferred && queue ? <>{content}{queue.map(item => <React.Fragment key={item.note.id}>{reference(item)}</React.Fragment>)}</> : content;
  };
  const children = Array.isArray(nodes) ? nodes : [nodes];
  return children.flatMap(node => {
    const start = offset;
    const content = transform(node);
    const end = offset;
    if (!renderedNodeText(node).trim() && (typeof node === 'string' || node == null)) return [];
    return [{ content, notes: ranges.filter(range => range.end > start && range.end <= end).map(range => range.annotation) }];
  });
}
