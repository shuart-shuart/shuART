import { selectFile, selectImages } from './portfolio/picker';
import { connect } from './portfolio/drive';
import { DriveError, buildMemory, findMemory, imageFileId, readImage, readMemory, readWorkbook, restoreMemory, writeMemory } from './portfolio/memory';
import { useStudio, type MemoryLink } from './StudioSession';
import { table, encodeTable } from './portfolio/workbook';
import { privateImage, localImage, readFile } from './portfolio/drive';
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
  const { pickerKey, setPickerKey } = useStudio()!;
  async function choose(c?: RegisterCandidate) {
    setBusy(true);
    try {
      const result = await selectFile(c ? 'photo' : 'inventory', pickerKey);
      if (!result) return;
      const url = 'https://drive.google.com/file/d/' + result.id + '/view';
      if (c) {
        if (
          c.imageLink &&
          c.imageLink !== url &&
          !confirm('Different Drive file. Use it only as a temporary certificate reference?')
        )
          return;
        attach(c.catalogueId, await privateImage(url, result.token));
        setStatus('Private image loaded for this session.');
      } else {
        setMemory((m) => ({ ...m, workbookId: result.id }));
        await load(await readFile(url, result.token));
      }
    } catch {
      setStatus('Selection failed. Check Picker setup or use a local file.');
    } finally {
      setBusy(false);
    }
  }
  const archive = useMemo(
    () => PUBLISHED_ARCHIVE.entries.filter((e) => isPubliclyVisible(e) && e.type !== 'note'),
    [],
  );
  const { photos, attach, catalogue, setCatalogue, objects, setObjects, replace, events, setEvents, digest, memory, setMemory } =
    useStudio()!;
  const missingImages = catalogue.filter((c) => memory.missing.includes(c.catalogueId));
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
      progress: missing.length ? missing.length + ' images could not be opened yet.' : 'All private images loaded.',
    }));
  }

  /** One click per visit: sign in, open the workbook, restore your saved changes, load private images. */
  async function openFromDrive() {
    setBusy(true);
    try {
      setStatus('Opening from Google Drive…');
      const token = await connect();
      const memoryId = await findMemory(token);
      const raw = memoryId ? await readMemory(token, memoryId) : '';
      const saved = raw ? (JSON.parse(raw) as { workbookId?: string }) : {};
      const workbookId = memory.workbookId || saved.workbookId || '';
      if (!workbookId) {
        setMemory((m) => ({ ...m, token, memoryId }));
        setStatus('First time on this account: choose the master workbook once with “Choose Excel from Drive” below, then press Open again.');
        return;
      }
      let file: File;
      try {
        file = await readWorkbook(token, workbookId);
      } catch {
        setMemory((m) => ({ ...m, token, memoryId, workbookId: '' }));
        setStatus('The editor can no longer read the workbook. Choose it again with “Choose Excel from Drive” below, then press Open.');
        return;
      }
      const next = parseRegisterCSV(encodeTable(await table(file, 'Catalogue')), archive, true);
      if (!next.length) throw Error('No artwork records found.');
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
      setMemory({ token, memoryId, workbookId, savedAt: raw ? 'restored' : '', state: 'saved', held, note, progress: '', missing: [] });
      setStatus('');
      void loadImages(token, next);
    } catch (e) {
      setStatus(e instanceof DriveError && e.status === 401 ? 'Google access expired. Press Open again.' : 'Could not open from Drive. Check the account and try again, or load the workbook by hand below.');
    } finally {
      setBusy(false);
    }
  }

  async function grantImages() {
    setBusy(true);
    try {
      const picked = await selectImages(pickerKey);
      if (!picked) return;
      await loadImages(picked.token, missingImages);
    } catch {
      setStatus('Image selection failed. Check the Picker key.');
    } finally {
      setBusy(false);
    }
  }

  // Autosave to the Drive memory file a few seconds after each change.
  const saveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const first = useRef(true);
  const mappingKey = catalogue.map((c) => c.catalogueId + ':' + c.parentId + ':' + (c.imageId || '')).join('|');
  async function saveNow(token = memory.token) {
    if (!memory.workbookId || !catalogue.length) return;
    // An invalid price or duplicate designation could not be reopened, so wait until it is fixed.
    if (!canResume(objects)) return setMemory((m) => ({ ...m, state: 'blocked' }));
    setMemory((m) => ({ ...m, state: 'saving' }));
    try {
      const id = await writeMemory(token, memory.memoryId, buildMemory(memory.workbookId, digest, objects, events, catalogue, memory.held));
      setMemory((m) => ({ ...m, token, memoryId: id, savedAt: new Date().toISOString(), state: 'saved' }));
    } catch (e) {
      setMemory((m) => ({ ...m, state: e instanceof DriveError && e.status === 401 ? 'expired' : 'error' }));
    }
  }
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (memory.state === 'off' || !memory.token) return;
    setMemory((m) => (m.state === 'saved' ? { ...m, state: 'saving' } : m)); // unsaved until written
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => void saveNow(), 2500);
    return () => clearTimeout(saveTimer.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [objects, events, mappingKey]);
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
  const [drive, setDrive] = useState('');
  const [query, setQuery] = useState(''),
    [filter, setFilter] = useState('all'),
    [grid, setGrid] = useState(true),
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
      const next = parseRegisterCSV(encodeTable(await table(f, 'Catalogue')), archive, true);
      if (!next.length) throw Error('No artwork records found.');
      if (
        catalogue.length &&
        !window.confirm(
          'Replace catalogue and clear ALL studio forms, images and records? Export your changes first.',
        )
      )
        return;
      replace(next, await fingerprint(f));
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
          <span className="text-xs" role="status">
            {memory.state === 'off'
              ? 'Not connected. Changes are not remembered until you open from Drive.'
              : memory.state === 'saving'
                ? 'Saving to Drive…'
                : memory.state === 'saved'
                  ? memory.savedAt && memory.savedAt !== 'restored'
                    ? 'Saved to Drive ' + new Date(memory.savedAt).toLocaleTimeString()
                    : 'Up to date with Drive'
                  : memory.state === 'blocked'
                    ? 'Not saved: fix the invalid price or duplicate edition shown on an object.'
                    : memory.state === 'expired'
                      ? 'Google access expired. Press Save now.'
                      : 'Last save failed. Press Save now.'}
          </span>
          {(memory.state === 'expired' || memory.state === 'error') && (
            <button
              className={button}
              disabled={busy}
              onClick={async () => {
                try {
                  await saveNow(await connect());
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
        {missingImages.length > 0 && (
          <div className="text-xs space-y-1">
            <p>
              The editor can only open Drive images you have chosen for it. Do this once: press the button,
              open the inventory image folder, select all images (Ctrl/Cmd + A) and press Select. Needs the
              Picker key under “Read master from Google Drive”.
            </p>
            <button className={button} disabled={busy || !pickerKey} onClick={() => void grantImages()}>
              Give access to {missingImages.length} images
            </button>
          </div>
        )}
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
      <details>
        <summary>Read master from Google Drive</summary>
        <label>
          Optional Google Picker browser key for this session
          <input
            className={input}
            type="password"
            autoComplete="off"
            value={pickerKey}
            onChange={(e) => setPickerKey(e.target.value)}
          />
        </label>
        <p>
          Use only a restricted browser key for the studio Google project. Clear studio session to forget it.
          Never enter a client secret.
        </p>
        <button className={button} disabled={!pickerKey || busy} onClick={() => choose()}>
          Choose Excel from Drive
        </button>
        <p>
          Requires existing app access to this Excel file. If unavailable, choose the downloaded workbook
          above. No changes are written to Drive.
        </p>
        <input
          className={input}
          aria-label="Excel Drive link"
          value={drive}
          onChange={(e) => setDrive(e.target.value)}
        />
        <button
          className={button}
          disabled={busy || !drive}
          onClick={async () => {
            setBusy(true);
            try {
              await load(await readFile(drive));
            } catch {
              setStatus('Cannot read file. Check app access or choose the local workbook.');
            } finally {
              setBusy(false);
            }
          }}
        >
          Load Excel
        </button>
      </details>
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
        <button className={button} onClick={() => setGrid(!grid)}>
          {grid ? 'List view' : 'Grid view'}
        </button>
      </div>
      <div className={grid ? 'grid gap-3 sm:grid-cols-2 lg:grid-cols-3' : 'space-y-3'}>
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
                {pickerKey && (
                  <button className={button} onClick={() => choose(c)}>
                    Choose image from Drive
                  </button>
                )}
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
                          onChange={(e) => change(o.id, { [k]: e.target.value })}
                        />
                      </label>
                    ))}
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
