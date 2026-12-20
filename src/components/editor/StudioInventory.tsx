import { connectRead, fileId } from './portfolio/drive';
import { DriveError, MemoryConflict, buildMemory, findMemory, imageFileId, readImage, readMemory, readWorkbook, restoreMemory, writeMemory } from './portfolio/memory';
import { useStudio, type MemoryLink } from './StudioSession';
import { table, encodeTable } from './portfolio/workbook';
import { privateImage, localImage } from './portfolio/drive';
import React, { useState, useMemo, useEffect, useRef } from 'react';
import { PUBLISHED_ARCHIVE } from '../../services/storage';
import { isPubliclyVisible } from '../../services/visibility';
import { images, download } from './portfolio/model';
import { parseRegisterCSV, type RegisterCandidate } from './portfolio/register';
import {
  recordMovement,
  readChanges,
  movementCSV,
  fingerprint,
  type Movement,
  newObject,
  eligible,
  identityIssue,
  canResume,
  suggestPrices,
  certificateIssues,
  historicalNotes,
  movementStatus,
  consignmentCSV,
  objectPatchCSV,
  imagePatchCSV,
  type InventoryObject,
  type ObjectStatus,
} from './portfolio/inventory';
const input = 'border border-black/20 bg-white p-2 text-sm w-full';
const button = 'border border-black/20 px-3 py-2 text-xs hover:border-black disabled:opacity-40';
const statuses: ObjectStatus[] = ['unverified', 'available', 'reserved', 'consigned', 'sold', 'nfs'];
export function StudioInventory() {
  const archive = useMemo(
    () => PUBLISHED_ARCHIVE.entries.filter((e) => isPubliclyVisible(e) && e.type !== 'note'),
    [],
  );
  const { photos, attach, catalogue, setCatalogue, objects, setObjects, replace, events, setEvents, digest, memory, setMemory, historical, setHistorical } =
    useStudio()!;
  const [workbookLink, setWorkbookLink] = useState('');
  const imageProgress = memory.progress;

  async function loadImages(token: string, rows: RegisterCandidate[]) {
    const queue = rows.filter((c) => imageFileId(c.imageLink));
    const missing: RegisterCandidate[] = [];
    let done = 0;
    const worker = async () => {
      for (let c = queue.shift(); c; c = queue.shift()) {
        try {
          attach(c.catalogueId, await localImage(await readImage(token, imageFileId(c.imageLink))));
        } catch {
          missing.push(c);
        }
        done++;
        const progress = 'Loading private images ' + done + ' of ' + (done + queue.length) + '…';
        setMemory((m) => ({ ...m, progress }));
      }
    };
    await Promise.all([worker(), worker(), worker()]);
    setMemory((m) => ({
      ...m,
      missing: missing.map((c) => c.catalogueId),
      progress: missing.length
        ? missing.length + ' images could not be opened (' + missing.map((c) => c.catalogueId).join(', ') + '). Check their links in the workbook.'
        : 'All private images loaded.',
    }));
  }

  /** One click per visit: sign in, open the workbook, restore your saved changes, load private images. */
  async function openFromDrive() {
    if (
      (objects.length || events.length) &&
      memory.state !== 'saved' &&
      !confirm('Opening from Drive replaces what is on this page with what is saved in Drive. Changes here that are not saved will be lost. Continue?')
    )
      return;
    setBusy(true);
    try {
      setStatus('Opening from Google Drive…');
      const token = await connectRead();
      const memoryId = await findMemory(token);
      const read = memoryId ? await readMemory(token, memoryId) : { text: '', version: '' };
      const raw = read.text;
      const saved = raw ? (JSON.parse(raw) as { workbookId?: string }) : {};
      let typed = '';
      try {
        typed = workbookLink.trim() ? fileId(workbookLink) : '';
      } catch {
        setStatus('That workbook link is not a Google Drive or Sheets file link.');
        return;
      }
      const workbookId = typed || memory.workbookId || saved.workbookId || '';
      if (!workbookId) {
        setMemory((m) => ({ ...m, token, memoryId }));
        setStatus('First time: paste the workbook’s Drive link in the box next to the button, then press Open again.');
        return;
      }
      let file: File;
      try {
        file = await readWorkbook(token, workbookId);
      } catch {
        setMemory((m) => ({ ...m, token, memoryId, workbookId: '' }));
        setStatus('Could not read the workbook. Check the link in the box next to the button and that this Google account can open it.');
        return;
      }
      const sheet = await table(file, 'Catalogue');
      const next = parseRegisterCSV(encodeTable(sheet), archive, true);
      if (!next.length) throw Error('No artwork records found.');
      setHistorical(historicalNotes(sheet));
      const hash = await fingerprint(file);
      replace(next, hash);
      let note = next.length + ' catalogue records loaded from Drive.';
      let held: MemoryLink['held'] = { objects: [], events: [] };
      if (raw) {
        const restored = restoreMemory(raw, hash, next);
        held = restored.held;
        setObjects(restored.objects);
        setEvents(restored.events);
        const chosen = new Map(restored.mappings.map((m) => [m.catalogueId, m]));
        setCatalogue(next.map((c) => {
          const m = chosen.get(c.catalogueId);
          const parent = m && archive.find((e) => e.id === m.parentId);
          if (!m || (m.parentId && !parent)) return c;
          const imageId = parent && images(parent).some((i) => i.id === m.imageId) ? m.imageId : undefined;
          return { ...c, parentId: m.parentId, imageId };
        }));
        note += ' Your saved changes are back (' + restored.objects.length + ' objects, ' + restored.events.length + ' movements).';
        if (!restored.unchanged && restored.objects.length) note += ' The workbook has changed since, so check and re-verify objects.';
        if (restored.held.objects.length) note += ' ' + restored.held.objects.length + ' saved objects belong to records no longer in the workbook; they are kept in the memory file but not shown.';
      } else {
        note += ' No saved changes yet; they will save to your Drive as you work.';
      }
      version.current = read.version;
      fileRef.current = memoryId;
      // What was just read is already in Drive; a brand-new file is still written once.
      savedKey.current = raw ? 'pending-open' : '';
      setMemory({ token, memoryId, workbookId, savedAt: raw ? 'restored' : '', state: 'saved', held, note, progress: '', missing: [], version: read.version, conflictAt: '' });
      setStatus('');
      void loadImages(token, next);
    } catch (e) {
      setStatus(e instanceof DriveError && e.status === 401 ? 'Google access expired. Press Open again.' : 'Could not open from Drive. Check the account and try again, or load the workbook by hand below.');
    } finally {
      setBusy(false);
    }
  }

  // Autosave to the Drive memory file a few seconds after each change.
  const saveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const first = useRef(true);
  const mappingKey = catalogue.map((c) => c.catalogueId + ':' + c.parentId + ':' + (c.imageId || '')).join('|');
  // The latest file version and ID live in refs so a save never checks against a stale copy.
  const version = useRef(memory.version);
  const fileRef = useRef(memory.memoryId);
  const inFlight = useRef(false);
  const again = useRef(false);
  const latest = useRef({ memory, objects, events, catalogue, digest });
  // What is already in Drive; only a real difference from it starts a save.
  const savedKey = useRef('');
  const contentKey = JSON.stringify([objects, events, mappingKey]);
  latest.current = { memory, objects, events, catalogue, digest };
  async function saveNow(token = latest.current.memory.token, force = false) {
    const { memory: m0, objects: obs, events: evs, catalogue: cat, digest: dig } = latest.current;
    if (!m0.workbookId || !cat.length) return;
    // An invalid price or duplicate designation could not be reopened, so wait until it is fixed.
    if (!canResume(obs)) return setMemory((m) => ({ ...m, state: 'blocked' }));
    if (inFlight.current) {
      again.current = true;
      return;
    }
    inFlight.current = true;
    setMemory((m) => ({ ...m, state: 'saving' }));
    try {
      const out = await writeMemory(token, fileRef.current, version.current, buildMemory(m0.workbookId, dig, obs, evs, cat, m0.held), force);
      version.current = out.version;
      fileRef.current = out.id;
      savedKey.current = JSON.stringify([obs, evs, cat.map((c) => c.catalogueId + ':' + c.parentId + ':' + (c.imageId || '')).join('|')]);
      setMemory((m) => ({ ...m, token, memoryId: out.id, version: out.version, savedAt: new Date().toISOString(), state: 'saved', conflictAt: '' }));
    } catch (e) {
      again.current = false;
      if (e instanceof MemoryConflict) setMemory((m) => ({ ...m, state: 'conflict', conflictAt: e.modifiedTime }));
      else setMemory((m) => ({ ...m, state: e instanceof DriveError && e.status === 401 ? 'expired' : 'error' }));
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
      if (saveTimer.current && latest.current.memory.state === 'saving' && !inFlight.current) {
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
    if (first.current) { first.current = false; return; }
    if (memory.state === 'off' || memory.state === 'conflict' || !memory.token) return;
    if (savedKey.current === 'pending-open') {
      savedKey.current = contentKey;
      setMemory((m) => (m.state === 'saving' ? { ...m, state: 'saved' } : m));
      return;
    }
    if (contentKey === savedKey.current) {
      setMemory((m) => (m.state === 'saving' && !inFlight.current ? { ...m, state: 'saved' } : m));
      return;
    }
    setMemory((m) => (m.state === 'saved' ? { ...m, state: 'saving' } : m)); // unsaved until written
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => void saveNow(), 2500);
    return () => clearTimeout(saveTimer.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contentKey]);
  const [eventFor, setEventFor] = useState(''),
    [kind, setKind] = useState<Movement['kind']>('Sale'),
    [eventDate, setEventDate] = useState(''),
    [reference, setReference] = useState(''),
    [amount, setAmount] = useState('');
  function addEvent(o: InventoryObject) {
    try {
      const event = recordMovement(o, kind, eventDate, reference, amount);
      setEvents((old) => [...old, event]);
      change(o.id, { status: movementStatus(kind) });
      setReference('');
      setAmount('');
      setEventDate('');
      setEventFor('');
      setStatus('Recorded locally. Reverify updated status before reuse.');
    } catch (e) {
      setStatus((e as Error).message);
    }
  }
  const [query, setQuery] = useState(''),
    [filter, setFilter] = useState('all'),
    [view, setView] = useState<'sheet' | 'tiles'>('sheet'),
    [recipient, setRecipient] = useState(''),
    [status, setStatus] = useState(''),
    [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  async function photo(c: RegisterCandidate, file?: File) {
    setBusy(true);
    try {
      attach(c.catalogueId, file ? await localImage(file) : await privateImage(c.imageLink!));
      setStatus('Private image available for review and certificate only.');
    } catch {
      setStatus('Check app access or select a local JPEG, PNG or WebP up to 25 MB.');
    } finally {
      setBusy(false);
    }
  }
  const imageFor = (c: RegisterCandidate) => {
    const e = archive.find((x) => x.id === c.parentId);
    return e ? images(e).find((im) => im.id === c.imageId) : undefined;
  };
  const change = (id: string, p: Partial<InventoryObject>) => {
    setSelected((old) => old.filter((k) => k !== id));
    setObjects((old) => old.map((o) => (o.id === id ? { ...o, ...p, verified: false } : o)));
  };
  const updateCatalogue = (id: string, p: Partial<RegisterCandidate>) =>
    setCatalogue((old) => old.map((c) => (c.catalogueId === id ? { ...c, ...p } : c)));
  async function load(f: File) {
    setBusy(true);
    try {
      const sheet = await table(f, 'Catalogue');
      const next = parseRegisterCSV(encodeTable(sheet), archive, true);
      if (!next.length) throw Error('No artwork records found.');
      if (
        catalogue.length &&
        !window.confirm(
          'Replace catalogue and clear ALL studio forms, images and records? Export your changes first.',
        )
      )
        return;
      replace(next, await fingerprint(f));
      setHistorical(historicalNotes(sheet));
      setSelected([]);
      setReference('');
      setAmount('');
      setRecipient('');
      setEventFor('');
      setQuery('');
      setFilter('all');
      setStatus(next.length + ' catalogue records loaded.');
    } catch (e) {
      setStatus(
        e instanceof Error &&
          /^(Invalid currency|Invalid or duplicate|Missing record|Catalogue field)/.test(e.message)
          ? e.message
          : 'Unable to import. Choose a valid Catalogue workbook or UTF-8 CSV with unique HSY IDs.',
      );
    } finally {
      setBusy(false);
    }
  }
  const usable = (o: InventoryObject) => eligible(o) && !identityIssue(o, objects);
  const visible = catalogue.filter(
    (c) =>
      (c.title + ' ' + c.catalogueId).toLowerCase().includes(query.toLowerCase()) &&
      (filter === 'all' ||
        (filter === 'unmatched'
          ? !imageFor(c)
          : objects.some((o) => o.catalogueId === c.catalogueId && o.status === filter))),
  );
  const exportCSV = (s: string, name: string) =>
    download(new Blob(['\uFEFF' + s], { type: 'text/csv;charset=utf-8' }), name);
  return (
    <fieldset className="space-y-4 min-w-0" disabled={busy}>
      <h2 className="font-editorial text-2xl">Inventory &amp; Sales</h2>
      {catalogue.length > 0 && (
        <div
          role="status"
          className={
            'fixed bottom-4 right-4 z-50 max-w-xs border px-3 py-2 text-xs shadow ' +
            (memory.state === 'saved' ? 'bg-white border-black/20' : 'bg-amber-50 border-amber-600')
          }
        >
          {memory.state === 'saved'
            ? 'Saved to Drive ✓'
            : memory.state === 'saving'
              ? 'Saving… stay on this page until it says Saved.'
              : memory.state === 'off'
                ? objects.length || events.length
                  ? 'Not saved: these changes are only on this page. Use Download private changes before leaving.'
                  : 'Not connected to Drive: changes will not be remembered.'
                : 'Not saved: see the message at the top of Inventory before leaving this page.'}
        </div>
      )}
      <p className="text-sm text-black/60">
        Private. Opens the master workbook from your Google Drive and remembers your objects, movements and
        image choices in one private file in your Drive (“Studio inventory memory (private).json”). Nothing
        here is written to the workbook or published to GitHub.
      </p>
      <section className="border border-black/15 p-3 space-y-2" aria-label="Drive memory">
        <div className="flex flex-wrap items-center gap-3">
          <button className={button + ' bg-black text-white hover:bg-black/80'} disabled={busy} onClick={() => void openFromDrive()}>
            {memory.state === 'off' ? 'Open inventory from Drive' : 'Reload from Drive'}
          </button>
          {!memory.workbookId && (
            <input
              className={input + ' max-w-md'}
              aria-label="Workbook Drive link (first time only)"
              placeholder="Workbook Drive link (first time only)"
              value={workbookLink}
              onChange={(e) => setWorkbookLink(e.target.value)}
            />
          )}
          <span className="text-xs" role="status">
            {memory.state === 'off'
              ? 'Not connected. Changes are not remembered until you open from Drive.'
              : memory.state === 'saving'
                ? 'Saving to Drive…'
                : memory.state === 'saved'
                  ? memory.savedAt && memory.savedAt !== 'restored'
                    ? 'Saved to Drive ' + new Date(memory.savedAt).toLocaleTimeString()
                    : 'Up to date with Drive'
                  : memory.state === 'conflict'
                    ? 'Not saved: this inventory was changed in another browser or device' +
                      (memory.conflictAt ? ' at ' + new Date(memory.conflictAt).toLocaleTimeString() : '') +
                      '. Reload from Drive to get those changes (edits made here since will be lost), or keep this version.'
                  : memory.state === 'blocked'
                    ? 'Not saved: fix the invalid price or duplicate edition shown on an object.'
                    : memory.state === 'expired'
                      ? 'Google access expired. Press Save now.'
                      : 'Last save failed. Press Save now.'}
          </span>
          {memory.state === 'conflict' && (
            <button
              className={button}
              disabled={busy}
              onClick={() => {
                if (confirm('Replace what is saved in Drive with this browser’s version? Changes made in the other browser will be lost.'))
                  void saveNow(memory.token, true);
              }}
            >
              Keep this version
            </button>
          )}
          {(memory.state === 'expired' || memory.state === 'error') && (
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
        {memory.note && <p className="text-xs">{memory.note}</p>}
        {imageProgress && <p className="text-xs">{imageProgress}</p>}
      </section>
      <label>
        Catalogue Excel or CSV{' '}
        <input
          type="file"
          className="block max-w-full text-sm"
          accept=".xlsx,.csv,text/csv"
          disabled={busy}
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f) void load(f);
          }}
        />
      </label>
      <button
        className={button}
        disabled={busy}
        onClick={() => {
          if (confirm('Discard all studio session data including unsaved portfolio and certificate drafts?'))
            replace([]);
        }}
      >
        Clear studio session
      </button>
      <details>
        <summary>Resume private object changes</summary>
        <p>
          These files contain private prices and references. Keep them private. Resume against the same
          unchanged source file. Objects need verification again. Archive entry and image choices are restored
          too.
        </p>
        <button
          className={button}
          disabled={!digest || !objects.length || !canResume(objects)}
          onClick={() =>
            download(
              new Blob([JSON.stringify({ version: 1, source: digest, objects, events,
                mappings: catalogue.map((c) => ({ catalogueId: c.catalogueId, parentId: c.parentId, imageId: c.imageId || '' })) })], {
                type: 'application/json',
              }),
              'private-studio-changes.json',
            )
          }
        >
          Download private changes
        </button>
        <label>
          {!canResume(objects) && (
            <span>Resolve duplicate or invalid designations and prices before saving.</span>
          )}
          Resume changes
          <input
            type="file"
            className="block max-w-full text-sm"
            accept=".json"
            disabled={!digest || objects.length > 0 || busy}
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (!f) return;
              setBusy(true);
              try {
                if (f.size > 4000000) throw Error();
                const restored = readChanges(await f.text(), digest, catalogue);
                setObjects(restored.objects);
                setEvents(restored.events);
                // Restore archive entry and image choices that still exist on the public site.
                const chosen = new Map(restored.mappings.map((m) => [m.catalogueId, m]));
                setCatalogue((old) => old.map((c) => {
                  const m = chosen.get(c.catalogueId);
                  const parent = m && archive.find((e) => e.id === m.parentId);
                  if (!m || (m.parentId && !parent)) return c;
                  const imageId = parent && images(parent).some((i) => i.id === m.imageId) ? m.imageId : undefined;
                  return { ...c, parentId: m.parentId, imageId };
                }));
                setStatus('Restored. Reverify each object.');
              } catch {
                setStatus('Cannot resume. Check the file and original master revision.');
              } finally {
                setBusy(false);
              }
            }}
          />
        </label>
      </details>
      <p role="status">{status}</p>
      <p className="text-sm">
        {catalogue.length} catalogue records · {catalogue.filter((c) => imageFor(c)).length} image references
        · {objects.length} session objects · {objects.filter(usable).length} eligible for consignment
      </p>
      <div className="flex flex-wrap gap-2">
        <input
          className={input}
          aria-label="Search inventory"
          placeholder="Search title or HSY ID"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <select
          className={input}
          aria-label="Filter inventory"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          {['all', 'unmatched', ...statuses].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <div className="flex" role="group" aria-label="View">
          {(['sheet', 'tiles'] as const).map((v) => (
            <button
              key={v}
              className={button + (view === v ? ' bg-black text-white' : '')}
              aria-pressed={view === v}
              onClick={() => setView(v)}
            >
              {v === 'sheet' ? 'Spreadsheet' : 'Tiles'}
            </button>
          ))}
        </div>
      </div>
      {view === 'sheet' && (
        <div className="overflow-auto max-h-[75vh] border border-black/15">
          <table className="text-xs border-collapse min-w-[1400px] w-full">
            <thead className="sticky top-0 z-10 bg-white">
              <tr className="text-left">
                {['', 'ID', 'Work', 'Edition', 'Availability', 'Location', 'Condition', 'Retail', 'Notes', 'Verified', 'For certificate'].map((h) => (
                  <th key={h} className="border-b border-black/20 p-2 font-medium whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visible.flatMap((c) => {
                const im = imageFor(c);
                const thumb = photos[c.catalogueId] || im?.url;
                const own = objects.filter((o) => o.catalogueId === c.catalogueId);
                const suggestions = suggestPrices(historical[c.catalogueId]);
                const head = (span: number) => (
                  <>
                    <td rowSpan={span} className="p-1 align-top w-14">
                      {thumb ? <img src={thumb} alt="" loading="lazy" className="w-12 h-12 object-contain" /> : <div className="w-12 h-12 bg-black/5" />}
                    </td>
                    <td rowSpan={span} className="p-2 align-top whitespace-nowrap">{c.catalogueId}</td>
                    <td rowSpan={span} className="p-2 align-top min-w-[220px] max-w-[320px]">
                      <span className="font-medium">{c.title}</span>
                      <span className="block text-black/60">{[c.year, c.size, c.edition].filter(Boolean).join(' · ')}</span>
                      {c.physical !== false && own.length > 0 && (
                        <button className="underline mt-1 text-black/60" onClick={() => setObjects((old) => [...old, newObject(c)])}>
                          + another object
                        </button>
                      )}
                    </td>
                  </>
                );
                if (!own.length && c.physical === false)
                  return [
                    <tr key={c.catalogueId} className="border-t border-black/10 align-top">
                      {head(1)}
                      <td colSpan={8} className="p-2 text-black/50">{c.recordType} · reference only</td>
                    </tr>,
                  ];
                // A work with no object yet gets an empty row: typing in any cell creates the object.
                const ghost = { ...newObject(c), id: 'new-' + c.catalogueId };
                const rowsFor = own.length ? own : [ghost];
                return rowsFor.map((o, n) => {
                  const isGhost = o === ghost;
                  const locked = events.some((m) => m.objectId === o.id);
                  const issues = certificateIssues(o, objects, !!thumb);
                  const cell = 'p-1 align-top';
                  const edit = (p: Partial<InventoryObject>) =>
                    isGhost ? setObjects((old) => [...old, { ...newObject(c), ...p }]) : change(o.id, p);
                  const box = 'border border-black/15 bg-white px-2 py-1 w-full min-w-[110px]';
                  return (
                    <tr key={n === 0 ? c.catalogueId + '#first' : o.id} className={(n ? '' : 'border-t border-black/10 ') + 'align-top'}>
                      {n === 0 && head(rowsFor.length)}
                      <td className={cell}>
                        <input className={box} aria-label={'Edition ' + c.catalogueId} placeholder="Unique, 1/3, AP 1" disabled={locked} value={o.edition} onChange={(e) => edit({ edition: e.target.value })} />
                      </td>
                      <td className={cell}>
                        <select className={box} aria-label={'Availability ' + c.catalogueId} disabled={locked} value={o.status} onChange={(e) => edit({ status: e.target.value as ObjectStatus })}>
                          {statuses.map((st) => <option key={st}>{st}</option>)}
                        </select>
                      </td>
                      {(['location', 'condition'] as const).map((k) => (
                        <td key={k} className={cell}>
                          <input className={box} aria-label={k + ' ' + c.catalogueId} value={o[k]} onChange={(e) => edit({ [k]: e.target.value })} />
                        </td>
                      ))}
                      <td className={cell} title={historical[c.catalogueId] ? 'Historical: ' + historical[c.catalogueId] : undefined}>
                        <input className={box} aria-label={'Retail ' + c.catalogueId} placeholder="SGD …" value={o.retail} onChange={(e) => edit({ retail: e.target.value })} />
                        {suggestions.filter((p) => p !== o.retail).map((p) => (
                          <button key={p} className="underline mt-1 mr-2 whitespace-nowrap" onClick={() => edit({ retail: p })}>
                            use {p}
                          </button>
                        ))}
                      </td>
                      <td className={cell}>
                        <textarea className={box + ' min-w-[180px]'} rows={1} aria-label={'Notes ' + c.catalogueId} value={o.notes || ''} onChange={(e) => isGhost ? edit({ notes: e.target.value }) : setObjects((old) => old.map((x) => (x.id === o.id ? { ...x, notes: e.target.value } : x)))} />
                      </td>
                      <td className={cell + ' text-center'}>
                        <input
                          type="checkbox"
                          aria-label={'Verified ' + c.catalogueId}
                          disabled={isGhost || !!identityIssue(o, objects)}
                          checked={!isGhost && o.verified && !identityIssue(o, objects)}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setObjects((old) => old.map((x) => (x.id === o.id ? { ...x, verified: checked } : x)));
                          }}
                        />
                      </td>
                      <td className={cell + ' min-w-[160px]'}>
                        {isGhost ? <span className="text-black/40">type in a cell to add this object</span> : issues.length ? <span className="text-black/60">{issues.join(' · ')}</span> : <span>Ready ✓</span>}
                        {!locked && !isGhost && (
                          <button
                            className="block underline text-black/50 mt-1"
                            onClick={() => {
                              if (confirm('Remove this object from the inventory?')) setObjects((old) => old.filter((x) => x.id !== o.id));
                            }}
                          >
                            remove
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                });
              })}
            </tbody>
          </table>
        </div>
      )}
      <div className={view === 'tiles' ? 'grid gap-3 sm:grid-cols-2 lg:grid-cols-3' : 'hidden'}>
        {visible.map((c) => {
          const parent = archive.find((e) => e.id === c.parentId),
            im = imageFor(c);
          return (
            <article key={c.catalogueId} className="border border-black/15 p-3 space-y-2">
              {c.imageLink && (
                <a href={c.imageLink} target="_blank" rel="noopener noreferrer">
                  Review private Drive reference
                </a>
              )}
              <details>
                <summary>Private reference for certificate</summary>
                {c.imageLink && (
                  <button className={button} disabled={busy} onClick={() => photo(c)}>
                    Load from Drive
                  </button>
                )}
                <input
                  aria-label={'Private image ' + c.catalogueId}
                  disabled={busy}
                  type="file"
                  className="block max-w-full text-sm"
                  accept="image/jpeg,image/webp,image/png"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (file) void photo(c, file);
                  }}
                />
                <p>Session only. For Slides, select a public image separately.</p>
              </details>
              {photos[c.catalogueId] ? (
                <img
                  src={photos[c.catalogueId]}
                  alt="Private reference"
                  className="w-full h-40 object-contain"
                />
              ) : im ? (
                <img
                  src={im.url}
                  alt={im.alt || c.title}
                  loading="lazy"
                  className="w-full h-40 object-contain"
                />
              ) : (
                <div className="h-24 bg-black/5 flex items-center justify-center text-xs">
                  Image unassigned
                </div>
              )}
              <p className="text-xs">
                {c.catalogueId} · {c.year}
              </p>
              <h3 className="font-medium">{c.title}</h3>
              <p className="text-xs">
                {c.medium} · {c.size} · {c.edition}
              </p>
              <label className="text-xs">
                Archive entry
                <select
                  className={input}
                  value={c.parentId}
                  onChange={(e) =>
                    updateCatalogue(c.catalogueId, { parentId: e.target.value, imageId: undefined })
                  }
                >
                  <option value="">Unassigned</option>
                  {archive.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.title}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-xs">
                Image reference (verify visually)
                <select
                  className={input}
                  value={c.imageId || ''}
                  onChange={(e) => updateCatalogue(c.catalogueId, { imageId: e.target.value || undefined })}
                >
                  <option value="">Unassigned</option>
                  {parent &&
                    images(parent).map((i, n) => (
                      <option key={i.id} value={i.id}>
                        {i.caption || i.alt || 'Image ' + (n + 1)}
                      </option>
                    ))}
                </select>
              </label>
              {c.physical !== false ? (
                <button className={button} onClick={() => setObjects((old) => [...old, newObject(c)])}>
                  Add physical object
                </button>
              ) : (
                <p>{c.recordType} · reference only</p>
              )}
              {objects
                .filter((o) => o.catalogueId === c.catalogueId)
                .map((o) => (
                  <div key={o.id} className="border-t border-black/10 pt-2 space-y-1">
                    <p className="text-xs break-all">Object ID · {o.id}</p>
                    <label className="text-xs">
                      Actual edition / unique designation
                      <input
                        className={input}
                        disabled={events.some((m) => m.objectId === o.id)}
                        value={o.edition}
                        onChange={(e) => change(o.id, { edition: e.target.value })}
                      />
                    </label>
                    <label className="text-xs">
                      Availability
                      <select
                        className={input}
                        disabled={events.some((m) => m.objectId === o.id)}
                        value={o.status}
                        onChange={(e) => change(o.id, { status: e.target.value as ObjectStatus })}
                      >
                        {statuses.map((s) => (
                          <option key={s}>{s}</option>
                        ))}
                      </select>
                    </label>
                    {(['location', 'condition', 'retail'] as const).map((k) => (
                      <label key={k} className="text-xs">
                        {k}
                        <input
                          className={input}
                          value={o[k]}
                          placeholder={k === 'retail' ? 'SGD …' : undefined}
                          onChange={(e) => change(o.id, { [k]: e.target.value })}
                        />
                      </label>
                    ))}
                    {historical[c.catalogueId] && (
                      <p className="text-xs text-black/60">
                        Historical: {historical[c.catalogueId]}{' '}
                        {suggestPrices(historical[c.catalogueId]).filter((p) => p !== o.retail).map((p) => (
                          <button key={p} className="underline mr-2" onClick={() => change(o.id, { retail: p })}>
                            use {p}
                          </button>
                        ))}
                      </p>
                    )}
                    <p className="text-xs text-black/60">
                      Certificate: {certificateIssues(o, objects, !!(photos[c.catalogueId] || imageFor(c))).join(' · ') || 'ready ✓'}
                    </p>
                    <label className="text-xs">
                      notes
                      <textarea
                        className={input}
                        rows={2}
                        value={o.notes || ''}
                        onChange={(e) =>
                          setObjects((old) => old.map((x) => (x.id === o.id ? { ...x, notes: e.target.value } : x)))
                        }
                      />
                    </label>
                    <label className="block text-xs">
                      <input
                        type="checkbox"
                        disabled={!!identityIssue(o, objects)}
                        checked={o.verified && !identityIssue(o, objects)}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          if (!checked) setSelected((old) => old.filter((id) => id !== o.id));
                          setObjects((old) =>
                            old.map((x) => (x.id === o.id ? { ...x, verified: checked } : x)),
                          );
                        }}
                      />{' '}
                      I have verified this object's identity and details{' '}
                    </label>
                    <span className="block text-xs">{identityIssue(o, objects)}</span>
                    <label className="block text-xs">
                      <input
                        type="checkbox"
                        disabled={!usable(o)}
                        checked={selected.includes(o.id) && usable(o)}
                        onChange={(e) =>
                          setSelected((old) =>
                            e.target.checked ? [...old, o.id] : old.filter((i) => i !== o.id),
                          )
                        }
                      />{' '}
                      Include in consignment list
                    </label>
                    <button
                      className={button}
                      disabled={!o.verified || !!identityIssue(o, objects)}
                      onClick={() => {
                        setEventFor(o.id);
                        setReference('');
                        setAmount('');
                        setEventDate('');
                      }}
                    >
                      Record movement
                    </button>
                    {eventFor === o.id && (
                      <div className="space-y-2">
                        <label>
                          Event
                          <select
                            className={input}
                            value={kind}
                            onChange={(e) => setKind(e.target.value as Movement['kind'])}
                          >
                            <option>Sale</option>
                            <option>Consignment</option>
                            <option>Return</option>
                          </select>
                        </label>
                        <label>
                          Event date
                          <input
                            className={input}
                            type="date"
                            value={eventDate}
                            onChange={(e) => setEventDate(e.target.value)}
                          />
                        </label>
                        <label>
                          Agreement or invoice reference
                          <input
                            className={input}
                            value={reference}
                            onChange={(e) => setReference(e.target.value)}
                          />
                        </label>
                        {kind === 'Sale' && (
                          <label>
                            Agreed amount including currency
                            <input
                              className={input}
                              value={amount}
                              onChange={(e) => setAmount(e.target.value)}
                            />
                          </label>
                        )}
                        <button
                          className={button}
                          disabled={!o.verified || !!identityIssue(o, objects)}
                          onClick={() => addEvent(o)}
                        >
                          Record and update availability
                        </button>
                      </div>
                    )}
                    {events
                      .filter((m) => m.objectId === o.id)
                      .map((m) => (
                        <p key={m.id}>
                          {m.date} · {m.kind} · {m.reference} · {m.amount}
                        </p>
                      ))}
                    <button
                      className={button}
                      disabled={events.some((m) => m.objectId === o.id)}
                      onClick={() => {
                        setObjects((old) => old.filter((x) => x.id !== o.id));
                        setSelected((old) => old.filter((x) => x !== o.id));
                      }}
                    >
                      Remove session object
                    </button>
                  </div>
                ))}
            </article>
          );
        })}
      </div>
      <div className="space-y-2 border border-black/15 p-3">
        <h3>Exports</h3>
        <input
          className={input}
          aria-label="Consignee"
          placeholder="Consignee"
          value={recipient}
          onChange={(e) => setRecipient(e.target.value)}
        />
        <button
          className={button}
          disabled={!recipient.trim() || !objects.some((o) => selected.includes(o.id) && usable(o))}
          onClick={() =>
            exportCSV(
              consignmentCSV(
                objects.filter((o) => selected.includes(o.id) && usable(o)),
                catalogue,
                recipient,
              ),
              'consignment-list.csv',
            )
          }
        >
          Export selected consignment list
        </button>
        <button
          className={button}
          disabled={!objects.length}
          onClick={() => exportCSV(objectPatchCSV(objects), 'private-object-amendments.csv')}
        >
          Export private object amendments
        </button>
        <button
          className={button}
          disabled={!catalogue.some((c) => imageFor(c))}
          onClick={() =>
            exportCSV(
              imagePatchCSV(
                catalogue,
                Object.fromEntries(catalogue.map((c) => [c.catalogueId, imageFor(c)?.url || ''])),
              ),
              'image-link-amendments.csv',
            )
          }
        >
          Export image mapping
        </button>
        <button
          className={button}
          disabled={!events.length}
          onClick={() => exportCSV(movementCSV(events), 'private-movements.csv')}
        >
          Export private movements
        </button>
        <p className="text-xs">
          Amendment files are for review against the master, not replacement registers.
        </p>
      </div>
    </fieldset>
  );
}
