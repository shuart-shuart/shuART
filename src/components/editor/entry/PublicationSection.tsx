import React from 'react';

import { toDateTimeLocal, fromDateTimeLocal, localTimeZoneName } from '../../../services/visibility';

import type { EntryEditorModel } from './useEntryEditor';

/** Section 4: draft / published / scheduled status and private review notes. */
export function PublicationSection({ m }: { m: EntryEditorModel }) {
  const { type, status, setStatus, scheduleEnabled, setScheduleEnabled, publishAtInput, setPublishAtInput, notesForArtist, setNotesForArtist } = m;
  return (
    <>
      {/* Section 4: Publishing & Private Notes */}
      <div className="space-y-4 pt-4 border-t border-black/10">
        <h3 className="font-mono-quiet text-xs uppercase tracking-wider text-black border-b border-black/10 pb-1">
          4. Publication & Review
        </h3>

        <fieldset className="space-y-3">
          <legend className="text-xs font-mono-quiet text-black/60 mb-2">Publication status</legend>
          <div className="flex flex-wrap items-center border border-black/20 text-xs font-mono-quiet w-fit" role="radiogroup" aria-label="Publication status">
            {([
              ['draft', 'Draft (only in this browser)'],
              ['now', 'Published'],
              ['schedule', 'Scheduled'],
            ] as const).map(([mode, label], i) => {
              const active = mode === 'draft' ? status === 'draft' : status === 'published' && (mode === 'schedule') === scheduleEnabled;
              return <button key={mode} type="button" role="radio" aria-checked={active}
                onClick={() => {
                  if (mode === 'draft') { setStatus('draft'); return; }
                  setStatus('published'); setScheduleEnabled(mode === 'schedule');
                  if (mode === 'schedule' && !publishAtInput) {
                    const next = new Date(Date.now() + 24 * 60 * 60 * 1000); next.setMinutes(0, 0, 0);
                    setPublishAtInput(toDateTimeLocal(next.toISOString()));
                  }
                }}
                className={`px-3 py-1 transition-colors ${i ? 'border-l border-black/20' : ''} ${active ? 'bg-black text-white' : 'text-black/60 hover:text-black'}`}>
                {label}
              </button>;
            })}
          </div>
          {status === 'published' && scheduleEnabled && <div className="space-y-1">
            <label className="block text-xs font-mono-quiet text-black/60">
              Goes live on ({localTimeZoneName()})
              <input type="datetime-local" required value={publishAtInput} onChange={event => setPublishAtInput(event.target.value)}
                className="block mt-1 border border-black/20 focus:border-black px-3 py-2 text-sm text-black focus:outline-none" />
            </label>
            <p className="text-xs text-black/60 max-w-prose">
              {publishAtInput && fromDateTimeLocal(publishAtInput) && Date.parse(fromDateTimeLocal(publishAtInput)!) <= Date.now()
                ? 'This time has passed, so the entry goes live as soon as you publish.'
                : 'Publish to GitHub as usual. The entry stays hidden on the website until this time; the site rebuilds automatically within about 30 minutes after it. It is visible in the public GitHub repository from the moment you publish.'}
            </p>
          </div>}
          {status === 'published' && !scheduleEnabled && <p className="text-xs text-black/60">Goes live when you next press Publish to GitHub.</p>}
        </fieldset>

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
