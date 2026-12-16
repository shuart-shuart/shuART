import React, { useState } from 'react';
import type { PresentationRecord } from '../../../types';
import { formattedTextToPlainText } from '../../../services/formatting';
import { FormattedField } from '../FormattedField';
import { RowActions, tableHead, tableInput } from './RowActions';
import type { EntryEditorModel } from './useEntryEditor';

const ACTIONS = ['shown', 'screened', 'presented', 'launched', 'commissioned', 'developed'] as const;
const ATTRIBUTIONS = ['curated', 'programmed', 'organised'] as const;
const plain = (text?: string) => formattedTextToPlainText(text || '').trim();

/** The record as one sentence, matching how the entry page writes it. */
export function historySentence(record: PresentationRecord): string {
  const event = plain(record.title) || plain(record.venue);
  const venueDetail = plain(record.title) ? plain(record.venue) : '';
  const details = [venueDetail, plain(record.location), plain(record.date)].filter(Boolean);
  if (!event && !details.length && !plain(record.curator)) return '';
  return `${record.action || 'presented'}${event ? ` at ${event}` : ''}${details.length ? ` (${details.join(', ')})` : ''}${plain(record.curator) ? `, ${record.attribution || 'curated'} by ${plain(record.curator)}` : ''}.`;
}

/** Wider screens: one line per record. Phones: fields stacked beside the row buttons. */
const ROW = 'grid-cols-[minmax(0,1fr)_auto] gap-x-2 gap-y-1.5 md:grid-cols-[7.5rem_minmax(0,1.3fr)_minmax(0,1.2fr)_minmax(0,0.8fr)_4.5rem_auto]';

/** Presentation history as a table: verb, event, venue, place, year. */
export function PresentationHistorySection({ m }: { m: EntryEditorModel }) {
  const { title, presentationHistory: records, handleAddPresentation, handleUpdatePresentation, handleRemovePresentation, handleMovePresentation, allEntries } = m;
  const [open, setOpen] = useState<Set<string>>(() => new Set());
  const toggle = (id: string) => setOpen(prev => { const next = new Set(prev); next.has(id) ? next.delete(id) : next.add(id); return next; });
  return (
    <section className="space-y-3 border-t border-black/10 pt-5" aria-label="Presentation history">
      <div>
        <h3 className="font-mono-quiet text-xs uppercase tracking-wider">Presentation history</h3>
        <p className="mt-1 text-xs text-black/60">Where the work has been shown. Each row becomes a sentence on the entry page, after “<span className="italic">{plain(title) || 'Title'}</span> was:”.</p>
      </div>
      {records.length > 0 && <div>
        <div className={`${ROW} hidden md:grid`} aria-hidden="true">
          <span className={tableHead}>The work was</span><span className={tableHead}>Exhibition / event</span><span className={tableHead}>Venue</span><span className={tableHead}>City, country</span><span className={tableHead}>Year</span><span className="w-[5.25rem]" />
        </div>
        {records.map((record, index) => {
          const update = (patch: Partial<PresentationRecord>) => handleUpdatePresentation(index, patch);
          const extras = [record.curator, record.link, record.note].filter(value => value?.trim()).length;
          const isOpen = open.has(record.id);
          const sentence = historySentence(record);
          return (
            <div key={record.id} role="group" aria-label={`History record ${index + 1}`} className="border-b border-black/10 py-2">
              <div className={`${ROW} grid items-start`}>
                <label className="block min-w-0"><span className="block pb-0.5 text-[10px] font-mono-quiet text-black/50 md:hidden">The work was</span><select aria-label={`History record ${index + 1} action`} className={tableInput} value={record.action || 'presented'} onChange={event => update({ action: event.target.value as PresentationRecord['action'] })}>
                  {ACTIONS.map(action => <option key={action} value={action}>{action}</option>)}
                </select></label>
                <label className="block min-w-0"><span className="block pb-0.5 text-[10px] font-mono-quiet text-black/50 md:hidden">Exhibition / event</span><input aria-label={`History record ${index + 1} exhibition or event`} className={tableInput} value={record.title} placeholder="Exhibition / event" onChange={event => update({ title: event.target.value })} /></label>
                <label className="block min-w-0"><span className="block pb-0.5 text-[10px] font-mono-quiet text-black/50 md:hidden">Venue</span><input aria-label={`History record ${index + 1} venue`} className={tableInput} value={record.venue} placeholder="Venue" onChange={event => update({ venue: event.target.value })} /></label>
                <label className="block min-w-0"><span className="block pb-0.5 text-[10px] font-mono-quiet text-black/50 md:hidden">City, country</span><input aria-label={`History record ${index + 1} location`} className={tableInput} value={record.location} placeholder="City, country" onChange={event => update({ location: event.target.value })} /></label>
                <label className="block min-w-0"><span className="block pb-0.5 text-[10px] font-mono-quiet text-black/50 md:hidden">Year</span><input aria-label={`History record ${index + 1} year`} className={tableInput} value={record.date} placeholder="Year" onChange={event => update({ date: event.target.value })} /></label>
                <div className="col-start-2 row-span-5 row-start-1 md:col-start-6 md:row-span-1"><RowActions index={index} count={records.length} name="history record" onMove={handleMovePresentation} onRemove={handleRemovePresentation} /></div>
              </div>
              <div className="mt-1.5 flex items-baseline justify-between gap-3 text-xs">
                <p className="min-w-0 text-black/55">{sentence ? <>→ {sentence}</> : <span className="italic">Fill in the event or venue.</span>}</p>
                <button type="button" aria-expanded={isOpen} onClick={() => toggle(record.id)} className="shrink-0 underline decoration-dotted underline-offset-4">
                  {isOpen ? 'Less' : `Curator, link, note${extras ? ` (${extras})` : ''}`}
                </button>
              </div>
              {isOpen && <div className="mt-3 grid gap-3 border-l-2 border-black/10 pl-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className={`block ${tableHead}`}>Curator / programmer / organiser
                    <input aria-label={`History record ${index + 1} curator`} className={`mt-1 ${tableInput}`} value={record.curator || ''} onChange={event => update({ curator: event.target.value })} />
                  </label>
                  {record.curator?.trim() && <label className={`block ${tableHead}`}>Written as
                    <select aria-label={`History record ${index + 1} attribution`} className={`mt-1 ${tableInput}`} value={record.attribution || 'curated'} onChange={event => update({ attribution: event.target.value as PresentationRecord['attribution'] })}>
                      {ATTRIBUTIONS.map(role => <option key={role} value={role}>{role} by</option>)}
                    </select>
                  </label>}
                </div>
                <label className={`block ${tableHead}`}>Link to the event (optional)
                  <input aria-label={`History record ${index + 1} link`} inputMode="url" className={`mt-1 ${tableInput}`} value={record.link || ''} placeholder="https://…" onChange={event => update({ link: event.target.value })} />
                </label>
                <div className="sm:col-span-2"><FormattedField label="Note (public, shown under the sentence)" value={record.note || ''} onChange={note => update({ note })} multiline rows={2} allEntries={allEntries} /></div>
              </div>}
            </div>
          );
        })}
      </div>}
      {records.length === 0 && <p className="text-xs text-black/45">No history yet.</p>}
      <button type="button" onClick={handleAddPresentation} className="text-xs underline decoration-dotted underline-offset-4">Add record</button>
    </section>
  );
}
