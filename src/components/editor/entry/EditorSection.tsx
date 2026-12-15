import React from 'react';

export const ENTRY_SECTIONS = [
  { id: 'entry-section-details', label: 'Details' },
  { id: 'entry-section-content', label: 'Content' },
  { id: 'entry-section-credits', label: 'Credits & history' },
  { id: 'entry-section-connections', label: 'Connections' },
  { id: 'entry-section-notes', label: 'Review notes' },
] as const;

/** A collapsible part of the entry editor; jump links in the editor open and scroll to it. */
export function EditorSection({ id, title, summary, defaultOpen = true, children }: {
  id: string; title: string; summary?: string; defaultOpen?: boolean; children: React.ReactNode;
}) {
  return (
    <details id={id} open={defaultOpen} className="group border-t border-black/15 pt-3 scroll-mt-12">
      <summary className="flex cursor-pointer list-none items-baseline justify-between gap-3 py-1 [&::-webkit-details-marker]:hidden">
        <h3 className="font-mono-quiet text-xs uppercase tracking-wider text-black">{title}</h3>
        <span className="text-[11px] text-black/50">{summary}<span aria-hidden="true" className="ml-2 inline-block transition-transform group-open:rotate-180">▾</span></span>
      </summary>
      <div className="pt-3 space-y-5">{children}</div>
    </details>
  );
}

/** Sticky jump links at the top of the entry editor's scrolling body. */
export function SectionJumpLinks() {
  const jump = (id: string) => {
    const section = document.getElementById(id) as HTMLDetailsElement | null;
    if (!section) return;
    section.open = true;
    section.scrollIntoView({ behavior: 'smooth', block: 'start' });
    section.querySelector('summary')?.focus({ preventScroll: true });
  };
  return (
    <nav aria-label="Entry editor sections" className="sticky -top-5 sm:-top-6 z-10 -mx-5 sm:-mx-6 -mt-5 sm:-mt-6 mb-2 px-5 sm:px-6 py-2 bg-white/95 backdrop-blur border-b border-black/10 flex flex-wrap gap-x-4 gap-y-1 text-xs">
      {ENTRY_SECTIONS.map(section => <button key={section.id} type="button" onClick={() => jump(section.id)} className="text-black/60 hover:text-black hover:underline underline-offset-4">{section.label}</button>)}
    </nav>
  );
}
