import {identityIssue,fingerprint} from './portfolio/inventory';
import {validMoney,designation} from './portfolio/validation';
import {useStudio} from './StudioSession';
import {applicationEntries} from './portfolio/register';
import React, { useMemo, useState } from 'react';
import { PUBLISHED_ARCHIVE } from '../../services/storage';
import { isPubliclyVisible } from '../../services/visibility';
import type { Entry, EntryImage } from '../../types';

import {
  images,
  localDate,
  PRESETS,
  CONTENT_FIELDS,
  DEFAULT_CONTENT,
  HISTORY_KEY,
  fileName,
  validateConfig,
  readHistory,
  download,
  SALE_FIELDS,
  parseSaleCSV,
  chosenImages,
  compose,
  options,
  included,
  type Extras,
  type Config,
  type DescriptionMode,
  type ContentOptions,
  type Override,
  type HistoryItem,
  type SaleObject,
  type SaleFields,
  type Page,
} from './portfolio/model';
import { layout, makeRequests, Preview, type Presentation } from './portfolio/layout';
import { diagnostic, draftFailure, api, authorize, loadGoogle, pdfBlob } from './portfolio/google';
import { parseRegisterCSV, registerObject, type RegisterCandidate } from './portfolio/register';
const about = PUBLISHED_ARCHIVE.settings.about;
const choices = options(about);
export function PortfolioBuilderPilot() {
  const archive = useMemo(
    () => PUBLISHED_ARCHIVE.entries.filter((e) => isPubliclyVisible(e) && e.type !== 'note'),
    [],
  );
  const studio=useStudio();
  const individual=useMemo(()=>applicationEntries(studio?.catalogue||[],archive),[studio?.catalogue,archive]);
  const works=useMemo(()=>[...individual,...archive],[individual,archive]);
  const brief=studio?.brief;
  const missing=brief?.ids.filter(id=>!individual.some(e=>e.id==='catalogue-'+id))||[];
  const [application,setApplication]=useState('');
  const [sequence, setSequence] = useState<string[]>([]);
  const [preset, setPreset] = useState(0);

  const [maxImages, setMaxImages] = useState(3);
  const [salesMode, setSalesMode] = useState(false);
  const appRecipient = useState('');
  const saleRecipient = useState('');
  const [recipient, setRecipient] = salesMode ? saleRecipient : appRecipient;
  const appTitle = useState('Selected works');
  const saleTitle = useState('Sales portfolio');
  const [title, setTitle] = salesMode ? saleTitle : appTitle;
  const applicationLimit = useState(15),
    salesLimit = useState(30);
  const [limit, setLimit] = salesMode ? salesLimit : applicationLimit;
  const applicationDate = useState(localDate),
    salesDate = useState(localDate);
  const [date, setDate] = salesMode ? salesDate : applicationDate;
  const [descriptionMode, setDescriptionMode] = useState<DescriptionMode>('short');
  const [content, setContent] = useState<ContentOptions>(DEFAULT_CONTENT);
  const [overrides, setOverrides] = useState<Record<string, Override>>({});
  function override(id: string, change: Partial<Override>) {
    setOverrides((old) => ({ ...old, [id]: { ...old[id], ...change } }));
  }
  const [extras, setExtras] = useState<Extras>({ bio: false, statement: false, highlights: false });
  const [preview, setPreview] = useState(false);
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [ready, setReady] = useState(false);
  const [deckId, setDeckId] = useState('');
  const [complete, setComplete] = useState(false);

  const [saleObjects, setSaleObjects] = useState<SaleObject[]>([]);
  // Invalidate even when the operator changes a price back to its old value.
  React.useLayoutEffect(()=>{
    if(!studio)return;
    setSaleObjects(old=>!old.some(s=>s.catalogueId)?old:old.map(s=>{
      if(!s.catalogueId)return s;
      const o=studio.objects.find(x=>x.id===s.id && x.catalogueId===s.catalogueId);
      const c=studio.catalogue.find(x=>x.catalogueId===s.catalogueId);
      if(!o || !c?.parentId)return {...s,confirmed:false,availability:'unconfirmed',imageId:'',price:'',edition:''};
      return {...s,confirmed:false,edition:o.edition,price:o.retail,parentId:c.parentId,imageId:c.imageId||'',
        availability:!o.verified||identityIssue(o,studio.objects)||o.status==='consigned'||o.status==='unverified'?'unconfirmed':o.status};
    }));
  },[studio?.objects,studio?.catalogue]);
  const [temporary, setRegister] = useState<RegisterCandidate[]>([]);
  const register = studio?.catalogue.length ? studio.catalogue.filter(c=>c.physical!==false) : temporary;
  const [registerQuery, setRegisterQuery] = useState('');
  const [registerParents, setRegisterParents] = useState<Record<string,string>>({});
  async function importRegister(file: File) {
    setBusy(true);
    try {
      if (file.size > 2_000_000) throw Error('CSV exceeds 2 MB.');
      const candidates = parseRegisterCSV(await file.text(), archive,!!studio);
      if (!candidates.length) throw Error('No individual artwork rows found.');
      if(studio)studio.replace(candidates,await fingerprint(file));else setRegister(candidates);
      setRegisterParents({});
      setStatus('Loaded ' + candidates.length + ' artwork records. Choose an artwork and verify its edition, image and availability.');
    } catch (e) { setStatus(e instanceof Error ? e.message : 'Invalid catalogue CSV.'); }
    finally { setBusy(false); }
  }
  const [saleSelection, setSaleSelection] = useState<string[]>([]);
  const [saleFields, setSaleFields] = useState<SaleFields>({
    size: true,
    edition: true,
    price: true,
    availability: true,
  });
  const [parentId, setParentId] = useState('');
  const [objectTitle, setObjectTitle] = useState('');
  function changeSale(id: string, patch: Partial<SaleObject>) {
    setSaleObjects((old) => old.map((o) => (o.id === id ? { ...o, ...patch } : o)));
  }
  function addSale() {
    if (!archive.some((e) => e.id === parentId) || !objectTitle.trim()) return;
    const id = crypto.randomUUID();
    setSaleObjects((old) => [
      ...old,
      {
        id,
        parentId,
        title: objectTitle.trim(),
        size: '',
        edition: '',
        price: '',
        availability: 'unconfirmed',
        confirmed: false,
      },
    ]);
    setSaleSelection((old) => [...old, id]);
    setObjectTitle('');
  }
  async function importSales(file: File) {
    setBusy(true);
    try {
      if (file.size > 2_000_000) throw Error('CSV exceeds 2 MB.');
      const objects = parseSaleCSV(await file.text(), archive);
      setSaleObjects((old) => [...old, ...objects]);
      setStatus(
        'Imported ' +
          objects.length +
          ' objects. Confirm prices and availability individually before export.',
      );
    } catch (e) {
      setStatus(e instanceof Error ? e.message : 'Invalid CSV.');
    } finally {
      setBusy(false);
    }
  }

  const [history, setHistory] = useState<HistoryItem[]>(() => readHistory(works, about));
  const [remember, setRemember] = useState(false);
  const [generatedName, setGeneratedName] = useState('portfolio');
  const config = (): Config => ({
    version: 1,
    sequence,
    preset,
    limit: applicationLimit[0],
    maxImages,
    recipient: appRecipient[0],
    title: appTitle[0],
    date: applicationDate[0],
    descriptionMode,
    content,
    overrides,
    extras,
  });
  function restore(raw: unknown) {
    const c = validateConfig(raw, works, about);
    setSalesMode(false);
    setApplication('');
    setSequence(c.sequence);
    setPreset(c.preset);
    setLimit(c.limit);
    setMaxImages(c.maxImages);
    appRecipient[1](c.recipient);
    appTitle[1](c.title);
    setDate(c.date);
    setDescriptionMode(c.descriptionMode);
    setContent(c.content);
    setOverrides(c.overrides);
    setExtras(c.extras);
    setComplete(false);
    setDeckId('');
    setStatus('Configuration restored. Missing archive entries or images are omitted.');
  }
  function saveHistory(next: HistoryItem[]) {
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
      setHistory(next);
      return true;
    } catch {
      setStatus('Browser storage unavailable. Download a configuration backup instead.');
      return false;
    }
  }
  async function importConfig(file: File) {
    setBusy(true);
    try {
      if (file.size > 2_000_000) throw Error('Configuration exceeds 2 MB.');
      restore(JSON.parse(await file.text()));
    } catch (e) {
      setStatus('Invalid configuration. Check the version, fields and size.');
    } finally {
      setBusy(false);
    }
  }

  const selected = sequence.map((id) => works.find((e) => e.id === id)).filter((e): e is Entry => !!e);
  const selectedObjects = saleSelection
    .map((id) => saleObjects.find((o) => o.id === id))
    .filter((o): o is SaleObject => !!o);
  const pages: Page[] = salesMode
    ? [
        { kind: 'cover' },
        ...selectedObjects.flatMap((o) => {
          const e = archive.find((e) => e.id === o.parentId);
          return e ? [{ kind: 'sale' as const, entry: e, object: o, images: o.imageId === undefined && !o.catalogueId ? chosenImages(e, 1, {}) : images(e).filter(im => im.id === o.imageId).slice(0, 1) }] : [];
        }),
      ]
    : compose(selected, maxImages, overrides, extras, about);
  const hasSelection = salesMode ? selectedObjects.length > 0 : selected.length > 0 && selected.length===sequence.length;
  const salesReady =
    !salesMode ||
    selectedObjects.every(
      (o) =>
        o.confirmed &&
        o.title.trim() &&
        (!o.edition.trim() || !!designation(o.edition)) &&
        (!o.catalogueId || (designation(o.edition) && o.imageId && images(archive.find(e=>e.id===o.parentId)!).some(im=>im.id===o.imageId))) &&
        o.availability !== 'unconfirmed' &&
        (!saleFields.price || o.availability === 'nfs' || validMoney(o.price)),
    );
  // Associate exports with the inputs used when generation started, including edits during OAuth.
  const revision = useMemo(
    () => Symbol(),
    [
      salesMode,
      works,
      sequence,
      preset,
      limit,
      maxImages,
      recipient,
      title,
      date,
      descriptionMode,
      content,
      overrides,
      extras,
      salesMode ? studio?.objects : null,
      saleObjects,
      saleSelection,
      saleFields,
    ],
  );
  const [generatedRevision, setGeneratedRevision] = useState<symbol>();
  const plan = useMemo(
    () =>
      layout(
        pages,
        title,
        recipient,
        date,
        descriptionMode,
        content,
        overrides,
        salesMode,
        saleFields,
        extras.compact,
      ),
    [revision],
  );
  const [issues, setIssues] = useState<string[]>([]);
  // Browser maxlength silently drops pasted characters before layout can measure them.
  const textLimits: string[] = [];
  if (title.length > 500) textLimits.push('Shorten Cover title to 500 characters or fewer.');
  if (recipient.length > 500) textLimits.push('Shorten Prepared for to 500 characters or fewer.');
  if (!salesMode) {
    for (const e of works) {
      if ((overrides[e.id]?.text?.length ?? 0) > 20000) {
        textLimits.push(`Select ${e.title} and shorten its custom description to 20,000 characters or fewer.`);
      }
    }
  }
  const textBlocked = issues.length > 0 || textLimits.length > 0;
  const [draft, setDraft] = useState<{ revision: symbol; deck: Presentation }>();
  const appDrafts = useState<string[]>([]),
    saleDrafts = useState<string[]>([]);
  const [incomplete, setIncomplete] = salesMode ? saleDrafts : appDrafts;
  const liveRevision = React.useRef<symbol | undefined>(revision);
  React.useLayoutEffect(() => {
    liveRevision.current = revision;
    return () => {
      liveRevision.current = undefined;
    };
  }, [revision]);
  const currentDeck =
    !textBlocked &&
    complete &&
    revision === generatedRevision &&
    salesReady &&
    hasSelection &&
    pages.length <= limit;
  React.useEffect(() => {
    let live = true;
    loadGoogle()
      .then(() => {
        if (live) setReady(true);
      })
      .catch((e) => {
        if (live) setStatus(diagnostic(e, 'LOAD'));
      });
    return () => {
      live = false;
    };
  }, []);
  function move(i: number, delta: number) {
    setSequence((old) => {
      const next = [...old];
      [next[i], next[i + delta]] = [next[i + delta], next[i]];
      return next;
    });
  }
  async function generate() {
    if (textBlocked || busy || !hasSelection || !salesReady || pages.length > limit) return;
    const snapshot = config();
    const name = fileName(title, date);
    setBusy(true);
    setDeckId('');
    setComplete(false);
    setStatus('Connecting to Google…');
    let stage: 'AUTH' | 'CREATE' | 'DRAFT' = 'AUTH';
    try {
      const token = await authorize();
      if (liveRevision.current !== revision) return;
      setStatus('Creating editable Slides…');
      const retry = draft?.revision === revision ? draft.deck : undefined;
      stage = retry ? 'DRAFT' : 'CREATE';
      const deck =
        retry ??
        (await api<Presentation>('https://slides.googleapis.com/v1/presentations', token, {
          title: [title, recipient, date].filter(Boolean).join(' — '),
        }));
      const id = deck.presentationId;
      if (typeof id !== 'string' || !id || !/^[-\w]+$/.test(id)) throw draftFailure('CREATE');
      stage = 'DRAFT';
      setDeckId(id);
      setDraft({ revision, deck });
      setIncomplete((old) => Array.from(new Set([...old, id])));
      const endpoint = 'https://slides.googleapis.com/v1/presentations/' + id;
      if (!deck.pageSize?.width || !deck.pageSize?.height) throw draftFailure('SIZE');
      const requests = makeRequests(plan, deck);
      const matches = (slides: Presentation['slides']) =>
        slides?.length === pages.length &&
        slides.every((slide, i) => slide.objectId === 'studio_page_' + String(i).padStart(3, '0'));
      const existing = retry ? await api<Presentation>(endpoint, token) : deck;
      if (liveRevision.current !== revision) {
        setStatus('Settings changed. Inspect the incomplete deck and generate again.');
        return;
      }
      if (!matches(existing.slides)) {
        if (
          retry &&
          JSON.stringify(existing.slides?.map((s) => s.objectId)) !==
            JSON.stringify(deck.slides?.map((s) => s.objectId))
        )
          throw draftFailure('CHANGED');
        const result = await api<{ replies?: unknown[] }>(endpoint + ':batchUpdate', token, {
          requests,
          ...(deck.revisionId ? { writeControl: { requiredRevisionId: deck.revisionId } } : {}),
        });
        if (!Array.isArray(result?.replies) || result.replies.length !== requests.length)
          throw draftFailure('DRAFT');
      }
      if (liveRevision.current !== revision) {
        setStatus('Settings changed during generation. Review the Drive file and regenerate.');
        return;
      }
      setDraft(undefined);
      setIncomplete((old) => old.filter((x) => x !== id));
      if(!salesMode&&application)studio?.setGenerated(old=>({...old,[application]:'https://docs.google.com/presentation/d/'+id+'/edit'}));
      setGeneratedName(name);
      setGeneratedRevision(revision);
      setComplete(true);
      setStatus('Presentation generated. Review before submitting.');
      if (remember && !salesMode && !sequence.some(id=>id.startsWith('catalogue-')) && !Object.keys(overrides).some(id=>id.startsWith('catalogue-')))
        saveHistory(
          [
            {
              id: deck.presentationId,
              title: name,
              created: new Date().toISOString(),
              pages: pages.length,
              config: snapshot,
            },
            ...readHistory(works, about).filter((h) => h.id !== deck.presentationId),
          ].slice(0, 30),
        );
    } catch (e) {
      setStatus(diagnostic(e, stage));
    } finally {
      setBusy(false);
    }
  }
  async function pdf() {
    if (!deckId || !currentDeck || busy) return;
    setBusy(true);
    let stage: 'AUTH' | 'PDF' = 'AUTH';
    try {
      const token = await authorize();
      if (liveRevision.current !== revision) return;
      stage = 'PDF';
      setStatus('Exporting PDF…');
      const r = await fetch(
        'https://www.googleapis.com/drive/v3/files/' +
          encodeURIComponent(deckId) +
          '/export?mimeType=application%2Fpdf',
        { signal: AbortSignal.timeout(60000), headers: { Authorization: 'Bearer ' + token } },
      );

      const blob = await pdfBlob(r);
      if (liveRevision.current !== revision) return;
      download(blob, generatedName + '.pdf');
      setStatus('PDF downloaded.');
    } catch (e) {
      setStatus(diagnostic(e, stage));
    } finally {
      setBusy(false);
    }
  }
  const inputClass = 'border border-black/20 bg-white p-2 w-full text-sm';
  const btn = 'border border-black/20 px-3 py-2 text-xs disabled:opacity-40 hover:border-black';
  return (
    <section>
      <fieldset disabled={busy} className="space-y-5 min-w-0">
        <div>
          <h2 className="font-editorial text-2xl">Portfolio builder</h2>
          {brief&&!salesMode&&<div className="border p-3">
           <p>Application · {brief.title} · {brief.ids.length} shortlisted</p>
           {missing.length>0?<p role="alert">Choose public images in Inventory before loading {missing.join(', ')}.</p>:
           <button className={btn} onClick={()=>{setApplication(brief.id);setSequence(brief.ids.map(id=>'catalogue-'+id));setTitle(brief.title)}}>Use application shortlist</button>}
           {application===brief.id&&<p>After generation, attach the Slides link in Applications.</p>}
          </div>}
          <p className="text-sm text-black/60">
            Public archive images and optional session-only commercial data. Google account access governs the
            generated files. This editor tab is not server-side access control.
          </p>
        </div>
        <fieldset className="border border-black/15 p-3">
          <legend>Portfolio mode</legend>
          <div className="flex gap-3">
            <button
              className={btn}
              disabled={busy}
              aria-pressed={!salesMode}
              onClick={() => {
                setSalesMode(false);
                setGeneratedName('portfolio');
                setComplete(false);
                setDeckId('');
                setStatus('');
              }}
            >
              Application
            </button>
            <button
              className={btn}
              disabled={busy}
              aria-pressed={salesMode}
              onClick={() => {
                setSalesMode(true);
                setComplete(false);
                setDeckId('');
                setStatus('');
              }}
            >
              Sales
            </button>
          </div>
        </fieldset>
        {salesMode && (
          <fieldset className="border border-black/15 p-3 space-y-3">
            <legend>Saleable objects — session only</legend>
            <p className="text-xs">
              Use only collector-facing data. No buyer names, base prices or internal notes. Imported prices
              are unconfirmed until reviewed. Images are series references, not verified object photographs.
              Sales data stays out of application configurations, portfolio history and URL parameters.
              Clearing Sales removes only this selection and its form data. Shared Inventory stays until Clear studio session. Generated Drive files, downloaded PDFs and
              browser download history remain.
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                className={btn}
                onClick={() =>
                  download(
                    new Blob(['parentId,title,size,edition,price\n'], { type: 'text/csv' }),
                    'sales-import-template.csv',
                  )
                }
              >
                CSV template
              </button>
              <label className="text-xs">
                Import CSV{' '}
                <input
                  autoComplete="off"
                  type="file"
                  accept=".csv,text/csv"
                  disabled={busy}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (f) void importSales(f);
                  }}
                />
              </label>
              <button
                className={btn}
                onClick={() =>
                  download(
                    new Blob(
                      [
                        'parentId,title\n' +
                          archive
                            .map((e) =>
                              [e.id, e.title].map((v) => '"' + v.replace(/"/g, '""') + '"').join(','),
                            )
                            .join('\n'),
                      ],
                      { type: 'text/csv' },
                    ),
                    'archive-object-mapping.csv',
                  )
                }
              >
                Download archive IDs
              </button>
            </div>
            <div className="border border-black/15 p-3 space-y-2">
              <h3 className="font-medium">Private catalogue import</h3>
              <p className="text-xs">Export only the Catalogue worksheet from Excel as UTF-8 CSV. Read locally; no workbook upload or persistent storage. Parent links are matched against the public archive. Historical prices, transactions and internal notes are ignored. Edition specifications are not proof of produced stock.</p>
              {studio?.objects.filter(o=>o.verified&&!identityIssue(o,studio.objects)&&o.status!=='consigned').map(o=>{
                const c=register.find(x=>x.catalogueId===o.catalogueId);
                if(!c||!c.parentId)return null;
                return <button className={btn} key={o.id} disabled={saleObjects.some(s=>s.id===o.id)} onClick={()=>{
                  const candidate=registerObject(c,c.parentId,archive);
                  const availability:SaleObject['availability']=o.status==='consigned'||o.status==='unverified'?'unconfirmed':o.status;
                  setSaleObjects(old=>[...old,{...candidate,id:o.id,edition:o.edition,price:o.retail,availability}]);
                  setSaleSelection(old=>[...old,o.id]);
                }}>Add verified object · {c.catalogueId} · {o.edition}</button>
              })}
              {!studio?.catalogue.length&&<label className="text-xs">Import catalogue CSV <input type="file" accept=".csv,text/csv" onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void importRegister(f); }} /></label>}
              {studio && <p>Verify objects and set their public images in Inventory. Consigned objects require a return before reuse.</p>}
              {!studio && register.length > 0 && <>
                <input className={inputClass} aria-label="Search catalogue" placeholder="Search catalogue ID or artwork" value={registerQuery} onChange={e=>setRegisterQuery(e.target.value)} />
                <p className="text-xs">{register.length} candidate artworks; choose an individual record to add.</p>
                <div className="max-h-80 overflow-auto space-y-2">
                  {register.filter(c => (c.catalogueId+' '+c.title).toLowerCase().includes(registerQuery.toLowerCase())).map(c => {
                    const parent = registerParents[c.catalogueId] ?? c.parentId;
                    return <div key={c.catalogueId} className="border-b border-black/10 py-2 space-y-1">
                      <p>{c.catalogueId} · {c.title}</p>
                      <p className="text-xs">{c.size} · {c.edition}</p>
                      <select aria-label={'Archive parent for '+c.catalogueId} className={inputClass} value={parent} onChange={e=>setRegisterParents(old=>({...old,[c.catalogueId]:e.target.value}))}>
                        <option value="">Choose matching public artwork or series</option>
                        {archive.map(e=><option key={e.id} value={e.id}>{e.title}</option>)}
                      </select>
                      <button className={btn} disabled={!parent} onClick={()=>{const o=registerObject(c,parent,archive);setSaleObjects(old=>[...old,o]);setSaleSelection(old=>[...old,o.id]);}}>Add edition candidate</button>
                    </div>;
                  })}
                </div>
              </>}
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <label>
                Parent artwork
                <select className={inputClass} value={parentId} onChange={(e) => setParentId(e.target.value)}>
                  <option value="">Choose work or series</option>
                  {archive.map((e) => (
                    <option value={e.id} key={e.id}>
                      {e.title}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Individual object title
                <input
                  autoComplete="off"
                  className={inputClass}
                  value={objectTitle}
                  onChange={(e) => setObjectTitle(e.target.value)}
                />
              </label>
            </div>
            <button className={btn} disabled={!parentId || !objectTitle.trim() || busy} onClick={addSale}>
              Add object
            </button>
            <div className="grid gap-2 sm:grid-cols-2">
              {SALE_FIELDS.map(([k, l]) => (
                <label key={k}>
                  <input
                    autoComplete="off"
                    type="checkbox"
                    checked={saleFields[k]}
                    onChange={(e) => setSaleFields((old) => ({ ...old, [k]: e.target.checked }))}
                  />{' '}
                  {l}
                </label>
              ))}
            </div>
            {saleObjects.map((o) => (
              <div key={o.id} className="border border-black/15 p-3 space-y-2">
                <label>
                  <input
                    autoComplete="off"
                    type="checkbox"
                    checked={saleSelection.includes(o.id)}
                    onChange={(e) =>
                      setSaleSelection((old) =>
                        e.target.checked ? [...old, o.id] : old.filter((id) => id !== o.id),
                      )
                    }
                  />{' '}
                  Include {o.title}
                </label>
                {o.catalogueId && <p className="text-xs">Catalogue: {o.catalogueId}. Edit linked objects and public images in Inventory. Remove deleted objects from this selection.</p>}
                <label className="block">Artwork image
                  <select disabled={!!studio && !!o.catalogueId} className={inputClass} value={o.imageId ?? '__default'} onChange={e=>changeSale(o.id,{imageId:e.target.value==='__default'?undefined:e.target.value,confirmed:false})}>
                    {!o.catalogueId && <option value="__default">First series reference image</option>}
                    <option value="">No image</option>
                    {images(archive.find(e=>e.id===o.parentId)!).map((im,i)=><option key={im.id} value={im.id}>{im.caption || im.alt || 'Image '+(i+1)}</option>)}
                  </select>
                </label>
                {o.imageId && images(archive.find(e=>e.id===o.parentId)!).filter(im=>im.id===o.imageId).map(im=><img key={im.id} src={im.url} alt={im.alt || 'Selected artwork reference'} className="max-h-32 object-contain" />)}
                <div className="grid gap-2 sm:grid-cols-2">
                  {(['title', 'size', 'edition', 'price'] as const).map((k) => (
                    <label key={k}>
                      {k === 'price' ? 'Retail price (include currency)' : k}
                      <input
                        autoComplete="off"
                        className={inputClass}
                        disabled={!!studio && !!o.catalogueId} value={o[k]}
                        onChange={(e) => changeSale(o.id, { [k]: e.target.value, confirmed: false })}
                      />
                    </label>
                  ))}
                  <label>
                    Availability
                    <select
                      className={inputClass}
                      disabled={!!studio && !!o.catalogueId} value={o.availability}
                      onChange={(e) =>
                        changeSale(o.id, {
                          availability: e.target.value as SaleObject['availability'],
                          confirmed: false,
                        })
                      }
                    >
                      {(['unconfirmed', 'available', 'reserved', 'sold', 'nfs'] as const).map((v) => (
                        <option key={v}>{v}</option>
                      ))}
                    </select>
                  </label>
                </div>
                <label className="block">
                  <input
                    autoComplete="off"
                    type="checkbox"
                    checked={o.confirmed}
                    disabled={o.availability === 'unconfirmed' || !o.title.trim()}
                    onChange={(e) => changeSale(o.id, { confirmed: e.target.checked })}
                  />{' '}
                  I confirm this object's current retail price and availability
                </label>
                <button
                  className={btn}
                  onClick={() => {
                    setSaleObjects((old) => old.filter((x) => x.id !== o.id));
                    setSaleSelection((old) => old.filter((id) => id !== o.id));
                  }}
                >
                  Remove object
                </button>
              </div>
            ))}
            <button
              className={btn}
              disabled={busy}
              onClick={() => {
                if (
                  window.confirm(
                    'Clear this sales selection? Shared inventory stays in memory until Clear studio session. Drive files, downloaded PDFs and browser download history will remain.',
                  )
                ) {
                  setDraft(undefined);
                  setIncomplete([]);
                  setStatus('Sales session cleared.');
                  setGeneratedName('portfolio');
                  setParentId('');
                  salesDate[1](localDate());
                  salesLimit[1](30);
                  setSaleFields({ size: true, edition: true, price: true, availability: true });
                  setSaleObjects([]);
                  setRegister([]);
                  setRegisterQuery('');
                  setRegisterParents({});
                  setSaleSelection([]);
                  saleRecipient[1]('');
                  saleTitle[1]('Sales portfolio');
                  setObjectTitle('');
                  setDeckId('');
                  setComplete(false);
                }
              }}
            >
              Clear sales session
            </button>
            {!salesReady && (
              <p role="alert">Check image, edition (Unique or 1/3), availability and price (e.g. SGD 100), then confirm each selected object.</p>
            )}
          </fieldset>
        )}
        {!salesMode && (
          <fieldset className="border border-black/15 p-3 space-y-2">
            <legend>Reuse a portfolio</legend>
            <div className="flex flex-wrap gap-2 items-center">
              <button
                disabled={busy || salesMode || textLimits.length > 0}
                className={btn}
                onClick={() =>
                  download(
                    new Blob([JSON.stringify(config(), null, 2)], { type: 'application/json' }),
                    fileName(title, date) + '.json',
                  )
                }
              >
                Save configuration
              </button>
              <label className="text-xs">
                Restore configuration{' '}
                <input
                  autoComplete="off"
                  disabled={busy}
                  type="file"
                  accept=".json,application/json"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (f) void importConfig(f);
                  }}
                />
              </label>
            </div>
            <p className="text-xs text-black/60">
              Configuration files contain selection IDs, recipient, custom text and settings. Keep them
              private. No photographs or access tokens are saved.
            </p>
            <label className="block text-sm">
              <input
                autoComplete="off"
                type="checkbox"
                checked={remember && !salesMode}
                disabled={salesMode}
                onChange={(e) => setRemember(e.target.checked)}
              />{' '}
              Save successful generation history on this browser (catalogue selections excluded)
            </label>
            <details>
              <summary className="text-sm cursor-pointer">Generation history ({history.length})</summary>
              <p className="text-xs">
                Stored on this device, not synced or protected by Google login. Clear on shared devices.
              </p>
              {history.map((h) => (
                <div key={h.id} className="flex gap-2 flex-wrap items-center border-b py-2 text-xs">
                  <span className="flex-1">
                    {h.title} · {h.pages} pages · {h.created.slice(0, 10)}
                  </span>
                  <a
                    className={btn}
                    href={'https://docs.google.com/presentation/d/' + encodeURIComponent(h.id) + '/edit'}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Open Slides
                  </a>
                  <button
                    disabled={busy}
                    className={btn}
                    onClick={() => {
                      try {
                        restore(h.config);
                      } catch (e) {
                        setStatus(String(e));
                      }
                    }}
                  >
                    Reuse
                  </button>
                  <button
                    disabled={busy}
                    className={btn}
                    onClick={() => saveHistory(history.filter((x) => x.id !== h.id))}
                  >
                    Forget
                  </button>
                </div>
              ))}
              {history.length > 0 && (
                <button
                  className={btn}
                  disabled={busy}
                  onClick={() => {
                    if (window.confirm('Clear local portfolio history? Google Slides files are not deleted.'))
                      saveHistory([]);
                  }}
                >
                  Clear local history
                </button>
              )}
            </details>
          </fieldset>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          {!salesMode && (
            <>
              <label>
                Preset
                <select
                  className={inputClass}
                  value={preset}
                  onChange={(e) => {
                    const i = Number(e.target.value);
                    setPreset(i);
                    setLimit(PRESETS[i].limit);
                    setMaxImages(PRESETS[i].images);
                  }}
                >
                  {PRESETS.map((p, i) => (
                    <option key={p.name} value={i}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
            </>
          )}
          <label>
            Prepared for
            <input
              autoComplete="off"
              className={inputClass}
              value={recipient}
              onChange={(e) => setRecipient(e.target.value)}
            />
          </label>
          <label>
            Cover title
            <input
              autoComplete="off"
              className={inputClass}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>
          <label>
            Date
            <input
              autoComplete="off"
              className={inputClass}
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </label>
          <label>
            Maximum pages
            <input
              autoComplete="off"
              className={inputClass}
              type="number"
              min={2}
              max={100}
              value={limit}
              onChange={(e) => setLimit(Math.trunc(Math.max(2, Math.min(100, Number(e.target.value) || 2))))}
            />
          </label>
          {!salesMode && (
            <>
              <label>
                Images per work
                <input
                  autoComplete="off"
                  className={inputClass}
                  type="number"
                  min={1}
                  max={8}
                  value={maxImages}
                  onChange={(e) =>
                    setMaxImages(Math.trunc(Math.max(1, Math.min(8, Number(e.target.value) || 1))))
                  }
                />
              </label>
            </>
          )}
          {!salesMode && (
            <>
              <label>
                Default description
                <select
                  className={inputClass}
                  value={descriptionMode}
                  onChange={(e) => setDescriptionMode(e.target.value as DescriptionMode)}
                >
                  <option value="none">None</option>
                  <option value="short">Archive short description</option>
                  <option value="full">Archive full text</option>
                  <option value="custom">Custom (enter per artwork)</option>
                </select>
              </label>
            </>
          )}
        </div>
        {!salesMode && (
          <>
            <fieldset className="border border-black/15 p-3">
              <legend>Artwork information</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {CONTENT_FIELDS.map(([key, label]) => (
                  <label key={key} className="text-sm">
                    <input
                      autoComplete="off"
                      type="checkbox"
                      checked={content[key]}
                      onChange={(e) => setContent((old) => ({ ...old, [key]: e.target.checked }))}
                    />{' '}
                    {label}
                  </label>
                ))}
              </div>
              <p className="text-xs text-black/60 mt-2">
                Empty fields are omitted. Resolve any text warnings below the page plan before generation.
              </p>
            </fieldset>
          </>
        )}
        {!salesMode && (
          <>
            <fieldset className="border border-black/15 p-3">
              <legend>Additional pages</legend>
              {choices.map((o) => (
                <label key={o.id} className="block text-sm py-1">
                  <input
                    autoComplete="off"
                    type="checkbox"
                    checked={included(extras, o)}
                    onChange={() =>
                      setExtras({
                        ...extras,
                        items: choices
                          .filter((x) => (x.id === o.id ? !included(extras, x) : included(extras, x)))
                          .map((x) => x.id),
                      })
                    }
                  />{' '}
                  {o.title} {o.group === 'statement' ? '· ' + o.text.split('\n')[0].slice(0, 60) : ''} · 1
                  page
                </label>
              ))}
              <label className="block mt-2 text-sm">
                <input
                  autoComplete="off"
                  type="checkbox"
                  checked={!!extras.compact}
                  onChange={() => setExtras({ ...extras, compact: !extras.compact })}
                />{' '}
                Compact text on additional pages
              </label>
            </fieldset>
          </>
        )}
        <div className={salesMode ? '' : 'grid gap-4 md:grid-cols-2'}>
          {!salesMode && (
            <div>
              <label>
                {selected.length!==sequence.length && <span role="alert">Missing catalogue match. Restore the image in Inventory.</span>}Search published works and matched catalogue items
                <input
                  autoComplete="off"
                  className={inputClass}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </label>
              <div className="max-h-96 overflow-auto border border-black/10 p-3">
                {works
                  .filter((e) =>
                    (e.id+' '+e.title + ' ' + (e.titleZh || '')).toLowerCase().includes(query.toLowerCase()),
                  )
                  .map((e) => (
                    <label className="block py-2 text-sm" key={e.id}>
                      <input
                        autoComplete="off"
                        type="checkbox"
                        checked={sequence.includes(e.id)}
                        onChange={(v) =>
                          setSequence((old) =>
                            v.target.checked ? [...old, e.id] : old.filter((id) => id !== e.id),
                          )
                        }
                      />{' '}
                      {e.id.startsWith('catalogue-')?e.id.slice(10)+' · ':''}{e.title} ({images(e).length} images)
                    </label>
                  ))}
              </div>
            </div>
          )}
          <div>
            <h3 className="font-editorial text-lg">Selection and page plan</h3>
            {!salesMode &&
              selected.map((e, i) => (
                <div key={e.id} className="flex items-center gap-2 border-b py-2 text-sm">
                  <span className="flex-1 italic">{e.title}</span>
                  <button className={btn} disabled={i === 0} onClick={() => move(i, -1)}>
                    ↑
                  </button>
                  <button className={btn} disabled={i === selected.length - 1} onClick={() => move(i, 1)}>
                    ↓
                  </button>
                </div>
              ))}
            {!salesMode &&
              selected.map((e) => (
                <details key={'images-' + e.id} className="border-b py-2 text-sm">
                  <summary>
                    Choose images — {e.title} ·{' '}
                    {overrides[e.id]?.imageIds?.length ?? chosenImages(e, maxImages, overrides).length}{' '}
                    selected · {chosenImages(e, maxImages, overrides).length} exportable
                  </summary>
                  <p className="text-xs">
                    First selected image is the introduction; raise Images per work, move an excluded image up
                    or deselect another to replace it.
                  </p>
                  <button className={btn} onClick={() => override(e.id, { imageIds: undefined })}>
                    Reset image selection
                  </button>
                  <div className="grid grid-cols-2 gap-2">
                    {images(e).map((im) => {
                      const ids =
                        overrides[e.id]?.imageIds ??
                        images(e)
                          .slice(0, maxImages)
                          .map((x) => x.id);
                      const i = ids.indexOf(im.id);
                      return (
                        <div key={im.id} className="border p-1">
                          <img
                            src={im.url}
                            alt={im.alt || im.caption || e.title}
                            loading="lazy"
                            className="w-full h-24 object-contain"
                          />
                          <label>
                            <input
                              autoComplete="off"
                              type="checkbox"
                              checked={i >= 0}
                              onChange={(v) =>
                                override(e.id, {
                                  imageIds: v.target.checked
                                    ? [...ids, im.id]
                                    : ids.filter((x) => x !== im.id),
                                })
                              }
                            />{' '}
                            {i >= maxImages
                              ? 'Excluded · above limit'
                              : i === 0
                                ? 'Introduction'
                                : i > 0
                                  ? 'Image ' + (i + 1)
                                  : 'Include'}
                          </label>
                          {i >= 0 && (
                            <span>
                              <button
                                className={btn}
                                disabled={i === 0}
                                onClick={() => {
                                  const next = [...ids];
                                  [next[i - 1], next[i]] = [next[i], next[i - 1]];
                                  override(e.id, { imageIds: next });
                                }}
                              >
                                ↑
                              </button>
                              <button
                                className={btn}
                                disabled={i === ids.length - 1}
                                onClick={() => {
                                  const next = [...ids];
                                  [next[i + 1], next[i]] = [next[i], next[i + 1]];
                                  override(e.id, { imageIds: next });
                                }}
                              >
                                ↓
                              </button>
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </details>
              ))}
            {!salesMode &&
              selected.map((e) => (
                <details key={'options-' + e.id} className="border-b py-2 text-sm">
                  <summary className="cursor-pointer">Content overrides — {e.title}</summary>
                  <label>
                    Description
                    <select
                      className={inputClass}
                      value={overrides[e.id]?.description || ''}
                      onChange={(v) =>
                        override(e.id, {
                          description: (v.target.value || undefined) as DescriptionMode | undefined,
                        })
                      }
                    >
                      <option value="">Use portfolio default</option>
                      <option value="none">None</option>
                      <option value="short">Archive short description</option>
                      <option value="full">Archive full text</option>
                      <option value="custom">Custom</option>
                    </select>
                  </label>
                  {(overrides[e.id]?.description || descriptionMode) === 'custom' && (
                    <textarea
                      autoComplete="off"
                      className={inputClass}
                      rows={4}
                      value={overrides[e.id]?.text || ''}
                      onChange={(v) => override(e.id, { text: v.target.value })}
                      placeholder="Portfolio-only description"
                    />
                  )}
                  <div className="grid gap-2 mt-2">
                    {CONTENT_FIELDS.map(([key, label]) => (
                      <label key={key} className="flex justify-between gap-2">
                        {label}
                        <select
                          value={
                            overrides[e.id]?.fields?.[key] === undefined
                              ? 'inherit'
                              : String(overrides[e.id]?.fields?.[key])
                          }
                          onChange={(v) => {
                            const f = { ...overrides[e.id]?.fields };
                            if (v.target.value === 'inherit') delete f[key];
                            else f[key] = v.target.value === 'true';
                            override(e.id, { fields: f });
                          }}
                        >
                          <option value="inherit">Default</option>
                          <option value="true">Include</option>
                          <option value="false">Omit</option>
                        </select>
                      </label>
                    ))}
                  </div>
                </details>
              ))}
            <p className="py-2 text-sm">
              {pages.length} / {limit} pages
            </p>
            <ol className="text-xs space-y-1">
              {pages.map((p, i) => (
                <li key={i}>
                  {i + 1}.{' '}
                  {p.kind === 'cover'
                    ? 'Cover'
                    : p.kind === 'text'
                      ? p.title
                      : p.kind === 'sale'
                        ? 'Object — ' + p.object.title
                        : p.kind + ' — ' + p.entry.title}
                </li>
              ))}
            </ol>
          </div>
        </div>
        <button className={btn} onClick={() => setPreview((v) => !v)}>
          {preview ? 'Hide' : 'Show'} visual preview
        </button>

        <Preview plan={plan} visible={preview} onOverflow={setIssues} />
        {textLimits.map(message => <p role="alert" key={message}>{message}</p>)}
        {issues.map((issue) => (
          <p role="alert" key={issue}>
            {issue} exceeds the text box. Edit the cover or use Content overrides → Description → Custom to shorten the text.
            For captions, omit optional fields. For additional pages, try Compact text or deselect the item.
            Generation stays disabled until all warnings clear.
          </p>
        ))}
        {pages.map((p, i) =>
          'images' in p && !p.images.length ? (
            <p role="alert" key={i}>
              Page {i + 1} · {p.entry.title} has no eligible image. This page will be text only.
            </p>
          ) : null,
        )}
        {pages.length > limit && (
          <p role="alert">
            Over by {pages.length - limit} pages. Cover 1 + artwork/object pages{' '}
            {pages.filter((p) => 'entry' in p).length} + additional pages{' '}
            {pages.filter((p) => p.kind === 'text').length} exceeds {limit}.
          </p>
        )}
        {!ready && (
          <button
            className={btn}
            onClick={() =>
              loadGoogle()
                .then(() => {
                  setReady(true);
                  setStatus('');
                })
                .catch(() => setStatus(diagnostic(null, 'LOAD')))
            }
          >
            Retry Google sign-in loading
          </button>
        )}
        {incomplete
          .filter((id) => id !== deckId)
          .map((id) => (
            <a
              key={id}
              className={btn}
              target="_blank"
              rel="noreferrer"
              href={'https://docs.google.com/presentation/d/' + id + '/edit'}
            >
              Inspect earlier draft
            </a>
          ))}
        {draft?.revision === revision && (
          <button className={btn} onClick={() => setDraft(undefined)}>
            Start new presentation instead of retrying draft
          </button>
        )}
        <div className="flex gap-2 flex-wrap">
          <button
            className={btn}
            disabled={
              textBlocked || !ready || busy || !hasSelection || !salesReady || pages.length > limit
            }
            onClick={generate}
          >
            Generate Google Slides
          </button>
          {deckId && (
            <a
              className={btn}
              href={'https://docs.google.com/presentation/d/' + encodeURIComponent(deckId) + '/edit'}
              target="_blank"
              rel="noopener noreferrer"
            >
              {currentDeck
                ? 'Edit in Google Slides'
                : complete
                  ? 'Open previous version'
                  : 'Inspect incomplete draft'}
            </a>
          )}
          <button className={btn} disabled={!currentDeck || busy} onClick={pdf}>
            Download PDF
          </button>
        </div>
        {complete && !currentDeck && (
          <p role="status">Settings changed. Generate again to download an updated PDF.</p>
        )}
        <p role="status" className="text-sm">
          {busy ? 'Working… ' + status : status}
          {status.startsWith('[PB-') && (
            <span className="block text-xs">For support, share only the code in brackets.</span>
          )}
        </p>
      </fieldset>
    </section>
  );
}
