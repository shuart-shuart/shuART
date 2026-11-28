import React, { useLayoutEffect, useRef, useState } from 'react';
import type { Tag } from '../types';

interface Props {
  subjects: Tag[];
  entryTitle: string;
  entrySlug: string;
  onSubjectClick: (event: React.MouseEvent<HTMLAnchorElement>, tag: Tag) => void;
  onEntryClick: (event: React.MouseEvent<HTMLAnchorElement>) => void;
}

/** Keep complete, independently focusable subject links within two text lines. */
export function IndexCardSubjects({ subjects, entryTitle, entrySlug, onSubjectClick, onEntryClick }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(subjects.length);
  const [revision, setRevision] = useState(0);
  const signature = subjects.map(tag => `${tag.id}:${tag.label}`).join('|');

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    let width = element.getBoundingClientRect().width;
    const reset = () => { setVisible(subjects.length); setRevision(value => value + 1); };
    reset();
    const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(() => {
      const next = element.getBoundingClientRect().width;
      if (Math.abs(next - width) > .5) { width = next; reset(); }
    });
    observer?.observe(element);
    document.fonts?.addEventListener('loadingdone', reset);
    return () => { observer?.disconnect(); document.fonts?.removeEventListener('loadingdone', reset); };
  }, [signature, subjects.length]);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element || visible === 0) return;
    // 18px text lines plus a 6px row gap. Never clip a focusable link mid-line.
    const top = element.getBoundingClientRect().top;
    const bottom = Math.max(top, ...Array.from(element.children).map(child => child.getBoundingClientRect().bottom));
    if (bottom - top > 42.5) setVisible(count => Math.max(0, count - 1));
  }, [visible, signature, revision]);

  return <div ref={ref} className="index-card-subjects flex flex-wrap items-baseline gap-x-3 gap-y-1.5 min-w-0 text-xs leading-[18px] max-h-[42px] overflow-hidden">
    {subjects.slice(0, visible).map(tag => <a key={tag.id} href={`#tag/${tag.id}`}
      onClick={event => onSubjectClick(event, tag)}
      className="max-w-full text-black/65 underline decoration-dotted underline-offset-4 hover:text-black focus-visible:text-black [overflow-wrap:normal]">
      {tag.label}
    </a>)}
    {visible < subjects.length && <a href={`#entry/${entrySlug}`} onClick={onEntryClick}
      aria-label={`View all ${subjects.length} subjects for ${entryTitle}`}
      className="shrink-0 hover:text-black focus-visible:underline">+{subjects.length - visible}</a>}
  </div>;
}
