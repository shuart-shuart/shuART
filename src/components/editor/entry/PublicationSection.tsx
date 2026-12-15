import React from 'react';


import type { EntryEditorModel } from './useEntryEditor';

/** Section 4: private review notes (status lives in the editor footer, next to Save). */
export function PublicationSection({ m }: { m: EntryEditorModel }) {
  const { type, status, setStatus, scheduleEnabled, setScheduleEnabled, publishAtInput, setPublishAtInput, notesForArtist, setNotesForArtist } = m;
  return (
    <>
      {/* Section 4: Publishing & Private Notes */}
      <div className="space-y-4 pt-4 border-t border-black/10">
        <h3 className="font-mono-quiet text-xs uppercase tracking-wider text-black border-b border-black/10 pb-1">
          4. Review notes
        </h3>


        <div className="space-y-1">
          <label className="block text-xs font-mono-quiet text-black/60">
            Review notes (browser draft and export backup only)
          </label>
          <input
            type="text"
            value={notesForArtist}
            onChange={(e) => setNotesForArtist(e.target.value)}
            placeholder="e.g. Check page dimension against original archive, verify translation"
            className="w-full border border-black/20 focus:border-black px-3 py-1.5 text-xs text-black focus:outline-none font-mono-quiet"
          />
        </div>
      </div>
    </>
  );
}
