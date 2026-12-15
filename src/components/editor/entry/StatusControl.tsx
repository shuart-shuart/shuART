import React from 'react';
import { toDateTimeLocal, fromDateTimeLocal, localTimeZoneName } from '../../../services/visibility';
import type { EntryEditorModel } from './useEntryEditor';

/** Draft / Published / Scheduled control with the schedule time, shown in the editor footer next to Save. */
export function StatusControl({ m }: { m: EntryEditorModel }) {
  const { status, setStatus, scheduleEnabled, setScheduleEnabled, publishAtInput, setPublishAtInput } = m;
  return (
    <fieldset className="space-y-3">
      <legend className="sr-only">Publication status</legend>
      <div className="flex flex-wrap items-center border border-black/20 text-xs font-mono-quiet w-fit" role="radiogroup" aria-label="Publication status">
        {([
          ['draft', 'Draft'],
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
          <input type="datetime-local" form="entry-editor-form" required value={publishAtInput} onChange={event => setPublishAtInput(event.target.value)}
            className="block mt-1 border border-black/20 focus:border-black px-3 py-2 text-sm text-black focus:outline-none" />
        </label>
        <p className="text-xs text-black/60 max-w-prose">
          {publishAtInput && fromDateTimeLocal(publishAtInput) && Date.parse(fromDateTimeLocal(publishAtInput)!) <= Date.now()
            ? 'This time has passed, so the entry goes live as soon as you publish.'
            : 'Hidden on the website until this time, then live within about 30 minutes. Readable in the public GitHub repository once you publish.'}
        </p>
      </div>}
      {status === 'published' && !scheduleEnabled && <p className="text-xs text-black/60">Goes live when you next press Publish to GitHub.</p>}
    </fieldset>
  );
}
