import React, { useEffect, useRef } from 'react';
import type { Entry, Tag } from '../../../types';
import type { GlossaryRecord } from '../../../types';
import { EntryDetail } from '../../EntryDetail';
import { isPubliclyVisible } from '../../../services/visibility';

const noop = () => {};

/** The entry as visitors will see it, including unsaved edits. Esc or the button returns to editing. */
export function EntryPreview({ entry, allEntries, tags, glossary, onClose }: {
  entry: Entry; allEntries: Entry[]; tags: Tag[]; glossary?: GlossaryRecord[]; onClose: () => void;
}) {
  const back = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    back.current?.focus();
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); onClose(); } };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [onClose]);
  // Connections and links resolve against what visitors can see, plus this entry.
  const visible = [entry, ...allEntries.filter(item => item.id !== entry.id && isPubliclyVisible(item))];
  return (
    <div role="dialog" aria-modal="true" aria-label={`Preview of ${entry.title || 'entry'}`} className="fixed inset-0 z-[60] overflow-y-auto bg-white">
      <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 border-b border-black/15 bg-amber-50/95 px-5 py-2 text-xs backdrop-blur">
        <span><strong>Preview</strong> · as visitors will see it{entry.status === 'draft' ? ' once published' : ''}. Changes are not saved yet.</span>
        <button ref={back} type="button" onClick={onClose} className="border border-black/30 bg-white px-3 py-1 hover:border-black">← Back to editing</button>
      </div>
      <div data-public-site="true">
        <main className="public-content">
          <EntryDetail entry={entry} allEntries={visible} tags={tags} glossary={glossary}
            onSelectEntry={noop} onFilterBySubject={noop} onSelectTag={noop} onNavigateBack={onClose}
            onRandomWander={noop} showWander={false} isEditorLoggedIn={false} onEditEntry={noop} />
        </main>
      </div>
    </div>
  );
}
