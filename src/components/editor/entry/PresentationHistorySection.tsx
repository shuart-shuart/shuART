import React from 'react';
import { PresentationRecord } from '../../../types';
import { FormattedField } from '../FormattedField';

import type { EntryEditorModel } from './useEntryEditor';

/** Provenance / presentation history records. */
export function PresentationHistorySection({ m }: { m: EntryEditorModel }) {
  const { title, type, date, presentationHistory, handleAddPresentation, handleUpdatePresentation, handleRemovePresentation, handleMovePresentation, allEntries } = m;
  return (
    <>
      <section className="space-y-4 pt-4 border-t border-black/10" aria-label="Provenance / Presentation History">
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-mono-quiet text-xs uppercase tracking-wider">Provenance / Presentation History</h3>
          <button type="button" onClick={handleAddPresentation} className="border border-black/30 px-3 py-1 text-xs">+ Add Record</button>
        </div>
        <p className="text-xs text-black/60">Records become sentences using the work title, action, event, venue, year, and attribution. Link the event using the URL below; names can also contain inline hyperlinks.</p>
        {presentationHistory.length === 0 && <p className="text-xs text-black/40">No history records added yet.</p>}
        {presentationHistory.map((record, index) => (
          <fieldset key={record.id} className="border border-black/15 p-4 space-y-3">
            <legend className="text-xs font-mono-quiet">History record {index + 1}</legend>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block text-xs">The work was
                <select aria-label={`History record ${index + 1} action`} value={record.action || 'presented'} onChange={e => handleUpdatePresentation(index, { action: e.target.value as PresentationRecord['action'] })} className="block w-full border border-black/20 p-2 mt-1 bg-white">
                  {['launched', 'commissioned', 'shown', 'screened', 'developed', 'presented'].map(action => <option key={action} value={action}>{action}</option>)}
                </select>
              </label>
              <label className="block text-xs">Attribution
                <select aria-label={`History record ${index + 1} attribution`} value={record.attribution || 'curated'} onChange={e => handleUpdatePresentation(index, { attribution: e.target.value as PresentationRecord['attribution'] })} className="block w-full border border-black/20 p-2 mt-1 bg-white">
                  {['curated', 'programmed', 'organised'].map(role => <option key={role} value={role}>{role} by</option>)}
                </select>
              </label>
              {([['title', 'Exhibition / Programme / Event'], ['venue', 'Venue / Institution'], ['location', 'Location'], ['date', 'Date / Year'], ['curator', 'Curator / Programmer / Organiser']] as const).map(([key, label]) => (
                <FormattedField key={key} label={label} value={record[key] || ''} onChange={value => handleUpdatePresentation(index, { [key]: value })} allEntries={allEntries} />
              ))}
              <label className="block text-xs">Link (optional)
                <input aria-label={`History record ${index + 1} link`} value={record.link || ''} onChange={e => handleUpdatePresentation(index, { link: e.target.value })} placeholder="https://…" className="block w-full border border-black/20 p-2 mt-1" />
              </label>
            </div>
            <FormattedField label="Note (public)" value={record.note || ''} onChange={value => handleUpdatePresentation(index, { note: value })} multiline allEntries={allEntries} />
            <div className="flex gap-4 text-xs">
              <button type="button" aria-label={`Move history record ${index + 1} up`} disabled={index === 0} onClick={() => handleMovePresentation(index, 'up')} className="disabled:opacity-30">↑ Up</button>
              <button type="button" aria-label={`Move history record ${index + 1} down`} disabled={index === presentationHistory.length - 1} onClick={() => handleMovePresentation(index, 'down')} className="disabled:opacity-30">↓ Down</button>
              <button type="button" onClick={() => handleRemovePresentation(index)} className="text-red-700">Remove Record {index + 1}</button>
            </div>
          </fieldset>
        ))}
      </section>

    </>
  );
}
