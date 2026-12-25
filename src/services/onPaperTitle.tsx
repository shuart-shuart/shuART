import React from 'react';

export const ON_PAPER_TITLE = '|      | on paper';
const titlePattern = /\|[\s\u200B-\u200D\uFEFF]*\|[ \t]*on paper/g;

/** Canonical stored spelling: two bars with exactly six ordinary spaces. */
export function normalizeOnPaperTitle(text: string): string {
  return text.replace(titlePattern, ON_PAPER_TITLE);
}

/** What screen readers, image descriptions, page titles and link previews say: just "on paper". */
export function onPaperSpoken(text: string): string {
  return text.replace(titlePattern, 'on paper');
}

/** Preserve the title's six spaces without changing whitespace elsewhere. The bars are hidden from screen readers. */
export function onPaperText(text: string): React.ReactNode {
  const parts = normalizeOnPaperTitle(text).split(/(\| {6}\| on paper)/g);
  if (parts.length === 1) return text;
  return parts.map((part, index) => index % 2
    ? <React.Fragment key={index}><span className="on-paper-mark" aria-hidden="true">{'|      |'}</span>{' on paper'}</React.Fragment>
    : part);
}
