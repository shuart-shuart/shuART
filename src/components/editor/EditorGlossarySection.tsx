import React from 'react';
import { X } from 'lucide-react';
import type { GlossaryRecord, Entry, Tag } from '../../types';
import { canonicalDestination, validateGlossary } from '../../services/glossary';

const cell = 'block w-full border border-black/20 bg-white p-2 text-sm focus:border-black';

/** Inline links as a table: phrases → destination, with pages to skip. */
export function EditorGlossarySection({ records, entries, tags, onChange }: { records: GlossaryRecord[]; entries: Entry[]; tags: Tag[]; onChange: (records: GlossaryRecord[]) => void }) {
  const published = entries.filter(e => e.status === 'published');
  const warnings = validateGlossary(records, published, tags).warnings
    .map(warning => records.reduce((text, record, i) => text.replace(`(${record.id})`, `(row ${i + 1})`), warning));
  const update = (index: number, patch: Partial<GlossaryRecord>) => onChange(records.map((r, i) => i === index ? { ...r, ...patch } : r));
  const pages = [{ value: 'about', label: 'About' }, ...published.map(e => ({ value: 'entry/' + e.slug, label: e.title }))];
  const pageLabel = (value: string) => pages.find(page => page.value === value)?.label || value;
  return (
    <section className="space-y-4" aria-label="Inline links">
      <p className="text-xs text-black/60">
        The first mention of a phrase in the bio, statement or an entry’s text becomes a link. Links you add by hand take priority.{' '}
        <a href="/glossary-report.html" target="_blank" rel="noopener noreferrer" className="underline decoration-dotted underline-offset-4">Page-by-page report ↗</a> (updates after publishing).
      </p>
      {!!warnings.length && <div role="status" className="space-y-1 border-l-2 border-amber-600 pl-3 text-xs">{warnings.map((w, i) => <p key={i}>{w}</p>)}</div>}
      <table className="w-full border-collapse text-left text-sm">
        <thead className="hidden font-mono-quiet text-[11px] text-black/60 sm:table-header-group">
          <tr><th className="w-[38%] pb-2 pr-3 font-normal">Phrases (one per line, any language)</th><th className="pb-2 pr-3 font-normal">Links to</th><th className="w-[22%] pb-2 pr-3 font-normal">Except on</th><th className="w-8 pb-2"><span className="sr-only">Remove</span></th></tr>
        </thead>
        <tbody>
          {records.map((record, index) => {
            const destination = canonicalDestination(record.destination, published, tags);
            const skipped = record.suppressedPages || [];
            return (
              <tr key={record.id} className="grid grid-cols-[minmax(0,1fr)_2rem] gap-2 border-t border-black/10 py-3 align-top sm:table-row">
                <td className="sm:py-3 sm:pr-3 sm:align-top">
                  <textarea aria-label={`Row ${index + 1} phrases`} className={cell} rows={Math.min(8, Math.max(2, record.aliases.length))} value={record.aliases.join('\n')} onChange={event => update(index, { aliases: event.target.value.split('\n') })} />
                </td>
                <td className="col-start-1 sm:py-3 sm:pr-3 sm:align-top">
                  <select aria-label={`Row ${index + 1} links to`} className={cell} value={destination || record.destination} onChange={event => update(index, { destination: event.target.value })}>
                    {!destination && <option value={record.destination}>{record.destination ? `Missing: ${record.destination}` : 'Choose…'}</option>}
                    <optgroup label="Subjects">{tags.map(tag => <option key={tag.id} value={'tag/' + tag.id}>{tag.label}</option>)}</optgroup>
                    <optgroup label="Published works and projects">{published.map(entry => <option key={entry.slug} value={'entry/' + entry.slug}>{entry.title}</option>)}</optgroup>
                  </select>
                </td>
                <td className="col-start-1 sm:py-3 sm:pr-3 sm:align-top">
                  <details className="text-xs">
                    <summary className="cursor-pointer py-2 underline decoration-dotted underline-offset-4">{skipped.length ? skipped.map(pageLabel).join(', ') : 'Every page'}</summary>
                    <fieldset className="mt-1 max-h-56 space-y-1.5 overflow-y-auto border border-black/10 bg-white p-2">
                      <legend className="sr-only">Pages where row {index + 1} is not linked</legend>
                      {pages.map(page => <label key={page.value} className="flex gap-2"><input type="checkbox" checked={skipped.includes(page.value)} onChange={event => update(index, { suppressedPages: event.target.checked ? [...skipped, page.value] : skipped.filter(p => p !== page.value) })} />{page.label}</label>)}
                    </fieldset>
                  </details>
                </td>
                <td className="col-start-2 row-start-1 sm:py-3 sm:align-top">
                  <button type="button" aria-label={`Remove row ${index + 1}`} title="Remove" className="p-2 text-black/55 hover:bg-black/5 hover:text-black" onClick={() => onChange(records.filter((_, i) => i !== index))}><X size={14} /></button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {!records.length && <p className="text-xs text-black/55">No inline links. Automatic linking is off.</p>}
      <button type="button" className="text-xs underline decoration-dotted underline-offset-4" onClick={() => onChange([...records, { id: crypto.randomUUID(), destination: '', aliases: [] }])}>Add row</button>
    </section>
  );
}
