import React, { useEffect, useRef, useState } from 'react';
import { useStudio } from './StudioSession';
import {
  APPS_MEMORY,
  buildAppsMemory,
  callKey,
  columns,
  importLegacy,
  parseCalls,
  restoreAppsMemory,
  startWork,
  type Work,
} from './portfolio/applications';
import { connectRead, fileId, headers } from './portfolio/drive';
import { DriveError, MemoryConflict, findMemory, readMemory, readWorkbook, writeMemory } from './portfolio/memory';
import { table } from './portfolio/workbook';
const field = 'block border border-black/25 p-2 w-full text-sm';
const button = 'border border-black px-3 py-2 text-sm disabled:opacity-40';
export function StudioApplications() {
  const studio = useStudio()!;
  const { calls, setCalls, works, setWorks, apps, setApps } = studio;
  const [trackerLink, setTrackerLink] = useState(''),
    [status, setStatus] = useState('');
  const [index, setIndex] = useState(-1),
    [busy, setBusy] = useState(false);
  // A call that was looked at but not edited yet; it is saved only once something changes.
  const [fresh, setFresh] = useState<Record<string, Work>>({});
  const call = calls[index];
  const key = call ? callKey(call) : '';
  const work = key ? works[key] || fresh[key] : undefined;
  const update = (patch: Partial<Work>) => setWorks((old) => ({ ...old, [key]: { ...(old[key] || fresh[key]), ...patch } }));
  const duplicate = (c: string[]) => calls.filter((x) => callKey(x) === callKey(c)).length > 1;

  /** One click per visit: sign in, read Open Calls from the tracker, restore your saved applications. */
  async function openFromDrive() {
    if (
      Object.keys(works).length &&
      apps.state !== 'saved' &&
      !confirm('Opening from Drive replaces the applications on this page with what is saved in Drive. Changes here that are not saved will be lost. Continue?')
    )
      return;
    setBusy(true);
    try {
      setStatus('Opening from Google Drive…');
      const token = await connectRead();
      const memoryId = await findMemory(token, APPS_MEMORY.name);
      const read = memoryId ? await readMemory(token, memoryId) : { text: '', version: '' };
      const restored = read.text ? restoreAppsMemory(read.text) : undefined;
      let typed = '';
      try {
        typed = trackerLink.trim() ? fileId(trackerLink) : '';
      } catch {
        setStatus('That tracker link is not a Google Sheets or Drive file link.');
        return;
      }
      const trackerId = typed || apps.trackerId || restored?.trackerId || '';
      if (!trackerId) {
        setApps((a) => ({ ...a, token, memoryId }));
        setStatus('First time: paste the tracker’s link in the box next to the button, then press Open again.');
        return;
      }
      let file: File;
      try {
        file = await readWorkbook(token, trackerId);
      } catch {
        setApps((a) => ({ ...a, token, memoryId, trackerId: '' }));
        setStatus('Could not read the tracker. Check the link in the box next to the button and that this Google account can open it.');
        return;
      }
      const next = parseCalls(await table(file, 'Open Calls'));
      let saved = restored?.works || {};
      let imported = 0;
      // Older saves went to a "Studio Applications" tab in the tracker; bring in any not here yet.
      const legacy = await table(file, 'Studio Applications').catch(() => [] as string[][]);
      if (legacy.length && legacy[0].join('|') === headers.join('|')) ({ works: saved, imported } = importLegacy(legacy, saved));
      let note = next.length + ' open calls loaded from the tracker.';
      note += restored
        ? ' Your saved applications are back (' + Object.keys(restored.works).length + ').'
        : ' No saved applications yet; they will save to your Drive as you work.';
      if (imported)
        note +=
          ' ' + imported + ' brought in from the tracker’s old “Studio Applications” tab. That tab is no longer written to; anyone with access to the tracker can still read it, so delete it there once you have checked these.';
      if (restored && Object.keys(restored.held).length)
        note += ' ' + Object.keys(restored.held).length + ' saved entries could not be read; they are kept in the memory file unchanged.';
      setCalls(next);
      setWorks(saved);
      setFresh({});
      setIndex(-1);
      version.current = read.version;
      fileRef.current = memoryId;
      // What was just read is already in Drive, unless older saves were brought in.
      savedKey.current = read.text && !imported ? 'pending-open' : '';
      setApps({
        token,
        memoryId,
        trackerId,
        savedAt: read.text ? 'restored' : '',
        state: 'saved',
        version: read.version,
        conflictAt: '',
        held: restored?.held || {},
        note,
      });
      setStatus('');
    } catch (e) {
      setStatus(
        e instanceof DriveError && e.status === 401
          ? 'Google access expired. Press Open again.'
          : 'Could not open from Drive. Check the account and that the tracker has an “Open Calls” sheet with its seven original headers.',
      );
    } finally {
      setBusy(false);
    }
  }
  async function loadLocal(file: File) {
    if (Object.keys(works).length && apps.state === 'off' && !confirm('Replace the loaded calls? Applications here that are not saved will be lost.')) return;
    setBusy(true);
    try {
      const next = parseCalls(await table(file, 'Open Calls'));
      setCalls(next);
      setIndex(-1);
      if (apps.state === 'off') setWorks({});
      setStatus(next.length + ' calls loaded from the file.' + (apps.state === 'off' ? ' Open from Drive to have your applications remembered.' : ''));
    } catch {
      setStatus('Could not read Open Calls. Choose the tracker’s CSV or Excel file with its seven original headers.');
    } finally {
      setBusy(false);
    }
  }

  // Autosave to the Drive memory file a few seconds after each change, exactly like Inventory.
  const saveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const first = useRef(true);
  const version = useRef(apps.version);
  const fileRef = useRef(apps.memoryId);
  const inFlight = useRef(false);
  const again = useRef(false);
  const latest = useRef({ apps, works });
  const savedKey = useRef('');
  const contentKey = JSON.stringify(works);
  latest.current = { apps, works };
  async function saveNow(token = latest.current.apps.token, force = false) {
    const { apps: a0, works: w } = latest.current;
    if (!a0.trackerId) return;
    if (inFlight.current) {
      again.current = true;
      return;
    }
    inFlight.current = true;
    setApps((a) => ({ ...a, state: 'saving' }));
    try {
      const out = await writeMemory(token, fileRef.current, version.current, buildAppsMemory(a0.trackerId, w, a0.held), force, APPS_MEMORY);
      version.current = out.version;
      fileRef.current = out.id;
      savedKey.current = JSON.stringify(w);
      setApps((a) => ({ ...a, token, memoryId: out.id, version: out.version, savedAt: new Date().toISOString(), state: 'saved', conflictAt: '' }));
    } catch (e) {
      again.current = false;
      if (e instanceof MemoryConflict) setApps((a) => ({ ...a, state: 'conflict', conflictAt: e.modifiedTime }));
      else setApps((a) => ({ ...a, state: e instanceof DriveError && e.status === 401 ? 'expired' : 'error' }));
    } finally {
      inFlight.current = false;
      if (again.current) {
        again.current = false;
        void saveNow(token);
      }
    }
  }
  // Save straight away, instead of waiting, when the tab is hidden or this panel closes.
  useEffect(() => {
    const flush = () => {
      if (saveTimer.current && latest.current.apps.state === 'saving' && !inFlight.current) {
        clearTimeout(saveTimer.current);
        saveTimer.current = undefined;
        void saveNow();
      }
    };
    const hidden = () => document.visibilityState === 'hidden' && flush();
    document.addEventListener('visibilitychange', hidden);
    window.addEventListener('pagehide', flush);
    return () => {
      document.removeEventListener('visibilitychange', hidden);
      window.removeEventListener('pagehide', flush);
      flush();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      if (apps.state !== 'off') savedKey.current = contentKey;
      return;
    }
    if (apps.state === 'off' || apps.state === 'conflict' || !apps.token) return;
    if (savedKey.current === 'pending-open') {
      savedKey.current = contentKey;
      setApps((a) => (a.state === 'saving' ? { ...a, state: 'saved' } : a));
      return;
    }
    if (contentKey === savedKey.current) {
      setApps((a) => (a.state === 'saving' && !inFlight.current ? { ...a, state: 'saved' } : a));
      return;
    }
    setApps((a) => (a.state === 'saved' ? { ...a, state: 'saving' } : a)); // unsaved until written
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => void saveNow(), 2500);
    return () => clearTimeout(saveTimer.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contentKey, apps.state === 'off']);
  const link = work ? studio.generated[work.id] : undefined;
  const count = Object.keys(works).length;
  return (
    <fieldset disabled={busy} className="space-y-4 max-w-3xl min-w-0">
      <h2 className="font-editorial text-2xl">Applications</h2>
      {(count > 0 || apps.state !== 'off') && (
        <div
          role="status"
          className={
            'fixed bottom-4 left-4 z-50 max-w-xs border px-3 py-2 text-xs shadow ' +
            (apps.state === 'saved' ? 'bg-white border-black/20' : 'bg-amber-50 border-amber-600')
          }
        >
          {apps.state === 'saved'
            ? 'Applications saved to Drive ✓'
            : apps.state === 'saving'
              ? 'Saving applications… stay on this page until it says Saved.'
              : apps.state === 'off'
                ? 'Applications not saved: they are only on this page. Open from Drive to keep them.'
                : 'Applications not saved: see the message at the top of Applications before leaving this page.'}
        </div>
      )}
      <p className="text-sm text-black/60">
        Private. Reads Open Calls from your tracker spreadsheet and remembers your status, checklist, proposal,
        shortlist and links in one private file in your Drive (“{APPS_MEMORY.name}”). Nothing here is written to
        the tracker or published to GitHub, and nothing is submitted anywhere.
      </p>
      <section className="border border-black/15 p-3 space-y-2" aria-label="Applications Drive memory">
        <div className="flex flex-wrap items-center gap-3">
          <button className={button + ' bg-black text-white hover:bg-black/80'} disabled={busy} onClick={() => void openFromDrive()}>
            {apps.state === 'off' ? 'Open applications from Drive' : 'Reload from Drive'}
          </button>
          {!apps.trackerId && (
            <input
              className={field + ' max-w-md'}
              aria-label="Tracker link (first time only)"
              placeholder="Tracker link (first time only)"
              value={trackerLink}
              onChange={(e) => setTrackerLink(e.target.value)}
            />
          )}
          <span className="text-xs" role="status">
            {apps.state === 'off'
              ? 'Not connected. Applications are not remembered until you open from Drive.'
              : apps.state === 'saving'
                ? 'Saving to Drive…'
                : apps.state === 'saved'
                  ? apps.savedAt && apps.savedAt !== 'restored'
                    ? 'Saved to Drive ' + new Date(apps.savedAt).toLocaleTimeString()
                    : 'Up to date with Drive'
                  : apps.state === 'conflict'
                    ? 'Not saved: your applications were changed in another browser or device' +
                      (apps.conflictAt ? ' at ' + new Date(apps.conflictAt).toLocaleTimeString() : '') +
                      '. Reload from Drive to get those changes (edits made here since will be lost), or keep this version.'
                    : apps.state === 'expired'
                      ? 'Google access expired. Press Save now.'
                      : 'Last save failed. Press Save now.'}
          </span>
          {apps.state === 'conflict' && (
            <button
              className={button}
              disabled={busy}
              onClick={() => {
                if (confirm('Replace what is saved in Drive with this browser’s version? Changes made in the other browser will be lost.'))
                  void saveNow(apps.token, true);
              }}
            >
              Keep this version
            </button>
          )}
          {(apps.state === 'expired' || apps.state === 'error') && (
            <button
              className={button}
              disabled={busy}
              onClick={async () => {
                try {
                  await saveNow(await connectRead());
                } catch {
                  setStatus('Sign-in failed. Try Save now again.');
                }
              }}
            >
              Save now
            </button>
          )}
        </div>
        {apps.note && <p className="text-xs">{apps.note}</p>}
      </section>
      <details>
        <summary className="cursor-pointer text-sm">Or load Open Calls from a CSV or Excel file</summary>
        <input
          type="file"
          aria-label="Open Calls file"
          accept=".csv,.xlsx"
          className="block max-w-full text-sm mt-2"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f) void loadLocal(f);
          }}
        />
      </details>
      <p role="status">{status}</p>
      <select
        className={field}
        aria-label="Open call"
        value={index}
        onChange={(e) => {
          const i = Number(e.target.value);
          if (i >= 0) {
            if (duplicate(calls[i])) {
              setStatus('Two calls share this name and deadline. Tell them apart in the tracker first.');
              return;
            }
            const k = callKey(calls[i]);
            if (!works[k] && !fresh[k]) setFresh((old) => ({ ...old, [k]: startWork(calls[i]) }));
            setStatus('');
          }
          setIndex(i);
        }}
      >
        <option value={-1}>Choose a call</option>
        {calls.map((r, i) => (
          <option key={i} value={i}>
            {r[0]} · {r[6]}
          </option>
        ))}
      </select>
      {work && call && (
        <>
          <dl className="grid grid-cols-[1fr_3fr] gap-2">
            {columns.map((k, i) => (
              <React.Fragment key={k}>
                <dt>{k}</dt>
                <dd className="whitespace-pre-wrap">{call[i]}</dd>
              </React.Fragment>
            ))}
          </dl>
          <label>
            Status
            <select
              className={field}
              value={work.status}
              onChange={(e) => update({ status: e.target.value })}
            >
              {['Considering', 'Preparing', 'Ready', 'Submitted', 'Accepted', 'Declined', 'Closed'].map(
                (s) => (
                  <option key={s}>{s}</option>
                ),
              )}
            </select>
          </label>
          <h3>Checklist</h3>
          {work.tasks.map((t, i) => (
            <div key={i} className="flex gap-2">
              <input
                type="checkbox"
                aria-label={'Done ' + (i + 1)}
                checked={t.done}
                onChange={() =>
                  update({ tasks: work.tasks.map((x, j) => (i === j ? { ...x, done: !x.done } : x)) })
                }
              />
              <input
                className={field}
                aria-label={'Task ' + (i + 1)}
                value={t.text}
                onChange={(e) =>
                  update({ tasks: work.tasks.map((x, j) => (i === j ? { ...x, text: e.target.value } : x)) })
                }
              />
              <button onClick={() => update({ tasks: work.tasks.filter((_, j) => j !== i) })}>Remove</button>
            </div>
          ))}
          <button
            className={button}
            onClick={() => update({ tasks: [...work.tasks, { text: '', done: false }] })}
          >
            Add task
          </button>
          <label>
            Proposal
            <textarea
              rows={6}
              className={field}
              value={work.proposal}
              onChange={(e) => update({ proposal: e.target.value })}
            />
          </label>
          <h3>Shortlist · {work.ids.length}</h3>
          <div className="max-h-64 overflow-auto">
            {studio.catalogue.map((c) => (
              <label className="block" key={c.catalogueId}>
                <input
                  type="checkbox"
                  checked={work.ids.includes(c.catalogueId)}
                  onChange={(e) =>
                    update({
                      ids: e.target.checked
                        ? [...work.ids, c.catalogueId]
                        : work.ids.filter((id) => id !== c.catalogueId),
                    })
                  }
                />{' '}
                {c.catalogueId} · {c.title}
              </label>
            ))}
          </div>
          {!studio.catalogue.length && <p>Load the catalogue in Inventory first.</p>}
          <button
            className={button}
            disabled={!work.ids.length}
            onClick={() => {
              studio.setBrief({ id: work.id, title: call[0], ids: work.ids });
              studio.go('portfolio');
            }}
          >
            Open shortlist in Portfolio Maker
          </button>
          <label>
            Supporting materials and document links
            <textarea
              className={field}
              value={work.links}
              onChange={(e) => update({ links: e.target.value })}
            />
          </label>
          {link && !work.links.includes(link) && (
            <button
              className={button}
              onClick={() => update({ links: [work.links, link].filter(Boolean).join('\n') })}
            >
              Attach latest generated Slides
            </button>
          )}
        </>
      )}
    </fieldset>
  );
}
