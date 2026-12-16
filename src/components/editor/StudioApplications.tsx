import { selectFile } from './portfolio/picker';
import React, { useState } from 'react';
import { useStudio } from './StudioSession';
import { columns, parseCalls, parseLog, startWork, type Work } from './portfolio/applications';
import { callKey, connect, fileId, saveWork, tracker } from './portfolio/drive';
import { table } from './portfolio/workbook';
const field = 'block border border-black/25 p-2 w-full text-sm';
const button = 'border border-black px-3 py-2 text-sm disabled:opacity-40';
export function StudioApplications() {
  const studio = useStudio()!;
  const [url, setUrl] = useState(''),
    [source, setSource] = useState(''),
    [status, setStatus] = useState('');
  const [calls, setCalls] = useState<string[][]>([]),
    [rows, setRows] = useState<string[][]>([]);
  const [index, setIndex] = useState(-1),
    [busy, setBusy] = useState(false);
  const [drafts, setDrafts] = useState<Record<number, Work>>({});
  const call = calls[index],
    work = drafts[index];
  const update = (patch: Partial<Work>) =>
    setDrafts((old) => ({ ...old, [index]: { ...old[index], ...patch } }));
  async function load(file?: File, pick = false) {
    if (Object.keys(drafts).length && !confirm('Replace the loaded calls and discard unsaved edits?')) return;
    setBusy(true);
    try {
      const chosen = pick ? await selectFile('tracker', studio.pickerKey) : null;
      if (pick && !chosen) return;
      const id = file ? '' : (chosen?.id ?? fileId(url));
      const next = file
        ? { calls: parseCalls(await table(file, 'Open Calls')), rows: [] }
        : await tracker(id, chosen?.token ?? (await connect()));
      if (chosen) setUrl('https://docs.google.com/spreadsheets/d/' + chosen.id + '/edit');
      studio.setBrief(undefined);
      setCalls(next.calls);
      setRows(next.rows);
      setSource(id);
      setDrafts({});
      setIndex(-1);
      setStatus(next.calls.length + ' calls loaded.');
    } catch {
      setStatus('Could not read Open Calls. Check app access or load a local CSV.');
    } finally {
      setBusy(false);
    }
  }
  async function save() {
    if (
      !confirm(
        'Append proposal, checklist, status, artwork IDs and links to Studio Applications in the connected tracker? This creates the tab if needed. Everyone with tracker access can see saved versions.',
      )
    )
      return;
    setBusy(true);
    try {
      const key = callKey(call);
      const version = await saveWork(source, call, parseLog(rows, key)?.version || '', work);
      setRows([...rows, [key, version, JSON.stringify(work)]]);
      setStatus('Saved a version in the connected tracker.');
    } catch {
      setStatus(
        'Save not confirmed. Keep your edits and check the tracker for a conflict or access error before retrying.',
      );
    } finally {
      setBusy(false);
    }
  }
  const link = studio.generated[work?.id];
  return (
    <fieldset disabled={busy} className="space-y-4 max-w-3xl">
      <h2 className="font-editorial text-2xl">Applications</h2>
      <p>
        Connect a spreadsheet already accessible to this app, or load Open Calls locally for a session.
        Original notes stay unchanged.
      </p>
      <label>
        Tracker URL
        <input className={field} value={url} onChange={(e) => setUrl(e.target.value)} />
      </label>
      <button className={button} disabled={!url} onClick={() => load()}>
        Connect tracker
      </button>
      {studio.pickerKey && (
        <button className={button} onClick={() => load(undefined, true)}>
          Choose tracker from Drive
        </button>
      )}
      <input
        type="file"
        aria-label="Open Calls file"
        accept=".csv,.xlsx"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) void load(f);
        }}
      />
      <p role="status">{status}</p>
      <select
        className={field}
        aria-label="Open call"
        value={index}
        onChange={(e) => {
          const i = Number(e.target.value);
          if (i >= 0 && !drafts[i]) {
            if (calls.filter((c) => callKey(c) === callKey(calls[i])).length > 1) {
              setStatus('Duplicate name and deadline. Disambiguate this call in the original tracker.');
              return;
            }
            try {
              setStatus('');
              const key = callKey(calls[i]);
              const saved = parseLog(rows, key);
              setDrafts({ ...drafts, [i]: saved?.work || startWork(calls[i]) });
            } catch {
              setStatus('Invalid saved application. Check tracker.');
              return;
            }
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
      {work && (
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
          <button
            className={button}
            disabled={!source || busy || calls.filter((c) => callKey(c) === callKey(call)).length !== 1}
            onClick={save}
          >
            Save version to tracker
          </button>
          <p>
            {source
              ? 'Connected tracker ' +
                source.slice(-6) +
                ' · Save adds a version. No applications are submitted.'
              : 'Local session only. Connect the tracker before editing to enable saving.'}
          </p>
        </>
      )}
    </fieldset>
  );
}
